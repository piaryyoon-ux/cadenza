// Cadenza — bootstrap, input, and the frame loop.
import { SFX } from './audio.js?v=20';
import { World } from './scene.js?v=20';
import { UI } from './ui.js?v=20';
import { Game } from './game.js?v=20';
import { Platform } from './sdk.js?v=20';

const BEST_KEY = 'cadenza.best.v1';
const SET_KEY = 'cadenza.settings.v1';

const boot = { started: false, ready: false };
const errors = [];
window.addEventListener('error', (e) => {
  errors.push(String(e.message || e.error));
  if (ui) ui.errors(errors.slice(-3).join('\n'));
});
window.addEventListener('unhandledrejection', (e) => {
  errors.push('promise: ' + String(e.reason));
  if (ui) ui.errors(errors.slice(-3).join('\n'));
});
window.__cadenza = { errors, boot };

const settings = loadSettings();
let ui = null;
let game = null;
let world = null;
let platform = null;

function loadSettings() {
  const base = { volume: 0.8, offset: 0, bloom: true, sway: true };
  try {
    const raw = localStorage.getItem(SET_KEY);
    if (raw) return Object.assign(base, JSON.parse(raw));
  } catch (e) { /* ignore */ }
  return base;
}

function saveSettings() {
  try { localStorage.setItem(SET_KEY, JSON.stringify(settings)); } catch (e) { /* ignore */ }
}

function bestScore() {
  try { return Number(localStorage.getItem(BEST_KEY) || 0) || 0; } catch (e) { return 0; }
}

function setBest(v) {
  if (!v || v <= bestScore()) return bestScore();
  try { localStorage.setItem(BEST_KEY, String(Math.round(v))); } catch (e) { /* ignore */ }
  return Math.round(v);
}

function titleText() {
  const b = Math.max(bestScore(), 0);
  return b > 0 ? `best in the pavilion <b>${b.toLocaleString('en-US')}</b>` : 'no one has kept the night yet';
}

function startAudio() {
  if (SFX.ready) return;
  if (!SFX.init()) return;
  SFX.setVolume(settings.volume);
  SFX.setMuted(false);
}

function showTitle() {
  if (game) game.state = 'title';
  ui.hideAll();
  ui.show('title');
  ui.hud(false);
  world.titleMode = true;
  if (SFX.ready) { SFX.stopSong(); }
  ui.titleBest(titleText());
}

function action(act) {
  startAudio();
  switch (act) {
    case 'begin':
      ui.hideAll();
      game.startRun();
      break;
    case 'howto': ui.show('howto'); break;
    case 'settings': ui.show('settings'); break;
    case 'credits': ui.show('credits'); break;
    case 'fromHowto':
      ui.hideAll();
      game.startRun();
      break;
    case 'title': showTitle(); break;
    case 'face':
      ui.hideAll();
      game.face();
      break;
    case 'next':
      ui.hideAll();
      game.next();
      break;
    case 'retry':
      ui.hideAll();
      game.retry();
      game.face();
      break;
    case 'again':
      ui.hideAll();
      game.retry();
      game.face();
      break;
    case 'resume': game.resume(); break;
    case 'restartDuel':
      game.resume();
      ui.hideAll();
      if (game.state === 'duel') { game.finishing = false; game.run.score = game.duelStartScore ?? game.run.score; game.toIntro(game.run.index); game.face(); }
      break;
    case 'titleQuit':
      SFX.resume();
      showTitle();
      break;
    default: break;
  }
}

