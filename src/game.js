// Cadenza — the duel: judgment, chain, composure, and the run around them.
import { SFX } from './audio.js?v=20';
import { STAGES, LEAD, encoreStage } from './data.js?v=20';
import { roman } from './ui.js?v=20';

const W_PERFECT = 0.058;
const W_GOOD = 0.135;
const MAX_EMBERS = 4;
const MAX_STAMINA = 3;

const DIRMAP = { l: 'left', r: 'right', o: 'over' };

export class Game {
  constructor({ world, ui, platform }) {
    this.world = world;
    this.ui = ui;
    this.platform = platform;

    this.state = 'boot';
    this.events = [];
    this.pending = [];
    this.schedule = null;
    this.offsetSec = 0;

    this.run = { score: 0, index: 0, encore: false, wave: 0, cleared: [] };
    this.duel = null;
    this.resolving = false;

    this.guardHeld = false;
    this.guardDownAt = 0;
    this.invulnUntil = -1;
    this.recoverUntil = -1;
    this.staminaTimer = 0;
    this.hitLatch = 0;

    SFX.onStep = (step, time) => this.onStep(step, time);
  }

  // ---------------------------------------------------------------- clock
  now() { return SFX.now(); }
  judgeTime() { return SFX.heardNow() - this.offsetSec; }
  setOffset(ms) { this.offsetSec = (Number(ms) || 0) / 1000; }

  pushEvent(e) {
    const q = this.events;
    if (!q.length || q[q.length - 1].at <= e.at) q.push(e);
    else {
      let i = q.length - 1;
      while (i >= 0 && q[i].at > e.at) i--;
      q.splice(i + 1, 0, e);
    }
  }

  // ---------------------------------------------------------------- flow
  startRun() {
    this.run = { score: 0, index: 0, encore: false, wave: 0, cleared: [] };
    this.toIntro(0);
  }

  stageDef() {
    if (this.run.encore) return encoreStage(this.run.wave);
    return STAGES[Math.min(this.run.index, STAGES.length - 1)];
  }

  toIntro(index) {
    if (!this.run.encore) this.run.index = index;
    const def = this.stageDef();
    this.lastDef = def;
    this.state = 'intro';
    this.ui.hud(false);
    this.ui.intro({
      index: this.run.encore ? Math.min(this.run.wave, 11) : this.run.index,
      total: this.run.encore ? 12 : STAGES.length,
      name: def.name,
      epithet: def.epithet,
      line: def.line,
    });
    this.world.loadStage(def);
    this.world.titleMode = false;
    if (SFX.ready) SFX.startSong({ ...def, intensity: 1 });
  }

  face() {
    const def = this.stageDef();
    this.beginDuel(def);
  }

  beginDuel(def) {
    this.ui.hideAll();
    this.state = 'duel';
    this.def = def;
    this.resolving = false;
    this.encore = !!def.endless;
    this.duelStartScore = this.run.score;

    this.buildSchedule(def.bars);
    this.pattern2 = null;
    this.phase2 = false;
    this.active = false;
    this.pass = 0;
    this.stepCount = 0;

    this.duel = {
      hp: def.hp, maxHp: def.hp,
      chain: 0, bestChain: 0,
      perfect: 0, good: 0, blocked: 0, miss: 0, total: 0,
      embers: MAX_EMBERS, stamina: MAX_STAMINA,
    };
    this.pending = [];
    this.events = [];
    this.invulnUntil = -1;
    this.recoverUntil = -1;
    this.guardHeld = false;

    this.world.loadStage(def);
    this.world.titleMode = false;

    this.ui.hud(true);
    this.ui.setStage(
      this.encore ? `Encore · ${this.run.wave + 1}` : `Duel ${roman(this.run.index + 1)}`,
      def.name
    );
    this.ui.setHp(1, true);
    this.ui.setEmbers(MAX_EMBERS, MAX_EMBERS);
    this.ui.setStamina(MAX_STAMINA, MAX_STAMINA);
    this.ui.setScore(this.run.score);
    this.ui.clearBoard(this.ui.boardEl);
    this.ui.judge(`Bow`, false);
    this.ui.tip('');
    if (!this.encore && this.run.index === 0) {
      this.ui.tip('Tap as the ring closes  ·  hold to guard  ·  shift to step back', 11000);
    }

    SFX.startSong(def);
  }

