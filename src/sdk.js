// Cadenza — the thin bridge to the OpenGame platform (leaderboard, achievements, pause, mute).
import { og } from '@opengamehq/sdk';

export class Platform {
  constructor() {
    this.connected = false;
    this.preview = false;
    this.board = 'score';
  }

  async init() {
    try {
      await og.init();
      this.connected = !!(og.env && og.env.connected);
      this.preview = !!(og.env && og.env.preview);
    } catch (e) {
      console.warn('OpenGame SDK unavailable', e);
    }
  }

  ready() {
    try { og.ready(); } catch (e) { /* ignore */ }
  }

  onPause(cb) {
    try { og.onPause((p) => cb(!!p)); } catch (e) { /* ignore */ }
  }

  onMute(cb) {
    try { og.audio.onHostMute((m) => cb(!!m)); } catch (e) { /* ignore */ }
  }

  async submitScore(value) {
    if (!this.connected) return false;
    try {
      const r = await og.leaderboard(this.board).submit(Math.max(0, Math.round(value)));
      return !!(r && r.ok);
    } catch (e) { return false; }
  }

  async topScores(limit = 8) {
    if (!this.connected) return null;
    try {
      const r = await og.leaderboard(this.board).top({ limit });
      if (!r || !r.ok) return null;
      const entries = (r.value && r.value.entries) || [];
      return entries.map((e) => ({ handle: e.handle || e.playerHandle || 'guest', score: e.score }));
    } catch (e) { return null; }
  }

  unlock(id) {
    try { og.achievements.unlock(id); } catch (e) { /* ignore */ }
  }

  track(name, props) {
    try { og.track(name, props || {}); } catch (e) { /* ignore */ }
  }
}