function boot0() {
  const canvas = document.getElementById('view');
  world = new World(canvas, { glow: settings.bloom, sway: settings.sway });
  ui = new UI({
    onAction: action,
    onVolume: (v) => { settings.volume = v; saveSettings(); if (SFX.ready) SFX.setVolume(v); },
    onOffset: (v) => { settings.offset = v; saveSettings(); if (game) game.setOffset(v); },
    onBloom: (v) => { settings.bloom = v; saveSettings(); world.setGlow(v); },
    onSway: (v) => { settings.sway = v; saveSettings(); world.setSway(v); },
  });
  platform = new Platform();
  window.__cadenza.sfx = SFX;
  game = new Game({ world, ui, platform });
  window.__cadenza.game = game;
  window.__cadenza.world = world;
  // temporary self-test harness (removed before release)
  try {
    const q = new URLSearchParams(location.search);
    window.__cadenza.game.auto = q.get('selftest') === '1';
    if (q.get('stage')) window.__cadenza.startAt = Number(q.get('stage'));
  } catch (e) { /* ignore */ }

  // settings → UI controls
  const volEl = document.getElementById('set-volume');
  if (volEl) {
    volEl.value = String(Math.round(settings.volume * 100));
    document.getElementById('out-volume').textContent = volEl.value;
    const v2 = document.getElementById('set-volume2');
    if (v2) { v2.value = volEl.value; document.getElementById('out-volume2').textContent = volEl.value; }
  }
  const offEl = document.getElementById('set-offset');
  if (offEl) {
    offEl.value = String(settings.offset || 0);
    document.getElementById('out-offset').textContent = `${settings.offset > 0 ? '+' : ''}${settings.offset || 0} ms`;
    const o2 = document.getElementById('set-offset2');
    if (o2) { o2.value = String(settings.offset || 0); document.getElementById('out-offset2').textContent = document.getElementById('out-offset').textContent; }
  }
  if (ui.bloomBtn) ui.setToggle(ui.bloomBtn, settings.bloom);
  if (ui.swayBtn) ui.setToggle(ui.swayBtn, settings.sway);

  window.addEventListener('resize', () => world.resize());
  window.addEventListener('orientationchange', () => setTimeout(() => world.resize(), 200));

  document.addEventListener('pointerdown', (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    startAudio();
    game.pointerDown();
  }, { passive: true });
  document.addEventListener('pointerup', () => game.pointerUp());
  document.addEventListener('pointercancel', () => game.pointerUp());
  document.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'ArrowDown') e.preventDefault();
    startAudio();
    if (e.code === 'Space' || e.code === 'KeyJ') { game.pointerDown(); setTimeout(() => game.pointerUp(), 140); }
    else if (e.code === 'KeyF') { game.pointerDown(); }
    else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyK') game.dodge();
    else if (e.code === 'Escape' || e.code === 'KeyP') {
      if (game.state === 'pause') game.resume();
      else game.pause();
    }
  });
  window.addEventListener('keyup', (e) => {
    if (e.code === 'Space' || e.code === 'KeyJ' || e.code === 'KeyF') game.pointerUp();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && game.state === 'duel') game.pause();
  });

  platform.init().then(() => {
    platform.onPause((p) => { if (p && game.state === 'duel') game.pause(); });
    platform.onMute((m) => SFX.setMuted(m));
  });

  showTitle();
  requestAnimationFrame(frame);
}

let last = 0;
let frames = 0;
let fpsT = 0;
window.__cadenza.fps = 0;

function frame(t) {
  const nowMs = t || performance.now();
  if (!last) last = nowMs;
  let dt = (nowMs - last) / 1000;
  last = nowMs;
  if (dt > 0.1) dt = 0.1;

  try {
    world.render(dt);
    game.update(dt);
    if (!boot.started) {
      boot.started = true;
      ui.bootDone();
    }
    if (!boot.ready) {
      boot.ready = true;
      platform.ready();
    }
  } catch (err) {
    errors.push(String(err && err.stack || err));
    ui.errors(errors.slice(-2).join('\n'));
    console.error(err);
    return; // stop the loop rather than spam
  }

  frames++;
  fpsT += dt;
  if (fpsT >= 1) { window.__cadenza.fps = Math.round(frames / fpsT); frames = 0; fpsT = 0; }
  requestAnimationFrame(frame);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot0);
} else {
  boot0();
}