  buildSchedule(bars) {
    const resolves = Array.from({ length: 64 }, () => []);
    const announces = Array.from({ length: 64 }, () => []);
    bars.forEach((bar, bi) => bar.forEach((st) => {
      const pos = bi * 16 + st.s;
      const lead = LEAD[st.k] || 4;
      const s = { pos, s: st.s, kind: st.k, dir: DIRMAP[st.d] || 'right', lead };
      resolves[pos].push(s);
      announces[((pos - lead) % 64 + 64) % 64].push(s);
    }));
    this.schedule = { resolves, announces };
  }

  // ---------------------------------------------------------------- stepping
  onStep(step, time) {
    if (this.state !== 'duel' || !this.schedule) return;
    const ls = step % 64;
    if (ls === 0 && step > 0) {
      this.pass++;
      if (this.pattern2) { this.buildSchedule(this.pattern2); this.pattern2 = null; }
    }
    const sch = this.schedule;
    const resolveLive = (st) => !(this.pass === 0 && st.pos < 16) && !this.finishing;

    for (const st of sch.announces[ls]) {
      const wrap = ls > st.pos ? 1 : 0;
      const targetPass = this.pass + wrap;
      if ((targetPass === 0 && st.pos < 16) || this.finishing) continue;
      const strikeTime = time + st.lead * SFX.stepDuration;
      this.pushEvent({ at: time, type: 'announce', strike: st, strikeTime });
    }
    for (const st of sch.resolves[ls]) {
      if (!resolveLive(st)) continue;
      this.pushEvent({ at: time, type: 'resolve', strike: st, strikeTime: time });
    }
    if (ls % 4 === 0 && !this.finishing) {
      this.pushEvent({ at: time, type: 'beat', strong: ls === 0 ? 1.6 : 1 });
    }
  }

  // ---------------------------------------------------------------- events
  processEvents() {
    const now = SFX.now();
    let guard = 0;
    while (this.events.length && this.events[0].at <= now && guard++ < 200) {
      const e = this.events.shift();
      if (e.type === 'announce') this.onAnnounce(e);
      else if (e.type === 'resolve') this.onResolve(e);
      else if (e.type === 'beat') this.world.beat(e.strong || 1);
      else if (e.type === 'settle') this.settle(e.record);
      else if (e.type === 'end') this.endDuel(e.win);
    }
  }

  onAnnounce(e) {
    const st = e.strike;
    if (this.state !== 'duel' || this.finishing) return;
    this.world.announce({ dir: st.dir, kind: st.kind, from: e.at, to: e.strikeTime });
    SFX.windup(e.at, st.kind);
    SFX.swing(e.strikeTime - 0.11, st.kind);

    const record = { ...st, t: e.strikeTime, result: null };
    this.duel.total++;
    this.pending.push(record);
    this.pushEvent({ at: e.strikeTime + W_GOOD + 0.02, type: 'settle', record });
  }

  onResolve(e) {
    if (this.state !== 'duel') return;
    if (e.strike.kind === 'feint') {
      this.world.pose('idle');
      this.world.swing = 0.2;
      SFX.whiff(SFX.now());
      return;
    }
    this.world.resolveStrike({ dir: e.strike.dir, kind: e.strike.kind });
  }

  // ---------------------------------------------------------------- judgment
  settle(rec) {
    if (!rec || rec.result) return;
    if (this.state !== 'duel') return;
    const t = rec.t;
    const d = this.duel;
    if (!d || this.finishing) { rec.result = 'void'; return; }

    if (this.invulnUntil > t) {
      rec.result = 'dodged';
      this.ui.judge('Stepped', false);
      return;
    }
    if (rec.kind === 'feint') {
      rec.result = 'feint';
      return;
    }
    if (this.guardHeld && rec.kind !== 'crimson') {
      rec.result = 'blocked';
      d.blocked++;
      d.chain = 0;
      d.stamina = Math.max(0, d.stamina - 1);
      this.staminaTimer = 0;
      this.world.guardHit(rec.dir);
      SFX.guard(t);
      this.ui.setStamina(d.stamina, MAX_STAMINA);
      this.ui.combo(0, 1);
      this.ui.judge(d.stamina === 0 ? 'Guard spent' : 'Guarded', d.stamina === 0);
      return;
    }
    // struck
    rec.result = 'hit';
    d.miss++;
    d.chain = 0;
    d.embers = Math.max(0, d.embers - 1);
    this.world.hurt(rec.dir);
    SFX.hurt(t);
    this.ui.flash('red', 0.45);
    this.ui.setEmbers(d.embers, MAX_EMBERS);
    this.ui.combo(0, 1);
    this.ui.judge('Struck', true);
    this.shake = 0.5;
    if (d.embers <= 0) this.finish(false);
  }

