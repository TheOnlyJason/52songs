// What is different from the last time: a small picture of each song is kept in this browser when the person comes and while they work.
import { since, snapshot } from './insight.js';

const AWAY = 30 * 60000, plain = o => o !== null && typeof o === 'object' && !Array.isArray(o), key = w => `52songs-studio/w${w}/visit`;
const good = s => plain(s) && typeof s.bpm === 'number' && typeof s.key === 'string' && Array.isArray(s.sections) && s.sections.every(x => Array.isArray(x) && typeof x[1] === 'string') && plain(s.tracks) && Object.values(s.tracks).every(t => Array.isArray(t) && plain(t[6]));
export class Visits {
  constructor(app, tell) {
    Object.assign(this, { app, tell, week: null, rec: null, touched: false, active: 0, song: null }); const later = () => { clearTimeout(this.timer); this.timer = setTimeout(() => this.keep(), 1500); };
    app.model.on(ch => {
      if (ch.kind === 'load') { this.keep(); return this.open(); }   // the other song first, as it was left
      if (ch.kind === 'edit') { this.back(); this.touched = true; } this.song = app.model.project; if (ch.kind === 'replace' && !this.touched && this.rec?.fresh) this.rec.start = snapshot(this.song); later();
    });
    for (const ev of ['pointerdown', 'keydown']) globalThis.addEventListener?.(ev, () => this.back(), { capture: true, passive: true }); globalThis.addEventListener?.('pagehide', () => this.keep()); if (app.model.project) this.open();
  }
  /** somebody is here. After a long rest in an open page this is a new visit too */
  back(now = Date.now()) { if (this.rec && now - this.active > AWAY) { this.keep(); this.open(now); this.tell(); } this.active = now; }
  /** {start, startAt: how it was when this visit began; before, beforeAt: when the one before it began, endAt: and ended; last, lastAt: newest picture} */
  open(now = Date.now()) {
    const p = this.song = this.app.model.project, w = this.week = p.week; let r = null; this.touched = false; this.said = null; this.active = now; try { r = JSON.parse(localStorage.getItem(key(w))); } catch { /* none, then */ }
    if (!good(r?.last) || !good(r?.start) || !(r.lastAt > 0)) r = { start: snapshot(p), startAt: now, fresh: true }; else if (now - r.lastAt > AWAY) r = { before: r.start, beforeAt: r.startAt, start: r.last, startAt: now, endAt: r.lastAt }; this.rec = r; this.keep();
  }
  keep() { clearTimeout(this.timer); const p = this.song; if (!this.rec || !p || p.week !== this.week) return; this.said = null; if (this.touched || !this.rec.last) this.rec.last = snapshot(p); this.rec.lastAt = this.active; try { localStorage.setItem(key(this.week), JSON.stringify(this.rec)); } catch { /* fine */ } this.tell(); }
  /** [{when: 'now' | time, text: [sentences]}] what was done in this visit, and in the last one */
  get news() {
    if (!this.rec) return []; if (this.said) return this.said; const out = [], now = this.app.model.project; if (now?.week !== this.week) return []; const l = since(this.rec.start, snapshot(now)); if (l.length) out.push({ when: 'now', text: l });
    if (good(this.rec.before)) { const b = since(this.rec.before, this.rec.start); if (b.length) out.push({ when: this.rec.endAt || this.rec.beforeAt, text: b }); } return this.said = out;
  }
}
