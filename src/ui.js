// Cadenza — screens, HUD, and the small flourishes of feedback.
const $ = (id) => document.getElementById(id);

export class UI {
  constructor(handlers) {
    this.h = handlers || {};
    this.screens = ['title', 'howto', 'settings', 'intro', 'result', 'over', 'pause', 'credits'];
    this.current = null;
    this.flashEl = $('flash');
    this.flashPower = 0;
    this.flashColor = 'white';
    this.comboTimer = 0;
    this.judgeTimer = 0;

    document.querySelectorAll('[data-act]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const act = btn.dataset.act;
        if (this.h.onAction) this.h.onAction(act);
      });
    });

    // settings inputs (title screen + pause screen share the same values)
    const vol = [$('set-volume'), $('set-volume2')];
    const off = [$('set-offset'), $('set-offset2')];
    const volOut = [$('out-volume'), $('out-volume2')];
    const offOut = [$('out-offset'), $('out-offset2')];
    vol.forEach((el) => el && el.addEventListener('input', () => {
      const v = Number(el.value);
      vol.forEach((o) => o && (o.value = String(v)));
      volOut.forEach((o) => o && (o.textContent = String(v)));
      if (this.h.onVolume) this.h.onVolume(v / 100);
    }));
    off.forEach((el) => el && el.addEventListener('input', () => {
      const v = Number(el.value);
      off.forEach((o) => o && (o.value = String(v)));
      offOut.forEach((o) => o && (o.textContent = `${v > 0 ? '+' : ''}${v} ms`));
      if (this.h.onOffset) this.h.onOffset(v);
    }));

    this.bloomBtn = $('set-bloom');
    this.swayBtn = $('set-sway');
    if (this.bloomBtn) this.bloomBtn.addEventListener('click', () => {
      const on = this.bloomBtn.classList.contains('off');
      this.setToggle(this.bloomBtn, on);
      if (this.h.onBloom) this.h.onBloom(on);
    });
    if (this.swayBtn) this.swayBtn.addEventListener('click', () => {
      const on = this.swayBtn.classList.contains('off');
      this.setToggle(this.swayBtn, on);
      if (this.h.onSway) this.h.onSway(on);
    });

    this.embersEl = $('embers');
    this.stamEl = $('stam');
    this.embers = [];
    this.pips = [];
  }

  setToggle(btn, on) {
    btn.textContent = on ? 'On' : 'Off';
    btn.classList.toggle('off', !on);
  }

  get boardEl() { return $('res-board'); }
  get overBoardEl() { return $('over-board'); }

  show(name) {
    this.screens.forEach((s) => {
      const el = $(`screen-${s}`);
      if (el) el.classList.toggle('on', s === name);
    });
    this.current = name || null;
    document.body.style.cursor = name ? 'default' : 'crosshair';
  }

  hideAll() { this.show(null); }

  hud(on) {
    $('hud-top').classList.toggle('on', on);
    $('hud-bottom').classList.toggle('on', on);
    if (!on) $('center-hud').classList.remove('on');
  }

  bootDone() {
    const b = $('boot');
    if (b) { b.classList.add('gone'); setTimeout(() => b.remove(), 900); }
  }

  setStage(label, name) {
    $('hud-stage').textContent = label;
    $('hud-name').textContent = name;
  }

  setHp(frac, instant = false) {
    const f = Math.max(0, Math.min(1, frac));
    if (!instant && this._lastHp !== undefined && Math.abs(this._lastHp - f) < 0.0005) return;
    this._lastHp = f;
    const fill = $('hp-fill');
    const ghost = $('hp-ghost');
    fill.style.transform = `scaleX(${f})`;
    $('hud-hpnum').textContent = `${Math.ceil(f * 100)}%`;
    if (instant) { ghost.style.transform = `scaleX(${f})`; return; }
    clearTimeout(this._ghostT);
    this._ghostT = setTimeout(() => { ghost.style.transform = `scaleX(${f})`; }, 40);
  }

  setScore(n) {
    $('hud-score').textContent = Math.round(n).toLocaleString('en-US');
  }

  setEmbers(n, total) {
    if (this.embers.length !== total) {
      this.embersEl.innerHTML = '<span class="lbl">Ember</span>';
      this.embers = [];
      for (let i = 0; i < total; i++) {
        const d = document.createElement('i');
        d.className = 'ember';
        this.embersEl.appendChild(d);
        this.embers.push(d);
      }
    }
    this.embers.forEach((el, i) => el.classList.toggle('gone', i >= n));
  }

  setStamina(n, total) {
    if (this.pips.length !== total) {
      this.stamEl.innerHTML = '<span class="lbl">Guard</span>';
      this.pips = [];
      for (let i = 0; i < total; i++) {
        const d = document.createElement('i');
        d.className = 'pip';
        this.stamEl.appendChild(d);
        this.pips.push(d);
      }
    }
    this.pips.forEach((el, i) => el.classList.toggle('gone', i >= n));
  }

  combo(n, mult) {
    const el = $('center-hud');
    const c = $('hud-combo');
    if (n <= 1) { el.classList.remove('on'); return; }
    el.classList.add('on');
    c.innerHTML = `${n}<small>chain × ${mult.toFixed(1)}</small>`;
    this.comboTimer = 1.6;
  }

  judge(text, bad = false, ms = 0) {
    const el = $('hud-judge');
    if (!text) { el.classList.remove('on'); return; }
    el.textContent = text;
    el.classList.toggle('bad', bad);
    el.classList.add('on');
    this.judgeTimer = ms > 0 ? ms / 1000 : 0.8;
  }

  tip(text, ms = 0) {
    const el = $('hud-tip');
    if (!el) return;
    if (!text) { el.classList.remove('on'); return; }
    el.textContent = text;
    el.classList.add('on');
    clearTimeout(this._tipT);
    if (ms > 0) this._tipT = setTimeout(() => el.classList.remove('on'), ms);
  }

  flash(color = 'white', power = 0.35) {
    this.flashColor = color;
    this.flashPower = Math.max(this.flashPower, power);
    this.flashEl.classList.toggle('red', color === 'red');
  }

  update(dt) {
    if (this.flashPower > 0) {
      this.flashPower = Math.max(0, this.flashPower - dt * 3.2);
      this.flashEl.style.opacity = String(this.flashPower);
    } else if (this.flashEl.style.opacity !== '0') {
      this.flashEl.style.opacity = '0';
    }
    if (this.judgeTimer > 0) {
      this.judgeTimer -= dt;
      if (this.judgeTimer <= 0) $('hud-judge').classList.remove('on');
    }
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) $('center-hud').classList.remove('on');
    }
  }

  intro({ index, total, name, epithet, line }) {
    $('intro-ep').textContent = `Duel ${roman(index + 1)} of ${roman(total)}`;
    $('intro-name').textContent = name;
    $('intro-sub').textContent = epithet || '';
    $('intro-line').textContent = `“${line}”`;
    this.show('intro');
  }

  result(d) {
    $('res-ep').textContent = d.encore ? `The Encore · wave ${d.wave + 1}` : `Duel ${roman(d.index + 1)} cleared`;
    const g = $('res-grade');
    g.textContent = d.grade;
    g.classList.toggle('s', d.grade === 'S');
    const sc = $('res-score');
    if (sc) sc.textContent = d.score ? `${Math.round(d.score).toLocaleString('en-US')} points` : '';
    $('res-perfect').textContent = d.perfect;
    $('res-good').textContent = d.answered;
    $('res-guard').textContent = d.guard;
    $('res-miss').textContent = d.miss;
    $('res-chain').textContent = d.bestChain;
    $('res-btns').style.display = '';
    this.show('result');
  }

  over(d) {
    $('over-score').textContent = Math.round(d.score).toLocaleString('en-US');
    $('over-line').textContent = d.line;
    this.show('over');
  }

  board(el, entries, mine) {
    if (!el) return;
    if (!entries || !entries.length) { el.innerHTML = ''; return; }
    const rows = entries.slice(0, 8).map((e, i) => {
      const name = (e.handle || e.name || 'guest').toString();
      const me = mine && e.score === mine && e.me;
      return `<li class="${me ? 'me' : ''}"><span class="nm">${i + 1}. ${escapeHtml(name)}</span><span>${Math.round(e.score).toLocaleString('en-US')}</span></li>`;
    }).join('');
    el.innerHTML = `<h3>Pavilion record</h3><ol>${rows}</ol>`;
  }

  clearBoard(el) { if (el) el.innerHTML = ''; }

  titleBest(text) {
    const el = $('title-best');
    if (el) el.innerHTML = text || '';
  }

  errors(msg) {
    let el = document.querySelector('.err');
    if (!el) { el = document.createElement('div'); el.className = 'err'; document.body.appendChild(el); }
    el.textContent = String(msg).slice(0, 400);
  }
}

function escapeHtml(s) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
export function roman(n) { return ROMAN[n - 1] || String(n); }