  tap() {
    if (this.state !== 'duel' || this.finishing) return;
    const t = this.judgeTime();
    if (t < this.recoverUntil) return;

    let best = null;
    let bestD = 1e9;
    for (const rec of this.pending) {
      if (rec.result) continue;
      const dd = Math.abs(t - rec.t);
      if (dd < bestD) { bestD = dd; best = rec; }
    }

    if (best && bestD <= W_GOOD) {
      if (best.kind === 'feint') { this.whiff(t, 'Baited'); best.result = 'feinted'; return; }
      const perfect = bestD <= W_PERFECT;
      best.result = perfect ? 'perfect' : 'good';
      this.answer(best, perfect);
      return;
    }
    this.whiff(t, 'Too soon');
  }

  whiff(t, label) {
    const d = this.duel;
    d.chain = 0;
    this.recoverUntil = t + 0.34;
    this.world.swing = 1;
    this.world.bladeGlow = 0.25;
    SFX.whiff(t);
    this.ui.combo(0, 1);
    this.ui.judge(label, true);
  }

  answer(rec, perfect) {
    const d = this.duel;
    if (perfect) { d.chain++; d.perfect++; } else { d.good++; }
    d.bestChain = Math.max(d.bestChain, d.chain);
    const mult = this.multiplier();
    const dmg = (perfect ? 100 : 45) * mult;
    d.hp = Math.max(0, d.hp - dmg);
    this.run.score += (perfect ? 120 : 50) * mult;

    this.world.parry(perfect, rec.dir);
    SFX.parry(SFX.now(), perfect);
    this.ui.flash('white', perfect ? 0.26 : 0.12);
    this.ui.judge(perfect ? 'Perfect' : 'Answered', false);
    this.ui.combo(d.chain, mult);
    this.ui.setScore(this.run.score);
    this.ui.setHp(d.hp / d.maxHp);

    if (perfect && d.chain === 20) this.platform.unlock('chain_20');
    if (d.perfect === 1 && perfect) this.platform.unlock('first_parry');

    if (!this.phase2 && d.hp <= d.maxHp * 0.5) {
      this.phase2 = true;
      this.pattern2 = this.def.bars2 || this.def.bars;
      this.world.maskGlow.material.opacity = 0.8;
      this.world.maskMark.material.color.setHex(0xff2d55);
      SFX.gong(SFX.now());
      this.ui.judge('Their mask slips', false);
      this.ui.flash('white', 0.2);
    }
    if (d.hp <= 0) this.finish(true);
  }

  multiplier() { return 1 + Math.min(20, this.duel.chain) * 0.1; }

  finish(win) {
    if (this.finishing) return;
    this.finishing = true;
    this.finishingKind = win;
    this.pending.forEach((r) => { if (!r.result) r.result = 'void'; });
    this.pending = [];
    this.pushEvent({ at: SFX.now() + (win ? 1.7 : 1.5), type: 'end', win });
    if (win) {
      this.world.victory();
      SFX.gong(SFX.now());
      SFX.riser(SFX.now(), 1.4);
      this.ui.flash('white', 0.3);
      this.ui.judge('', false);
    } else {
      this.world.defeat();
      SFX.gong(SFX.now() + 0.1);
    }
  }

  endDuel(win) {
    if (this.state !== 'duel') return;
    SFX.stopSong();
    this.ui.tip('');
    this.world.hideTelegraph();
    this.finishing = false;
    const d = this.duel;
    const answered = d.perfect + d.good + d.blocked + d.miss;
    const acc = answered ? d.perfect / Math.max(1, d.perfect + d.good + d.miss) : 0;

    if (!win) {
      this.state = 'over';
      this.ui.hud(false);
      const line = this.encore
        ? `You fell in the Encore, wave ${this.run.wave + 1}.`
        : `You fell to ${this.def.name}, duel ${roman(this.run.index + 1)}.`;
      this.ui.over({ score: this.run.score, line });
      this.platform.submitScore(this.run.score);
      this.platform.track('duel_end', { result: 'lost', stage: this.run.index + 1 });
      this.loadBoard(this.ui.overBoardEl);
      return;
    }

    const grade = acc >= 0.9 ? 'S' : acc >= 0.75 ? 'A' : acc >= 0.55 ? 'B' : 'C';
    const clearBonus = 1000 + (this.encore ? 600 + this.run.wave * 300 : this.run.index * 250);
    const gradeBonus = grade === 'S' ? 1500 : grade === 'A' ? 900 : grade === 'B' ? 400 : 100;
    const emberBonus = d.embers * 400;
    this.run.score += clearBonus + gradeBonus + emberBonus;
    this.run.cleared.push(this.def.id);

    this.state = 'result';
    this.ui.hud(false);
    this.ui.setScore(this.run.score);
    this.ui.result({
      index: this.run.index, grade, encore: this.encore, wave: this.run.wave,
      perfect: d.perfect, guard: d.blocked, miss: d.miss, bestChain: d.bestChain,
    });
    const nextBtn = document.querySelector('#res-btns [data-act="next"]');
    if (nextBtn) nextBtn.textContent = this.encore ? 'Deeper' : this.run.index >= STAGES.length - 1 ? 'Enter the Encore' : 'Next duel';

    this.platform.submitScore(this.run.score);
    this.platform.track('duel_end', { result: 'won', stage: this.encore ? 0 : this.run.index + 1, chain: d.bestChain });
    if (d.embers === MAX_EMBERS) this.platform.unlock('no_ember_lost');
    if (!this.encore) this.platform.unlock('first_duel');
    if (!this.encore && this.run.index === STAGES.length - 1) this.platform.unlock('all_five');
    if (this.encore && this.run.wave >= 4) this.platform.unlock('encore_5');
    this.loadBoard(this.ui.boardEl);
  }

