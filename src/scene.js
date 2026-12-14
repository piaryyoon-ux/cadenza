// Cadenza — the pavilion, the duelists, the light. All geometry is generated here.
import * as THREE from 'three';
import { SFX } from './audio.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (t) => t * t * (3 - 2 * t);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);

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

function floorTexture() {
  const s = 1024;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d');
  g.fillStyle = '#0a0d16';
  g.fillRect(0, 0, s, s);
  const grd = g.createRadialGradient(s / 2, s / 2, 40, s / 2, s / 2, s / 2);
  grd.addColorStop(0, 'rgba(46,58,96,0.55)');
  grd.addColorStop(0.55, 'rgba(20,26,44,0.3)');
  grd.addColorStop(1, 'rgba(5,7,13,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, s, s);
  // lacquer seams
  g.strokeStyle = 'rgba(150,175,235,0.09)';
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

class SparkPool {
  constructor(scene, count = 140) {
    this.count = count;
    this.pos = new Float32Array(count * 3);
    this.vel = new Float32Array(count * 3);
    this.life = new Float32Array(count);
    this.size = new Float32Array(count);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('size', new THREE.BufferAttribute(this.size, 1));
    const mat = new THREE.PointsMaterial({
      color: 0xffd9a8, size: 0.06, map: radialTexture(), transparent: true,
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
    this.shakeT = 0;
    this.t = 0;
    this.titleMode = true;
    this.playerHurt = 0;

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    this.renderer = renderer;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x05070d);
    scene.fog = new THREE.FogExp2(0x05070d, 0.022);
    this.scene = scene;

    const camera = new THREE.PerspectiveCamera(58, 1, 0.05, 400);
    camera.position.set(0, 1.58, 0.25);
    this.camera = camera;
    scene.add(camera); // the first-person blade hangs off the camera, so it must be in the graph

    this.baseCamPos = new THREE.Vector3(0, 1.58, 0.25);
    this.baseCamLook = new THREE.Vector3(0, 1.6, -3.2);
    this.camLook = this.baseCamLook.clone();
    this.camOffset = new THREE.Vector3();

    this._buildLights();
    this._buildStage();
    this._buildOpponent();
    this._buildPlayer();
    this._buildFx();

    this.scale = 1;
    this.resize();
  }

  // ---------------------------------------------------------------- build
  _buildLights() {
    this.hemi = new THREE.HemisphereLight(0x9fb4ff, 0x10121c, 0.55);
    this.scene.add(this.hemi);

    this.moonLight = new THREE.DirectionalLight(0xcfe0ff, 1.5);
    this.moonLight.position.set(-6, 14, -18);
    this.scene.add(this.moonLight);

    this.lanternLight = new THREE.PointLight(0xffa85c, 12, 16, 2.2);
    this.lanternLight.position.set(2.2, 2.5, -2.4);
    this.scene.add(this.lanternLight);

    this.lanternLight2 = new THREE.PointLight(0xff8a3a, 6, 12, 2.2);
    this.lanternLight2.position.set(-2.6, 2.2, -1.6);
    this.scene.add(this.lanternLight2);

    this.rimLight = new THREE.PointLight(0x6f7dff, 8, 14, 2);
    this.rimLight.position.set(0, 2.6, -6.2);
    this.scene.add(this.rimLight);
  }

  _buildStage() {
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(9, 72),
      new THREE.MeshStandardMaterial({ map: floorTexture(), color: 0xffffff, roughness: 0.55, metalness: 0.35 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0;
    this.scene.add(floor);
    this.floor = floor;

    // beat rings on the floor
    this.rings = [];
    for (let i = 0; i < 3; i++) {
      const g = new THREE.RingGeometry(0.985, 1.0, 96);
      const m = new THREE.MeshBasicMaterial({
        color: 0x7f92ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide, depthWrite: false,
      });
      const r = new THREE.Mesh(g, m);
      r.rotation.x = -Math.PI / 2;
      r.position.y = 0.012 + i * 0.002;
      r.scale.setScalar(1);
      r.userData = { phase: 1 + i };
      this.scene.add(r);
      this.rings.push(r);
    }
    // a horizon ring far out
    const horizon = new THREE.Mesh(
      new THREE.RingGeometry(8.4, 9, 96),
      new THREE.MeshBasicMaterial({ color: 0x2a3a6b, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })
    );
    horizon.rotation.x = -Math.PI / 2;
    horizon.position.y = 0.02;
    this.scene.add(horizon);

    // moon
    const moonTex = radialTexture('rgba(232,238,255,0.98)', 'rgba(150,175,255,0)', 256, 0.06);
    const moon = new THREE.Sprite(new THREE.SpriteMaterial({
      map: moonTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, color: 0xdfe8ff,
    }));
    moon.scale.set(46, 46, 1);
    moon.position.set(-6, 15, -74);
    this.scene.add(moon);
    this.moon = moon;

    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(4.6, 64),
      new THREE.MeshBasicMaterial({ color: 0xf2f5ff, fog: false })
    );
    disc.position.set(-6, 15, -76);
    this.scene.add(disc);
    this.moonDisc = disc;

    // stars
    const starGeo = new THREE.BufferGeometry();
    const N = 420;
    const sp = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 60 + Math.random() * 40;
      sp[i * 3] = Math.cos(a) * r;
      sp[i * 3 + 1] = 4 + Math.random() * 40;
      sp[i * 3 + 2] = -Math.abs(Math.sin(a) * r);
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    this.stars = new THREE.Points(starGeo, new THREE.PointsMaterial({
      color: 0xbcd0ff, size: 0.35, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    }));
    this.scene.add(this.stars);

    // pines (silhouettes)
    const treeMat = new THREE.MeshBasicMaterial({ color: 0x070a12, fog: true });
    const treeMat2 = new THREE.MeshBasicMaterial({ color: 0x0a0f1a, fog: true });
    const mkPine = (x, z, h, s) => {
      const g = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.09 * s, 0.14 * s, h * 0.4, 6), treeMat);
      trunk.position.y = h * 0.2 * s;
      g.add(trunk);
      for (let i = 0; i < 4; i++) {
        const cw = (1.5 - i * 0.28) * s;
        const cone = new THREE.Mesh(new THREE.ConeGeometry(cw, h * 0.34, 7), i % 2 ? treeMat2 : treeMat);
        cone.position.y = (0.34 + i * 0.22) * h * 0.9;
        g.add(cone);
      }
      g.position.set(x, 0, z);
      g.rotation.y = Math.random() * Math.PI;
      this.scene.add(g);
      return g;
    };
    const pines = [
      [-13, -22, 11, 1.5], [-19, -30, 14, 2.0], [-8, -34, 12, 1.6], [9, -26, 13, 1.8],
      [17, -34, 15, 2.2], [4, -42, 16, 2.4], [-26, -46, 17, 2.6], [24, -48, 18, 2.8],
      [-3, -28, 9, 1.2], [13, -20, 8, 1.1],
    ];
    pines.forEach((p) => mkPine(...p));

    // the gate behind the duelist
    const gate = new THREE.Group();
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x141a26, roughness: 0.8, metalness: 0.1 });
    const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.5, 7.2, 0.5), woodMat);
    p1.position.set(-3.4, 3.6, 0);
    const p2 = p1.clone(); p2.position.x = 3.4;
    gate.add(p1, p2);
    const beam = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.55, 0.6), woodMat);
    beam.position.y = 6.6;
    gate.add(beam);
    const beam2 = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.35, 0.8), woodMat);
    beam2.position.y = 7.3;
    gate.add(beam2);
    gate.position.set(0, 0, -11.5);
    this.scene.add(gate);
    this.gate = gate;

    // lanterns
    this.lanterns = [];
    const mkLantern = (x, y, z, s = 1) => {
      const g = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.SphereGeometry(0.22 * s, 16, 12),
        new THREE.MeshBasicMaterial({ color: 0xffc07a })
      );
      body.scale.y = 1.25;
      g.add(body);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({
        map: radialTexture('rgba(255,180,110,0.9)', 'rgba(255,120,40,0)', 128, 0.12),
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
      }));
      glow.scale.set(3.4 * s, 3.4 * s, 1);
      g.add(glow);
      const cord = new THREE.Mesh(
        new THREE.CylinderGeometry(0.012, 0.012, 1.1, 4),
        new THREE.MeshBasicMaterial({ color: 0x1a2030 })
      );
      cord.position.y = 0.85 * s;
      g.add(cord);
      g.position.set(x, y, z);
      g.userData = { base: y, phase: Math.random() * 6.28, glow };
      this.scene.add(g);
      this.lanterns.push(g);
    };
    mkLantern(2.6, 2.7, -2.2, 1);
    mkLantern(-3.2, 2.35, -1.4, 0.85);
    mkLantern(-1.9, 3.1, -9.4, 1.15);
    mkLantern(4.3, 3.4, -8.2, 1.05);

    // drifting embers
    const E = 260;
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
      color: 0xffa860, size: 0.055, map: radialTexture(), transparent: true, opacity: 0.75,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    this.scene.add(this.embers);
  }

  _buildOpponent() {
    const o = new THREE.Group();
    o.position.set(0, 0, -3.35);
    this.opponent = o;
    this.scene.add(o);

    this.oRoot = new THREE.Group(); // leans and turns
    o.add(this.oRoot);

    const robeMat = new THREE.MeshStandardMaterial({ color: 0x0c1120, roughness: 0.72, metalness: 0.25 });
    const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.2, 1.62, 20, 1, true), robeMat);
    robe.position.y = 0.81;
    this.oRoot.add(robe);
    this.robe = robe;

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.34, 0.3, 18), robeMat);
    collar.position.y = 1.66;
    this.oRoot.add(collar);

    // shoulder cloth
    const shl = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), robeMat);
    shl.position.y = 1.62; shl.scale.set(1, 0.5, 1);
    this.oRoot.add(shl);

    this.oHead = new THREE.Group();
    this.oHead.position.y = 1.93;
    this.oRoot.add(this.oHead);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 18, 14), new THREE.MeshStandardMaterial({ color: 0x161c2c, roughness: 0.8 }));
    head.scale.set(1, 1.12, 0.95);
    this.oHead.add(head);

    // the mask
    const maskMat = new THREE.MeshStandardMaterial({ color: 0xf3ece0, roughness: 0.35, metalness: 0.05, emissive: 0x2a2016, emissiveIntensity: 0.5 });
    const mask = new THREE.Mesh(new THREE.SphereGeometry(0.155, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.62), maskMat);
    mask.scale.set(1, 1.22, 0.7);
    mask.position.set(0, 0.01, 0.1);
    mask.rotation.x = -0.25;
    this.oHead.add(mask);
    this.mask = mask;

    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0a0c14 });
    [-0.055, 0.055].forEach((x) => {
      const e = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.016, 0.02), eyeMat);
      e.position.set(x, 0.03, 0.235);
      this.oHead.add(e);
    });
    const mark = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.07, 0.01), new THREE.MeshBasicMaterial({ color: 0xd8433f }));
    mark.position.set(0, -0.03, 0.245);
    this.oHead.add(mark);
    this.maskMark = mark;

    // mask glow for phase 2
    this.maskGlow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: radialTexture('rgba(255,70,110,0.85)', 'rgba(255,40,80,0)', 128, 0.1),
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0,
    }));
    this.maskGlow.scale.set(1.2, 1.2, 1);
    this.maskGlow.position.set(0, 0.02, 0.12);
    this.oHead.add(this.maskGlow);

    // blade
    this.oBlade = new THREE.Group();
    this.oBlade.position.set(0.34, 1.5, 0.06);
    this.oRoot.add(this.oBlade);
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xcfd8ea, roughness: 0.28, metalness: 0.9, emissive: 0x2a3550, emissiveIntensity: 0.6 });
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.035, 1.18, 0.012), steelMat);
    blade.position.y = 0.62;
    this.oBlade.add(blade);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.008, 1.18, 0.016), new THREE.MeshBasicMaterial({ color: 0xdceaff }));
    edge.position.set(0.017, 0.62, 0);
    this.oBlade.add(edge);
    const guardM = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.022, 0.05), new THREE.MeshStandardMaterial({ color: 0x8a6a3a, metalness: 1, roughness: 0.35 }));
    guardM.position.y = 0.01;
    this.oBlade.add(guardM);
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.24, 8), new THREE.MeshStandardMaterial({ color: 0x241a14, roughness: 0.9 }));
    grip.position.y = -0.12;
    this.oBlade.add(grip);
    this.bladeEdge = edge;
    this.oBlade.rotation.z = 0.55;
    this.oBlade.rotation.x = 0.2;

    // cape ribbons
    this.capes = [];
    const capeMat = new THREE.MeshStandardMaterial({ color: 0x0a0e18, roughness: 0.9, side: THREE.DoubleSide });
    for (let i = 0; i < 3; i++) {
      const w = 0.44 - i * 0.06;
      const c = new THREE.Mesh(new THREE.PlaneGeometry(w, 1.5, 1, 5), capeMat);
      c.position.set(0, 1.0, -0.16 - i * 0.02);
      c.rotation.y = (i - 1) * 0.35;
      c.userData = { phase: i * 1.7, w };
      this.oRoot.add(c);
      this.capes.push(c);
    }

    // contact shadow
    const shadow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: radialTexture('rgba(0,0,0,0.75)', 'rgba(0,0,0,0)', 128, 0.18),
      transparent: true, depthWrite: false, opacity: 0.85,
    }));
    shadow.scale.set(2.6, 0.8, 1);
    shadow.position.set(0, 0.03, 0);
    shadow.material.color.setHex(0x000000);
    o.add(shadow);

    // duelist state
    this.oPose = { yaw: 0, lean: 0, bladeZ: 0.55, bladeX: 0.2, headPitch: 0, scale: 1 };
    this.oPoseTarget = { ...this.oPose };
    this.oState = 'idle';
    this.windupAt = 0;
    this.strikeAt = 0;
    this.strikeDir = 'right';
    this.strikeKind = 'slash';
    this.dead = false;
  }

  _buildPlayer() {
    const cam = this.camera;
    this.hand = new THREE.Group();
    cam.add(this.hand);

    const steelMat = new THREE.MeshStandardMaterial({ color: 0xe6eefc, roughness: 0.2, metalness: 0.95, emissive: 0x3d4f7a, emissiveIntensity: 0.9 });
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.028, 1.05, 0.01), steelMat);
    blade.position.y = 0.66;
    this.hand.add(blade);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.006, 1.05, 0.014), new THREE.MeshBasicMaterial({ color: 0xeaf4ff }));
    edge.position.set(0.014, 0.66, 0);
    this.hand.add(edge);
    this.playerEdge = edge;

    const guardM = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.024, 0.045), new THREE.MeshStandardMaterial({ color: 0x9a7a46, metalness: 1, roughness: 0.3 }));
    this.hand.add(guardM);
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.022, 0.26, 8), new THREE.MeshStandardMaterial({ color: 0x1b1410, roughness: 0.95 }));
    grip.position.y = -0.14;
    this.hand.add(grip);

    // sleeve
    const sleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.16, 0.5, 10),
      new THREE.MeshStandardMaterial({ color: 0x131a2a, roughness: 0.85 })
    );
    sleeve.position.set(0, -0.34, 0.02);
    sleeve.rotation.z = -0.12;
    this.hand.add(sleeve);

    this.handBase = { pos: new THREE.Vector3(0.4, -0.66, -0.78), rot: new THREE.Euler(0.34, -0.5, 0.62) };
    this.hand.position.copy(this.handBase.pos);
    this.hand.rotation.copy(this.handBase.rot);

    this.swing = 0;       // 0..1 parry animation
    this.swingDir = 1;
    this.guardAmt = 0;    // 0..1 guard blend
    this.guarding = false;
    this.hurtAmt = 0;
    this.bladeGlow = 0;
  }

  _buildFx() {
    // telegraph ring
    const ringGeo = new THREE.RingGeometry(0.86, 1.0, 64);
    this.tele = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({
      color: 0xa8cdff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false,
    }));
    this.tele.visible = false;
    this.scene.add(this.tele);

    this.teleInner = new THREE.Mesh(new THREE.RingGeometry(0.92, 1.0, 64), new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false,
    }));
    this.teleInner.visible = false;
    this.scene.add(this.teleInner);

    // slash arc
    this.arc = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 2.6),
      new THREE.MeshBasicMaterial({
        map: crescentTexture(), transparent: true, opacity: 0, blending: THREE.AdditiveBlending,
        depthWrite: false, side: THREE.DoubleSide, color: 0xdceaff,
      })
    );
    this.arc.visible = false;
    this.scene.add(this.arc);
    this.arcT = 1;
    this.arcOrigin = new THREE.Vector3();
    this.arcDir = 1;

    // parry flash sprite at impact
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
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // keep a wide but not stretched view on very wide screens
    this.camera.fov = w / h > 2.2 ? 66 : 58;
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
      if (def.rim) this.rimLight.color.setHex(def.rim);
      if (def.mask) this.mask.material.color.setHex(def.mask);
      this.rimLight.intensity = 8;
      this.rimLight.position.z = -6.2 - (def.intensity || 1) * 0.35;
    }
    this.pose('idle');
  }

  pose(name, dir = 'right', kind = 'slash') {
    this.oState = name;
    this.strikeDir = dir;
    this.strikeKind = kind;
    const sign = dir === 'left' ? -1 : dir === 'over' ? 0 : 1;
    if (name === 'idle') {
      this.oPoseTarget = { yaw: 0, lean: 0.03, bladeZ: 0.5, bladeX: 0.18, headPitch: 0.02, scale: 1 };
    } else if (name === 'windup') {
      this.oPoseTarget = {
        yaw: sign * 0.34, lean: -0.12,
        bladeZ: sign > 0 ? -1.5 : 1.9, bladeX: dir === 'over' ? -1.15 : 0.35,
        headPitch: -0.06, scale: 1,
      };
    } else if (name === 'strike') {
      this.oPoseTarget = {
        yaw: -sign * 0.4, lean: 0.34,
        bladeZ: sign > 0 ? 2.3 : -2.2, bladeX: dir === 'over' ? 1.3 : -0.55,
        headPitch: 0.1, scale: 1,
      };
    } else if (name === 'stagger') {
      this.oPoseTarget = { yaw: 0, lean: -0.4, bladeZ: 2.8, bladeX: 0.9, headPitch: 0.35, scale: 1 };
    } else if (name === 'bow') {
      this.oPoseTarget = { yaw: 0, lean: 0.5, bladeZ: 0.9, bladeX: 0.5, headPitch: 0.55, scale: 1 };
    } else if (name === 'dying') {
      this.oPoseTarget = { yaw: 0, lean: -0.5, bladeZ: 3.2, bladeX: 1.2, headPitch: 0.5, scale: 1 };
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
    this.tele.material.opacity = 0.0;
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
    const x = dir === 'left' ? -0.62 : dir === 'over' ? 0 : 0.62;
    const y = dir === 'over' ? 1.9 : 1.42;
    const v = new THREE.Vector3(x, y - this.camera.position.y, -1.35);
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
    this.sparks.burst(p, perfect ? 34 : 18, perfect ? 3.1 : 2.0, perfect ? 0xffe6b8 : 0xbcd6ff);
    this.impact.position.copy(p);
    this.impact.material.color.setHex(perfect ? 0xfff1cf : 0xa8cdff);
    this.impactT = 0;
    this.shake = Math.max(this.shake, perfect ? 0.16 : 0.09);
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
    this.shake = Math.max(this.shake, 0.5);
    this.playerHurt = 1;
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
    this.camOffset.z += 0.0;
  }

  setGuard(on) { this.guarding = on; }

  beat(strength = 1) {
    const ring = this.rings[this.beatIdx || 0];
    this.beatIdx = ((this.beatIdx || 0) + 1) % this.rings.length;
    ring.userData.pulse = 1;
    ring.userData.strength = strength;
    ring.material.color.setHex(strength > 1 ? 0xffc48a : 0x7f92ff);
    this.lanternLight.intensity = 12 + 10 * strength;
  }

  highlight(dt) {
    // called when the opponent should read as "shattering"
    this.maskGlow.material.opacity = Math.min(1, this.maskGlow.material.opacity + dt);
  }

  victory() {
    this.pose('dying');
    this.dead = true;
    this.maskGlow.material.opacity = 0.9;
    const p = this.opponent.position.clone(); p.y = 1.9;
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

    // telegraph
    if (this.tele.visible) {
      const now = SFX.now();
      const span = Math.max(0.08, this.teleTo - this.teleFrom);
      const p = clamp((now - this.teleFrom) / span, 0, 1);
      if (now > this.teleTo + 0.09) {
        this.tele.visible = false;
        this.teleInner.visible = false;
      }
      const shrink = 2.9 - 2.48 * ease(p);
      this.tele.scale.setScalar(shrink);
      this.teleInner.scale.setScalar(shrink * 0.62);
      this.tele.material.opacity = 0.16 + 0.5 * p;
      this.teleInner.material.opacity = 0.5 + 0.5 * p;
      this.tele.rotation.z += dt * (this.teleKind === 'crimson' ? 3.2 : 1.4);
      this.teleInner.rotation.z -= dt * 2.6;
      if (p >= 1) this.tele.material.opacity *= Math.max(0, 1 - (now - this.teleTo) * 6);
      this.ensureFaceCamera(this.tele);
      this.ensureFaceCamera(this.teleInner);
      if (this.strikeKind === 'crimson') {
        this.tele.position.y += Math.sin(t * 26) * 0.0012;
      }
    }

    // slash arc
    if (this.arc.visible) {
      this.arcT = Math.min(1, this.arcT + dt / 0.26);
      const a = this.arcT;
      this.arc.material.opacity = (1 - a) * 0.95;
      const s = 0.7 + a * 0.55;
      this.arc.scale.set(s * this.arcDir, s, 1);
      this.arc.rotation.z += dt * 5.5 * this.arcDir;
      if (a >= 1) this.arc.visible = false;
    }

    // impact flash
    if (this.impactT < 1) {
      this.impactT = Math.min(1, this.impactT + dt / 0.22);
      const a = 1 - this.impactT;
      this.impact.material.opacity = a * a;
      const s = 0.5 + a * 2.2;
      this.impact.scale.set(s, s, 1);
    }

    // opponent pose spring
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

    // cape motion
    this.capes.forEach((c, i) => {
      const ph = t * 1.3 + c.userData.phase;
      c.rotation.x = 0.06 + Math.sin(ph) * 0.05 - op.lean * 0.5;
      c.rotation.z = Math.sin(ph * 0.7 + i) * 0.05;
      c.position.x = Math.sin(ph * 0.6) * 0.02;
    });

    // lanterns sway
    this.lanterns.forEach((l) => {
      const ph = t * 0.9 + l.userData.phase;
      l.position.y = l.userData.base + Math.sin(ph) * 0.035;
      l.rotation.z = Math.sin(ph * 0.8) * 0.05;
    });
    this.lanternLight.intensity += (12 - this.lanternLight.intensity) * Math.min(1, dt * 4);
    this.lanternLight2.intensity = 6 + Math.sin(t * 1.7) * 1.6;

    // floor rings
    this.rings.forEach((r) => {
      if (!r.userData.pulse) { r.material.opacity = Math.max(0, r.material.opacity - dt * 1.4); return; }
      r.userData.pulse = Math.max(0, r.userData.pulse - dt * 0.85);
      const p = 1 - r.userData.pulse;
      r.scale.setScalar(0.35 + p * 7.4);
      r.material.opacity = r.userData.pulse * (r.userData.strength > 1 ? 0.5 : 0.34);
    });

    // embers
    const ep = this.embers.geometry.attributes.position;
    for (let i = 0; i < ep.count; i++) {
      let y = ep.getY(i) + this.emberSpeed[i] * dt;
      if (y > 6.5) { y = 0; ep.setX(i, (Math.random() - 0.5) * 16); ep.setZ(i, -Math.random() * 16 + 1); }
      ep.setY(i, y);
      ep.setX(i, ep.getX(i) + Math.sin(t * 0.6 + i) * dt * 0.06);
    }
    ep.needsUpdate = true;

    // stars twinkle
    this.stars.material.opacity = 0.45 + Math.sin(t * 0.7) * 0.06;

    // ---- first person blade
    const g = clamp(this.guardAmt, 0, 1);
    const sw = this.swing;
    const swingCurve = Math.sin(Math.min(1, sw) * Math.PI) ; // 0..1..0
    const bx = this.handBase.pos.x - g * 0.24 + swingCurve * -0.2 * this.swingDir;
    const by = this.handBase.pos.y + g * 0.26 + swingCurve * 0.16;
    const bz = this.handBase.pos.z + swingCurve * -0.16;
    this.hand.position.set(bx, by, bz);
    this.hand.rotation.x = this.handBase.rot.x + g * 0.5 - swingCurve * 0.9;
    this.hand.rotation.y = this.handBase.rot.y + g * 0.3;
    this.hand.rotation.z = this.handBase.rot.z + g * 0.55 + swingCurve * 0.9 * this.swingDir;
    this.hand.rotation.z += Math.sin(t * 1.4) * 0.012;
    this.hand.position.y += Math.sin(t * 1.6) * 0.006;
    this.swing = Math.max(0, this.swing - dt * 4.4);
    this.bladeGlow = Math.max(0, this.bladeGlow - dt * 2.2);
    this.playerEdge.material.color.setRGB(0.92 + this.bladeGlow * 0.08, 0.96, 1);
    this.playerEdge.scale.set(1 + this.bladeGlow * 0.35, 1, 1);

    // ---- camera
    let targetPos = this.baseCamPos.clone();
    let targetLook = this.baseCamLook.clone();
    if (this.titleMode) {
      const a = Math.sin(t * 0.16) * 0.55;
      targetPos.set(Math.sin(a) * 2.6, 1.7 + Math.sin(t * 0.23) * 0.08, Math.cos(a) * 2.2 - 0.4);
      targetLook.set(0, 1.75, -3.35);
    }
    if (this.sway) {
      targetPos.y += Math.sin(t * 1.1) * 0.012;
      targetPos.x += Math.sin(t * 0.77) * 0.014;
      targetLook.x += Math.sin(t * 0.61) * 0.03;
      targetLook.y += Math.sin(t * 0.9) * 0.02;
    }
    // dodge / hurt recoil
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

    // guard blend
    this.guardAmt += ((this.guarding ? 1 : 0) - this.guardAmt) * Math.min(1, dt * 12);

    // glow toggle
    const glowScale = this.glow ? 1 : 0.35;
    this.lanterns.forEach((l) => { l.userData.glow.material.opacity = 0.75 * glowScale; });

    this.sparks.update(dt);
    this.renderer.render(this.scene, cam);
  }
}
