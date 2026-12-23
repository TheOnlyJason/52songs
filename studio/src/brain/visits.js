// What is different from the last time: a small picture of each song is kept in this browser when the person comes and while they work.
import { since, snapshot } from './insight.js';

const AWAY = 30 * 60000, key = w => `52songs-studio/w${w}/visit`, good = s => s && Array.isArray(s.sections) && s.tracks && typeof s.tracks === 'object';
export class Visits {
  constructor(app, tell) {
    Object.assign(this, { app, tell, week: null, rec: null, touched: false }); let timer = 0;
    app.model.on(ch => { if (ch.kind === 'load') return void this.open(); if (ch.kind === 'replace' && !this.touched && this.rec?.fresh) this.rec.start = snapshot(app.model.project); if (ch.kind === 'edit') this.touched = true; clearTimeout(timer); timer = setTimeout(() => this.keep(), 1500); }); globalThis.addEventListener?.('pagehide', () => this.keep()); if (app.model.project) this.open();
  }
  /** {start, startAt: how it was when this visit began; before, beforeAt: when the one before it began; last, lastAt: newest picture} */
  open(now = Date.now()) {
    const p = this.app.model.project, w = this.week = p.week; let r = null; this.touched = false; this.said = null; try { r = JSON.parse(localStorage.getItem(key(w))); } catch { /* none, then */ }
    if (!good(r?.last) || !good(r?.start)) r = { start: snapshot(p), startAt: now, fresh: true }; else if (now - r.lastAt > AWAY) r = { before: r.start, beforeAt: r.startAt, start: r.last, startAt: now, endAt: r.lastAt }; this.rec = r; this.keep(now);
  }
  /** nothing before this visit but looking: the visit before counts on */
  keep(now = Date.now()) { const p = this.app.model.project; if (!this.rec || p?.week !== this.week) return; this.said = null; if (this.touched || !this.rec.last) this.rec.last = snapshot(p); this.rec.lastAt = now; try { localStorage.setItem(key(this.week), JSON.stringify(this.rec)); } catch { /* fine */ } this.tell(); }
  /** [{when: 'now' | time, text: [sentences]}] what was done in this visit, and in the last one */
  get news() {
    if (!this.rec) return []; if (this.said) return this.said; const out = [], safe = (a, b) => { try { return since(a, b); } catch { return []; } }, now = this.app.model.project; if (now?.week !== this.week) return []; const l = safe(this.rec.start, snapshot(now)); if (l.length) out.push({ when: 'now', text: l });
    if (good(this.rec.before)) { const b = safe(this.rec.before, this.rec.start); if (b.length) out.push({ when: this.rec.endAt || this.rec.beforeAt, text: b }); } return this.said = out;
  }
}
