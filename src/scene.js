// Cadenza — the pavilion, the duelists, the light. All geometry is generated here.
import * as THREE from 'three';
import { SFX } from './audio.js?v=21';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (t) => t * t * (3 - 2 * t);

function radialTexture(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)', size = 256, mid = 0.42) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grd.addColorStop(0, inner);
  grd.addColorStop(mid, inner);
  grd.addColorStop(1, outer);
  g.fillStyle = grd;
  g.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function crescentTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 512, 512);
  g.translate(256, 256);
  g.strokeStyle = '#ffffff';
  g.lineCap = 'round';
  for (let i = 0; i < 26; i++) {
    const a0 = -1.15 + i * 0.075;
    const a1 = a0 + 0.13;
    const r = 196 - i * 0.7;
    g.beginPath();
    g.arc(0, 0, r, a0, a1);
    g.globalAlpha = 0.35 * (1 - Math.abs(i - 12) / 14);
    g.lineWidth = 26 - Math.abs(i - 12) * 1.1;
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function skyTexture() {
  const w = 512;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, h);
  grd.addColorStop(0, '#03040a');
  grd.addColorStop(0.45, '#070c18');
  grd.addColorStop(0.78, '#101a30');
  grd.addColorStop(1, '#1b2742');
  g.fillStyle = grd;
  g.fillRect(0, 0, w, h);
  // moon haze
  const halo = g.createRadialGradient(w * 0.28, h * 0.5, 0, w * 0.28, h * 0.5, w * 0.55);
  halo.addColorStop(0, 'rgba(150,178,255,0.30)');
  halo.addColorStop(0.4, 'rgba(110,140,220,0.10)');
  halo.addColorStop(1, 'rgba(80,110,200,0)');
  g.fillStyle = halo;
  g.fillRect(0, 0, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function floorTexture() {
  const s = 1024;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d');
  g.fillStyle = '#070a11';
  g.fillRect(0, 0, s, s);
  const grd = g.createRadialGradient(s / 2, s / 2, 40, s / 2, s / 2, s / 2);
  grd.addColorStop(0, 'rgba(38,50,86,0.32)');
  grd.addColorStop(0.55, 'rgba(18,24,42,0.22)');
  grd.addColorStop(1, 'rgba(6,8,14,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, s, s);
  g.strokeStyle = 'rgba(150,175,235,0.10)';
  for (let i = 1; i < 9; i++) {
    g.beginPath();
    g.arc(s / 2, s / 2, (i / 9) * (s / 2 - 6), 0, Math.PI * 2);
    g.lineWidth = i % 3 === 0 ? 2.5 : 1;
    g.stroke();
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    g.beginPath();
    g.moveTo(s / 2 + Math.cos(a) * 40, s / 2 + Math.sin(a) * 40);
    g.lineTo(s / 2 + Math.cos(a) * (s / 2 - 8), s / 2 + Math.sin(a) * (s / 2 - 8));
    g.strokeStyle = 'rgba(150,175,235,0.05)';
    g.lineWidth = 1;
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Cloth reads as a silhouette with a lit edge: cheaper and more graphic than real lights.
function rimMaterial(base, rim, power = 1.7, boost = 1.6) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uBase: { value: new THREE.Color(base) },
      uRim: { value: new THREE.Color(rim) },
      uPower: { value: power },
      uBoost: { value: boost },
    },
    vertexShader: `
      varying vec3 vN; varying vec3 vP;
      void main(){
        vN = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vP = mv.xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform vec3 uBase; uniform vec3 uRim; uniform float uPower; uniform float uBoost;
      varying vec3 vN; varying vec3 vP;
      void main(){
        vec3 n = normalize(vN);
        vec3 v = normalize(-vP);
        float f = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), uPower);
        gl_FragColor = vec4(uBase + uRim * f * uBoost, 1.0);
      }`,
  });
}

class SparkPool {
  constructor(scene, count = 140) {
    this.count = count;
    this.pos = new Float32Array(count * 3);
    this.vel = new Float32Array(count * 3);
    this.life = new Float32Array(count);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xffd9a8, size: 0.055, map: radialTexture(), transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, opacity: 0.95,
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    scene.add(this.points);
    for (let i = 0; i < count; i++) this.pos[i * 3 + 1] = -50;
    this.cursor = 0;
  }

  burst(origin, n, spread = 2.2, color = null) {
    if (color) this.points.material.color.setHex(color);
    for (let i = 0; i < n; i++) {
      const k = this.cursor = (this.cursor + 1) % this.count;
      this.pos[k * 3] = origin.x + (Math.random() - 0.5) * 0.2;
      this.pos[k * 3 + 1] = origin.y + (Math.random() - 0.5) * 0.2;
      this.pos[k * 3 + 2] = origin.z + (Math.random() - 0.5) * 0.2;
      const a = Math.random() * Math.PI * 2;
      const b = Math.random() * Math.PI - Math.PI / 2;
      const sp = spread * (0.35 + Math.random() * 0.9);
      this.vel[k * 3] = Math.cos(a) * Math.cos(b) * sp;
      this.vel[k * 3 + 1] = Math.sin(b) * sp + 0.7;
      this.vel[k * 3 + 2] = Math.sin(a) * Math.cos(b) * sp;
      this.life[k] = 0.5 + Math.random() * 0.55;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
  }

  update(dt) {
    let dirty = false;
    for (let i = 0; i < this.count; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      if (this.life[i] <= 0) { this.pos[i * 3 + 1] = -50; dirty = true; continue; }
      this.vel[i * 3 + 1] -= 5.6 * dt;
      this.pos[i * 3] += this.vel[i * 3] * dt;
      this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
      this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      dirty = true;
    }
    if (dirty) this.points.geometry.attributes.position.needsUpdate = true;
  }
}

export class World {
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    this.glow = opts.glow !== false;
    this.sway = opts.sway !== false;
    this.shake = 0;
    this.t = 0;
    this.titleMode = true;

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    this.renderer = renderer;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x04060c);
    scene.fog = new THREE.FogExp2(0x080d1a, 0.017);
    this.scene = scene;

    const camera = new THREE.PerspectiveCamera(56, 1, 0.05, 400);
    camera.position.set(0, 1.6, 0.3);
    this.camera = camera;
    scene.add(camera); // the first-person blade hangs off the camera, so it must be in the graph

    this.baseCamPos = new THREE.Vector3(0, 1.6, 0.35);
    this.baseCamLook = new THREE.Vector3(0, 1.62, -3.75);
    this.camLook = this.baseCamLook.clone();
    this.camOffset = new THREE.Vector3();

    this._buildLights();
    this._buildStage();
    this._buildOpponent();
    this._buildPlayer();
    this._buildFx();

    this.resize();
  }

  // ---------------------------------------------------------------- build
  _buildLights() {
    this.hemi = new THREE.HemisphereLight(0x8fa8ff, 0x05070c, 0.22);
    this.scene.add(this.hemi);

    this.moonLight = new THREE.DirectionalLight(0xc8dbff, 1.1);
    this.moonLight.position.set(-8, 16, -20);
    this.scene.add(this.moonLight);

    // a warm key from above the duel: it makes the floor pool and lifts the mask
    this.key = new THREE.SpotLight(0xffb070, 26, 16, 0.62, 0.75, 1.6);
    this.key.position.set(0.6, 6.4, -1.2);
    this.key.target.position.set(0, 1.4, -3.6);
    this.scene.add(this.key);
    this.scene.add(this.key.target);

    this.lanternLight = new THREE.PointLight(0xffa85c, 6, 12, 2.2);
    this.lanternLight.position.set(2.2, 2.5, -2.6);
    this.scene.add(this.lanternLight);

    this.lanternLight2 = new THREE.PointLight(0xff8a3a, 3.5, 10, 2.2);
    this.lanternLight2.position.set(-2.8, 2.2, -1.8);
    this.scene.add(this.lanternLight2);
  }

  _buildStage() {
    // sky
    const sky = new THREE.Mesh(
      new THREE.PlaneGeometry(300, 190),
      new THREE.MeshBasicMaterial({ map: skyTexture(), fog: false, depthWrite: false })
    );
    sky.position.set(0, 30, -150);
    sky.renderOrder = -10;
    this.scene.add(sky);
    this.sky = sky;

    // floor
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(9.5, 72),
      new THREE.MeshStandardMaterial({ map: floorTexture(), color: 0xffffff, roughness: 0.5, metalness: 0.4 })
    );
    floor.rotation.x = -Math.PI / 2;
    this.scene.add(floor);
    this.floor = floor;

    // warm pool of light where the duel happens
    const pool = new THREE.Sprite(new THREE.SpriteMaterial({
      map: radialTexture('rgba(255,176,110,0.18)', 'rgba(255,120,40,0)', 128, 0.1),
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.4,
    }));
    pool.scale.set(13, 9, 1);
    pool.position.set(0, 0.06, -3.2);
    pool.material.rotation = 0;
    this.scene.add(pool);

    // beat rings: they breathe out from the duelist's feet, not from the camera
    this.rings = [];
    for (let i = 0; i < 3; i++) {
      const g = new THREE.RingGeometry(0.955, 1.0, 72);
      const m = new THREE.MeshBasicMaterial({
        color: 0x7f92ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide, depthWrite: false,
      });
      const r = new THREE.Mesh(g, m);
      r.rotation.x = -Math.PI / 2;
      r.position.set(0, 0.014 + i * 0.002, -3.75);
      r.userData = { pulse: 0, strength: 1 };
      this.scene.add(r);
      this.rings.push(r);
    }

    // moon
    const moon = new THREE.Sprite(new THREE.SpriteMaterial({
      map: radialTexture('rgba(210,225,255,0.85)', 'rgba(120,150,255,0)', 256, 0.05),
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false,
    }));
    moon.scale.set(30, 30, 1);
    moon.position.set(-8, 10.5, -62);
    this.scene.add(moon);
    this.moon = moon;

    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(3.5, 64),
      new THREE.MeshBasicMaterial({ color: 0xf6f8ff, fog: false })
    );
    disc.position.set(-8, 10.5, -62.5);
    this.scene.add(disc);
    this.moonDisc = disc;

    // stars
    const starGeo = new THREE.BufferGeometry();
    const N = 420;
    const sp = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 70 + Math.random() * 40;
      sp[i * 3] = Math.cos(a) * r;
      sp[i * 3 + 1] = 6 + Math.random() * 44;
      sp[i * 3 + 2] = -60 - Math.abs(Math.sin(a) * r * 0.5);
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    this.stars = new THREE.Points(starGeo, new THREE.PointsMaterial({
      color: 0xbcd0ff, size: 0.5, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    }));
    this.scene.add(this.stars);

    // pines
    const treeMat = rimMaterial(0x010206, 0x0b1020, 2.2, 0.6);
    const mkPine = (x, z, h, s) => {
      const g = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.09 * s, 0.16 * s, h * 0.42, 6), treeMat);
      trunk.position.y = h * 0.21 * s;
      g.add(trunk);
      for (let i = 0; i < 4; i++) {
        const cw = (1.6 - i * 0.3) * s;
        const cone = new THREE.Mesh(new THREE.ConeGeometry(cw, h * 0.36, 7), treeMat);
        cone.position.y = (0.34 + i * 0.2) * h * 0.9;
        g.add(cone);
      }
      g.position.set(x, 0, z);
      g.rotation.y = Math.random() * Math.PI;
      this.scene.add(g);
    };
    const pines = [
      [-13, -21, 11, 1.5], [-19, -30, 15, 2.0], [-8, -33, 12, 1.6], [10, -25, 13, 1.8],
      [18, -33, 16, 2.2], [4, -41, 17, 2.4], [-26, -45, 18, 2.6], [25, -47, 19, 2.8],
      [-3.4, -17, 8.5, 1.15], [14, -19, 9, 1.2], [-16, -14, 7.5, 1.0], [6.5, -13, 6.5, 0.85],
    ];
    pines.forEach((p) => mkPine(...p));

    // the gate behind the duelist
    const gate = new THREE.Group();
    const woodMat = rimMaterial(0x080b14, 0x33406b, 1.6);
    const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.45, 7.6, 0.45), woodMat);
    p1.position.set(-3.6, 3.8, 0);
    const p2 = p1.clone(); p2.position.x = 3.6;
    gate.add(p1, p2);
    const beam = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.5, 0.55), woodMat);
    beam.position.y = 6.8;
    gate.add(beam);
    const beam2 = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.3, 0.7), woodMat);
    beam2.position.y = 7.5;
    gate.add(beam2);
    gate.position.set(0, 0, -12.5);
    this.scene.add(gate);
    this.gate = gate;

    // hanging lanterns
    this.lanterns = [];
    const mkLantern = (x, y, z, s = 1) => {
      const g = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.SphereGeometry(0.13 * s, 14, 10),
        new THREE.MeshBasicMaterial({ color: 0xff8a3c })
      );
      body.scale.y = 1.3;
      g.add(body);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({
        map: radialTexture('rgba(255,180,110,0.85)', 'rgba(255,120,40,0)', 128, 0.14),
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
      }));
      glow.scale.set(2.8 * s, 2.8 * s, 1);
      g.add(glow);
      const cord = new THREE.Mesh(
        new THREE.CylinderGeometry(0.01, 0.01, 1.4, 4),
        new THREE.MeshBasicMaterial({ color: 0x121826 })
      );
      cord.position.y = 1.0 * s;
      g.add(cord);
      g.position.set(x, y, z);
      g.userData = { base: y, phase: Math.random() * 6.28, glow };
      this.scene.add(g);
      this.lanterns.push(g);
    };
    mkLantern(2.7, 2.7, -2.3, 1);
    mkLantern(-3.3, 2.3, -1.5, 0.8);
    mkLantern(-2.1, 3.2, -10.0, 1.1);
    mkLantern(4.5, 3.5, -8.6, 1.0);

    // drifting embers
    const E = 240;
    const eg = new THREE.BufferGeometry();
    const ep = new Float32Array(E * 3);
    this.emberSpeed = new Float32Array(E);
    for (let i = 0; i < E; i++) {
      ep[i * 3] = (Math.random() - 0.5) * 16;
      ep[i * 3 + 1] = Math.random() * 6;
      ep[i * 3 + 2] = -Math.random() * 16 + 1;
      this.emberSpeed[i] = 0.12 + Math.random() * 0.35;
    }
    eg.setAttribute('position', new THREE.BufferAttribute(ep, 3));
    this.embers = new THREE.Points(eg, new THREE.PointsMaterial({
      color: 0xffa860, size: 0.05, map: radialTexture(), transparent: true, opacity: 0.7,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    this.scene.add(this.embers);
  }

  _buildOpponent() {
    const o = new THREE.Group();
    o.position.set(0, 0, -3.75);
    this.opponent = o;
    this.scene.add(o);

    this.oRoot = new THREE.Group();
    o.add(this.oRoot);

    const cloth = rimMaterial(0x0a0e1a, 0x6f80c8, 1.9, 0.85);
    const clothDeep = rimMaterial(0x060811, 0x445390, 2.2, 0.8);
    this.clothMat = cloth;
    this.clothDeepMat = clothDeep;

    const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.56, 1.72, 24, 1, true), cloth);
    robe.position.y = 0.86;
    this.oRoot.add(robe);

    // a second, wider skirt to break the cone silhouette
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.62, 0.62, 24, 1, true), clothDeep);
    skirt.position.y = 0.31;
    this.oRoot.add(skirt);

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.4, 0.42, 20), cloth);
    collar.position.y = 1.72;
    this.oRoot.add(collar);

    const shl = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), cloth);
    shl.position.y = 1.64; shl.scale.set(1, 0.42, 1);
    this.oRoot.add(shl);

    // sash
    const sash = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.05, 8, 24), new THREE.MeshStandardMaterial({ color: 0x7a2f1c, roughness: 0.7, emissive: 0x2a0c05, emissiveIntensity: 0.6 }));
    sash.rotation.x = Math.PI / 2;
    sash.position.y = 1.2;
    sash.scale.set(1, 0.8, 1);
    this.oRoot.add(sash);

    // head and mask
    this.oHead = new THREE.Group();
    this.oHead.position.y = 2.0;
    this.oRoot.add(this.oHead);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 18, 14), clothDeep);
    head.scale.set(1, 1.1, 0.95);
    this.oHead.add(head);

    // the traveller's hat: the silhouette everyone remembers
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.44, 0.22, 26, 1, true), clothDeep);
    hat.position.y = 0.32;
    this.oHead.add(hat);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.46, 0.026, 26), clothDeep);
    brim.position.y = 0.2;
    this.oHead.add(brim);
    this.hat = hat;

    const maskMat = new THREE.MeshStandardMaterial({ color: 0xf7efdf, roughness: 0.34, metalness: 0.04, emissive: 0x120e0a, emissiveIntensity: 0.3 });
    const mask = new THREE.Mesh(new THREE.SphereGeometry(0.172, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.6), maskMat);
    mask.scale.set(1, 1.24, 0.72);
    mask.position.set(0, 0.015, 0.105);
    mask.rotation.x = -0.22;
    this.oHead.add(mask);
    this.mask = mask;

    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x05070d });
    [-0.062, 0.062].forEach((x) => {
      const e = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.018, 0.02), eyeMat);
      e.position.set(x, 0.035, 0.26);
      this.oHead.add(e);
    });
    const mark = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.08, 0.01), new THREE.MeshBasicMaterial({ color: 0xd8433f }));
    mark.position.set(0, -0.035, 0.27);
    this.oHead.add(mark);
    this.maskMark = mark;

    this.maskGlow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: radialTexture('rgba(255,70,110,0.85)', 'rgba(255,40,80,0)', 128, 0.1),
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0,
    }));
    this.maskGlow.scale.set(1.3, 1.3, 1);
    this.maskGlow.position.set(0, 0.02, 0.14);
    this.oHead.add(this.maskGlow);

    // left arm, resting
    const armMat = cloth;
    const lArm = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.85, 10), armMat);
    lArm.position.set(-0.42, 1.32, 0.02);
    lArm.rotation.z = 0.16;
    this.oRoot.add(lArm);

    // sword arm + blade, pivoting at the shoulder
    this.oBlade = new THREE.Group();
    this.oBlade.position.set(0.4, 1.55, 0.05);
    this.oRoot.add(this.oBlade);

    const rArm = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.11, 0.6, 10), armMat);
    rArm.position.y = -0.18;
    this.oBlade.add(rArm);

    const steelMat = new THREE.MeshStandardMaterial({ color: 0xdfe8fa, roughness: 0.22, metalness: 0.95, emissive: 0x4a5c8c, emissiveIntensity: 0.8 });
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.042, 1.34, 0.014), steelMat);
    blade.position.y = 0.62;
    this.oBlade.add(blade);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.007, 1.34, 0.018), new THREE.MeshBasicMaterial({ color: 0xe8f2ff }));
    edge.position.set(0.021, 0.62, 0);
    this.oBlade.add(edge);
    const guardM = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.024, 0.055), new THREE.MeshStandardMaterial({ color: 0x9a7844, metalness: 1, roughness: 0.32 }));
    guardM.position.y = 0.005;
    this.oBlade.add(guardM);
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.023, 0.26, 8), new THREE.MeshStandardMaterial({ color: 0x201812, roughness: 0.95 }));
    grip.position.y = -0.15;
    this.oBlade.add(grip);
    // tip glow so the blade catches the eye in the dark
    const tip = new THREE.Sprite(new THREE.SpriteMaterial({
      map: axial(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.5, color: 0xbfd8ff,
    }));
    tip.scale.set(0.5, 0.5, 1);
    tip.position.set(0, 1.3, 0);
    this.oBlade.add(tip);
    this.bladeTip = tip;

    this.oBlade.rotation.z = 0.6;
    this.oBlade.rotation.x = 0.15;

    // cape ribbons
    this.capes = [];
    const capeMat = rimMaterial(0x03040a, 0x36427c, 2.8);
    for (let i = 0; i < 3; i++) {
      const w = 0.46 - i * 0.07;
      const c = new THREE.Mesh(new THREE.PlaneGeometry(w, 1.6, 1, 5), capeMat);
      c.position.set(0, 1.05, -0.2 - i * 0.02);
      c.rotation.y = (i - 1) * 0.35;
      c.userData = { phase: i * 1.7 };
      this.oRoot.add(c);
      this.capes.push(c);
    }

    // contact shadow
    const shadow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: radialTexture('rgba(0,0,0,0.8)', 'rgba(0,0,0,0)', 128, 0.2),
      transparent: true, depthWrite: false, opacity: 0.9, color: 0x000000,
    }));
    shadow.scale.set(2.8, 0.9, 1);
    shadow.position.set(0, 0.03, 0);
    o.add(shadow);

    this.oPose = { yaw: 0, lean: 0.03, bladeZ: 0.6, bladeX: 0.15, headPitch: 0.02, scale: 1 };
    this.oPoseTarget = { ...this.oPose };
    this.oState = 'idle';
    this.strikeDir = 'right';
    this.strikeKind = 'slash';
    this.dead = false;
  }

  _buildPlayer() {
    const cam = this.camera;
    this.hand = new THREE.Group();
    cam.add(this.hand);

    const steelMat = new THREE.MeshStandardMaterial({ color: 0xe6eefc, roughness: 0.18, metalness: 0.95, emissive: 0x44557f, emissiveIntensity: 1.1 });
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.95, 0.011), steelMat);
    blade.position.y = 0.6;
    this.hand.add(blade);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.95, 0.015), new THREE.MeshBasicMaterial({ color: 0xeaf4ff }));
    edge.position.set(0.015, 0.6, 0);
    this.hand.add(edge);
    this.playerEdge = edge;

    const guardM = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.026, 0.05), new THREE.MeshStandardMaterial({ color: 0xa5844c, metalness: 1, roughness: 0.28 }));
    this.hand.add(guardM);
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.28, 8), new THREE.MeshStandardMaterial({ color: 0x191310, roughness: 0.95 }));
    grip.position.y = -0.15;
    this.hand.add(grip);

    const sleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.17, 0.56, 10),
      rimMaterial(0x04060d, 0x2f3a63, 2.4)
    );
    sleeve.position.set(0, -0.38, 0.02);
    sleeve.rotation.z = -0.14;
    this.hand.add(sleeve);

    this.handBase = { pos: new THREE.Vector3(0.42, -0.5, -0.64), rot: new THREE.Euler(0.5, -0.46, 0.72) };
    this.hand.scale.setScalar(0.36);
    this.hand.position.copy(this.handBase.pos);
    this.hand.rotation.copy(this.handBase.rot);

    this.swing = 0;
    this.swingDir = 1;
    this.guardAmt = 0;
    this.guarding = false;
    this.hurtAmt = 0;
    this.bladeGlow = 0;
  }

  _buildFx() {
    const ringGeo = new THREE.RingGeometry(0.86, 1.0, 64);
    this.tele = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({
      color: 0xa8cdff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false,
    }));
    this.tele.visible = false;
    this.scene.add(this.tele);

    this.teleInner = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.0, 64), new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false,
    }));
    this.teleInner.visible = false;
    this.scene.add(this.teleInner);

    this.arc = new THREE.Mesh(
      new THREE.PlaneGeometry(2.9, 2.9),
      new THREE.MeshBasicMaterial({
        map: crescentTexture(), transparent: true, opacity: 0, blending: THREE.AdditiveBlending,
        depthWrite: false, side: THREE.DoubleSide, color: 0xdceaff,
      })
    );
    this.arc.visible = false;
    this.scene.add(this.arc);
    this.arcT = 1;
    this.arcDir = 1;

    this.impact = new THREE.Sprite(new THREE.SpriteMaterial({
      map: radialTexture('rgba(220,240,255,0.95)', 'rgba(120,180,255,0)', 128, 0.06),
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0,
    }));
    this.impact.scale.set(1.6, 1.6, 1);
    this.scene.add(this.impact);
    this.impactT = 1;

    this.sparks = new SparkPool(this.scene, 150);
  }

  // ---------------------------------------------------------------- api
  setGlow(on) { this.glow = !!on; }
  setSway(on) { this.sway = !!on; }

  resize() {
    const w = Math.max(320, window.innerWidth);
    const h = Math.max(200, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.fov = w / h > 2.2 ? 64 : 56;
    this.camera.updateProjectionMatrix();
  }

  loadStage(def) {
    this.def = def;
    this.oRoot.visible = true;
    this.dead = false;
    this.maskGlow.material.opacity = 0;
    this.maskMark.material.color.setHex(0xd8433f);
    this.oRoot.scale.setScalar(1);
    this.titleMode = false;
    if (def) {
      this.baseCamLook.set(0, 1.66, -3.75);
      if (def.rim && this.clothMat) {
        this.clothMat.uniforms.uRim.value.setHex(def.rim);
        this.clothDeepMat.uniforms.uRim.value.setHex(def.rim);
        this.clothDeepMat.uniforms.uRim.value.multiplyScalar(0.62);
      }
    }
    this.pose('idle');
  }

  pose(name, dir = 'right', kind = 'slash') {
    this.oState = name;
    this.strikeDir = dir;
    this.strikeKind = kind;
    const sign = dir === 'left' ? -1 : dir === 'over' ? 0 : 1;
    if (name === 'idle') {
      this.oPoseTarget = { yaw: 0, lean: 0.03, bladeZ: 0.6, bladeX: 0.15, headPitch: 0.02, scale: 1 };
    } else if (name === 'windup') {
      this.oPoseTarget = {
        yaw: sign * 0.36, lean: -0.14,
        bladeZ: sign > 0 ? -1.55 : 1.95, bladeX: dir === 'over' ? -1.2 : 0.4,
        headPitch: -0.06, scale: 1,
      };
    } else if (name === 'strike') {
      this.oPoseTarget = {
        yaw: -sign * 0.42, lean: 0.36,
        bladeZ: sign > 0 ? 2.35 : -2.25, bladeX: dir === 'over' ? 1.35 : -0.6,
        headPitch: 0.12, scale: 1,
      };
    } else if (name === 'stagger') {
      this.oPoseTarget = { yaw: 0, lean: -0.42, bladeZ: 2.9, bladeX: 0.95, headPitch: 0.38, scale: 1 };
    } else if (name === 'dying') {
      this.oPoseTarget = { yaw: 0, lean: -0.5, bladeZ: 3.3, bladeX: 1.25, headPitch: 0.5, scale: 1 };
    }
  }

  announce({ dir, kind, from, to }) {
    this.tele.visible = true;
    this.teleInner.visible = true;
    const col = kind === 'crimson' ? 0xff3d63 : kind === 'heavy' ? 0xffb066 : 0xa8cdff;
    this.tele.material.color.setHex(col);
    this.teleInner.material.color.setHex(kind === 'crimson' ? 0xff9cb0 : 0xffffff);
    this.teleFrom = from;
    this.teleTo = to;
    this.teleKind = kind;
    this.teleDir = dir;
    this.tele.material.opacity = 0;
    this.pose('windup', dir, kind);
    const p = this.impactPoint(dir);
    this.tele.position.copy(p);
    this.teleInner.position.copy(p);
    this.ensureFaceCamera(this.tele);
    this.ensureFaceCamera(this.teleInner);
  }

  hideTelegraph() {
    this.tele.visible = false;
    this.teleInner.visible = false;
  }

  impactPoint(dir) {
    const x = dir === 'left' ? -0.66 : dir === 'over' ? 0 : 0.66;
    const y = dir === 'over' ? 1.9 : 1.42;
    const v = new THREE.Vector3(x, y - this.camera.position.y, -1.65);
    v.applyQuaternion(this.camera.quaternion);
    return v.add(this.camera.position);
  }

  ensureFaceCamera(obj) { obj.lookAt(this.camera.position); }

  resolveStrike({ dir, kind }) {
    this.pose('strike', dir, kind);
    const p = this.impactPoint(dir);
    this.arc.visible = true;
    this.arc.position.copy(p);
    this.arc.lookAt(this.camera.position);
    this.arcDir = dir === 'left' ? -1 : 1;
    this.arc.rotation.z = dir === 'over' ? 0.1 : dir === 'left' ? 1.1 : -1.1;
    this.arcT = 0;
    this.arc.material.color.setHex(kind === 'crimson' ? 0xff4a6e : kind === 'heavy' ? 0xffc48a : 0xdceaff);
  }

  parry(perfect, dir = 'right') {
    const p = this.impactPoint(dir);
    this.sparks.burst(p, perfect ? 36 : 18, perfect ? 3.2 : 2.0, perfect ? 0xffe6b8 : 0xbcd6ff);
    this.impact.position.copy(p);
    this.impact.material.color.setHex(perfect ? 0xfff1cf : 0xa8cdff);
    this.impactT = 0;
    this.shake = Math.max(this.shake, perfect ? 0.17 : 0.09);
    this.swing = 1;
    this.swingDir = dir === 'left' ? -1 : 1;
    this.bladeGlow = perfect ? 1 : 0.6;
  }

  guardHit(dir = 'right') {
    this.sparks.burst(this.impactPoint(dir), 10, 1.3, 0xffc48a);
    this.shake = Math.max(this.shake, 0.07);
    this.swing = 0.45;
    this.bladeGlow = 0.4;
  }

  hurt(dir = 'right') {
    this.hurtAmt = 1;
    this.shake = Math.max(this.shake, 0.55);
    this.arc.visible = true;
    const p = this.impactPoint(dir);
    this.arc.position.copy(p);
    this.arc.lookAt(this.camera.position);
    this.arc.rotation.z = dir === 'left' ? 1.0 : -1.0;
    this.arcT = 0;
    this.arc.material.color.setHex(0xff2d55);
  }

  dodge() {
    this.shake = Math.max(this.shake, 0.05);
  }

  setGuard(on) { this.guarding = on; }

  beat(strength = 1) {
    const ring = this.rings[this.beatIdx || 0];
    this.beatIdx = ((this.beatIdx || 0) + 1) % this.rings.length;
    ring.userData.pulse = 1;
    ring.userData.strength = strength;
    ring.material.color.setHex(strength > 1 ? 0xffc48a : 0x7f92ff);
    this.lanternLight.intensity = 10 + 8 * strength;
  }

  victory() {
    this.pose('dying');
    this.dead = true;
    this.maskGlow.material.opacity = 0.9;
    const p = this.opponent.position.clone(); p.y = 2.0;
    this.sparks.burst(p, 60, 3.4, 0xffd9a0);
    this.shake = 0.3;
  }

  defeat() {
    this.pose('stagger');
    this.dead = true;
  }

  // ---------------------------------------------------------------- frame
  render(dt) {
    this.t += dt;
    const t = this.t;
    const cam = this.camera;

    if (this.tele.visible) {
      const now = SFX.now();
      const span = Math.max(0.08, this.teleTo - this.teleFrom);
      const p = clamp((now - this.teleFrom) / span, 0, 1);
      if (now > this.teleTo + 0.09) {
        this.tele.visible = false;
        this.teleInner.visible = false;
      } else {
        const shrink = 0.95 - 0.76 * ease(p);
        this.tele.scale.setScalar(shrink);
        this.teleInner.scale.setScalar(shrink * 0.55);
        this.tele.material.opacity = 0.2 + 0.55 * p;
        this.teleInner.material.opacity = 0.45 + 0.55 * p;
        this.tele.rotation.z += dt * (this.teleKind === 'crimson' ? 3.2 : 1.2);
        this.teleInner.rotation.z -= dt * 2.4;
        this.ensureFaceCamera(this.tele);
        this.ensureFaceCamera(this.teleInner);
      }
    }

    if (this.arc.visible) {
      this.arcT = Math.min(1, this.arcT + dt / 0.26);
      const a = this.arcT;
      this.arc.material.opacity = (1 - a) * 0.95;
      const s = 0.7 + a * 0.55;
      this.arc.scale.set(s * this.arcDir, s, 1);
      this.arc.rotation.z += dt * 5.5 * this.arcDir;
      if (a >= 1) this.arc.visible = false;
    }

    if (this.impactT < 1) {
      this.impactT = Math.min(1, this.impactT + dt / 0.22);
      const a = 1 - this.impactT;
      this.impact.material.opacity = a * a;
      const s = 0.5 + a * 2.2;
      this.impact.scale.set(s, s, 1);
    }

    // opponent pose
    const k = 1 - Math.pow(0.0016, dt);
    for (const key in this.oPoseTarget) {
      const cur = this.oPose[key];
      let target = this.oPoseTarget[key];
      if (this.oState === 'idle') {
        if (key === 'headPitch') target += Math.sin(t * 1.1) * 0.02;
        if (key === 'lean') target += Math.sin(t * 0.8) * 0.014;
        if (key === 'bladeZ') target += Math.sin(t * 0.9 + 1) * 0.035;
      }
      this.oPose[key] += (target - cur) * k;
    }
    const op = this.oPose;
    this.oRoot.rotation.y = op.yaw;
    this.oRoot.rotation.x = op.lean * 0.5;
    this.oRoot.position.y = Math.sin(t * 1.35) * 0.014;
    this.oBlade.rotation.z = op.bladeZ;
    this.oBlade.rotation.x = op.bladeX;
    this.oHead.rotation.x = op.headPitch;
    if (this.bladeTip) this.bladeTip.material.opacity = 0.32 + 0.18 * Math.sin(t * 2.1);

    this.capes.forEach((c, i) => {
      const ph = t * 1.3 + c.userData.phase;
      c.rotation.x = 0.06 + Math.sin(ph) * 0.05 - op.lean * 0.5;
      c.rotation.z = Math.sin(ph * 0.7 + i) * 0.05;
      c.position.x = Math.sin(ph * 0.6) * 0.02;
    });

    this.lanterns.forEach((l) => {
      const ph = t * 0.9 + l.userData.phase;
      l.position.y = l.userData.base + Math.sin(ph) * 0.035;
      l.rotation.z = Math.sin(ph * 0.8) * 0.05;
    });
    this.lanternLight.intensity += (10 - this.lanternLight.intensity) * Math.min(1, dt * 4);
    this.lanternLight2.intensity = 5 + Math.sin(t * 1.7) * 1.4;

    this.rings.forEach((r) => {
      if (!r.userData.pulse) { r.material.opacity = Math.max(0, r.material.opacity - dt * 1.4); return; }
      r.userData.pulse = Math.max(0, r.userData.pulse - dt * 0.85);
      const p = 1 - r.userData.pulse;
      r.scale.setScalar(0.3 + p * 2.5);
      r.material.opacity = r.userData.pulse * (r.userData.strength > 1 ? 0.34 : 0.2);
    });

    const ep = this.embers.geometry.attributes.position;
    for (let i = 0; i < ep.count; i++) {
      let y = ep.getY(i) + this.emberSpeed[i] * dt;
      if (y > 6.5) { y = 0; ep.setX(i, (Math.random() - 0.5) * 16); ep.setZ(i, -Math.random() * 16 + 1); }
      ep.setY(i, y);
      ep.setX(i, ep.getX(i) + Math.sin(t * 0.6 + i) * dt * 0.06);
    }
    ep.needsUpdate = true;

    this.stars.material.opacity = 0.42 + Math.sin(t * 0.7) * 0.06;

    // first-person blade
    const g = clamp(this.guardAmt, 0, 1);
    const sw = this.swing;
    const swingCurve = Math.sin(Math.min(1, sw) * Math.PI);
    const bx = this.handBase.pos.x - g * 0.26 + swingCurve * -0.22 * this.swingDir;
    const by = this.handBase.pos.y + g * 0.28 + swingCurve * 0.18;
    const bz = this.handBase.pos.z + swingCurve * -0.18;
    this.hand.position.set(bx, by, bz);
    this.hand.rotation.x = this.handBase.rot.x + g * 0.5 - swingCurve * 0.95;
    this.hand.rotation.y = this.handBase.rot.y + g * 0.3;
    this.hand.rotation.z = this.handBase.rot.z + g * 0.55 + swingCurve * 0.95 * this.swingDir;
    this.hand.rotation.z += Math.sin(t * 1.4) * 0.012;
    this.hand.position.y += Math.sin(t * 1.6) * 0.006;
    this.swing = Math.max(0, this.swing - dt * 4.4);
    this.bladeGlow = Math.max(0, this.bladeGlow - dt * 2.2);
    this.playerEdge.scale.set(1 + this.bladeGlow * 0.35, 1, 1);

    // camera
    const targetPos = this.baseCamPos.clone();
    const targetLook = this.baseCamLook.clone();
    if (this.titleMode) {
      const a = Math.sin(t * 0.14) * 0.5;
      targetPos.set(-2.9 + Math.sin(a) * 0.7, 1.85 + Math.sin(t * 0.21) * 0.06, 1.15 + Math.cos(a) * 0.5);
      targetLook.set(0.2, 1.85, -3.75);
    }
    if (this.sway) {
      targetPos.y += Math.sin(t * 1.1) * 0.012;
      targetPos.x += Math.sin(t * 0.77) * 0.014;
      targetLook.x += Math.sin(t * 0.61) * 0.03;
      targetLook.y += Math.sin(t * 0.9) * 0.02;
    }
    this.camOffset.multiplyScalar(1 - Math.min(1, dt * 6));
    if (this.hurtAmt > 0) {
      this.hurtAmt = Math.max(0, this.hurtAmt - dt * 2.2);
      this.camOffset.z += this.hurtAmt * 0.22;
      targetLook.y -= this.hurtAmt * 0.12;
    }

    cam.position.lerp(targetPos, 1 - Math.pow(0.02, dt));
    cam.position.add(this.camOffset);
    this.camLook.lerp(targetLook, 1 - Math.pow(0.005, dt));

    if (this.shake > 0.001) {
      this.shake *= Math.pow(0.02, dt);
      const s = this.shake;
      cam.position.x += (Math.random() - 0.5) * s * 0.6;
      cam.position.y += (Math.random() - 0.5) * s * 0.6;
      cam.rotation.z = (Math.random() - 0.5) * s * 0.05;
    } else {
      cam.rotation.z *= Math.max(0, 1 - dt * 8);
    }
    cam.lookAt(this.camLook);

    this.guardAmt += ((this.guarding ? 1 : 0) - this.guardAmt) * Math.min(1, dt * 12);

    const glowScale = this.glow ? 1 : 0.35;
    this.lanterns.forEach((l) => { l.userData.glow.material.opacity = 0.75 * glowScale; });

    this.sparks.update(dt);
    this.renderer.render(this.scene, cam);
  }
}

// small helper: a soft dot for sprite tips
function axial() {
  return radialTexture('rgba(255,255,255,0.95)', 'rgba(200,225,255,0)', 64, 0.05);
}