  async loadBoard(el) {
    if (!el) return;
    const res = await this.platform.topScores(8);
    if (res) this.ui.board(el, res, this.run.score);
  }

  next() {
    if (this.state !== 'result') return;
    if (this.encore) {
      this.run.wave++;
      this.toIntro(this.run.index);
      return;
    }
    if (this.run.index >= STAGES.length - 1) {
      this.run.encore = true;
      this.run.wave = 0;
      this.toIntro(this.run.index);
      return;
    }
    this.run.index++;
    this.toIntro(this.run.index);
  }

  retry() {
    if (this.state === 'duel') return;
    this.run.score = this.duelStartScore ?? this.run.score;
    this.toIntro(this.run.index);
  }

  // ---------------------------------------------------------------- input
  pointerDown() {
    if (this.state === 'duel') {
      this.guardDownAt = this.now();
      this.tap();
    }
  }

  pointerUp() {
    this.guardHeld = false;
    this.guardDownAt = 0;
    this.world.setGuard(false);
  }

  dodge() {
    if (this.state !== 'duel' || this.finishing) return;
    const d = this.duel;
    if (d.stamina <= 0) return;
    const t = this.judgeTime();
    if (this.invulnUntil > t + 0.1) return;
    d.stamina--;
    this.staminaTimer = 0;
    this.invulnUntil = t + 0.42;
    this.recoverUntil = t + 0.16;
    this.world.dodge();
    this.world.swing = 0.3;
    SFX.step(SFX.now());
    this.ui.setStamina(d.stamina, MAX_STAMINA);
  }

  // ---------------------------------------------------------------- loop
  update(dt) {
    this.processEvents();
    if (this.auto) this.autoAnswer();
    const d = this.duel;
    if (this.state === 'duel' && d) {
      // hold-to-guard
      if (this.guardDownAt > 0 && !this.guardHeld && SFX.now() - this.guardDownAt > 0.13 && !this.finishing) {
        this.guardHeld = true;
        this.world.setGuard(true);
      }
      // stamina regen
      this.staminaTimer += dt;
      if (this.staminaTimer > 3.4 && d.stamina < MAX_STAMINA) {
        d.stamina++;
        this.staminaTimer = 0;
        this.ui.setStamina(d.stamina, MAX_STAMINA);
        SFX.chime(SFX.now(), 4, this.def ? this.def.root : 55);
      }
      this.ui.setHp(d.hp / d.maxHp);
    }
    this.ui.update(dt);
  }

  // ---------------------------------------------------------------- self test
  autoAnswer() {
    if (this.state !== 'duel' || this.finishing) return;
    const t = this.judgeTime();
    for (const rec of this.pending) {
      if (rec.result) continue;
      if (t >= rec.t - 0.11 && t < rec.t + 0.11) { this.lastAuto = rec.t; this.tap(); return; }
    }
  }

  // ---------------------------------------------------------------- pause
  pause() {
    if (this.state !== 'duel' && this.state !== 'result') return;
    this.pausedFrom = this.state;
    this.state = 'pause';
    SFX.suspend();
    this.ui.show('pause');
    this.guardHeld = false;
    this.world.setGuard(false);
  }

  resume() {
    if (this.state !== 'pause') return;
    this.state = this.pausedFrom || 'duel';
    this.ui.hideAll();
    SFX.resume();
  }
}
