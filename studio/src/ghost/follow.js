import { arranged } from '../arrange/again.js';
import { index } from '../model.js';
import { box } from '../view.js';
import { elsewhere } from './next.js';
import { ripples, touched } from './ripple.js';

const REST = 60000, REFUSALS = 2, MOST = 64;
const written = (p, id) => new Map((index(p).pats.get(id)?.notes || []).map(m => [`${m.t.toFixed(2)}/${m.n}/${m.x || 0}/${m.l.toFixed(2)}`, m]));

/** what else would change after an edit by hand or one kept from Claude: the song before the first edit is held, and every offer is worked out from there to what the song is now */
export class Follow {
  constructor(app, next) {
    Object.assign(this, { app, next, session: null, refusals: 0, quiet: false, count: 0, waiting: null }); app.model.on(c => this.heard(c));
    app.takes?.on(() => { const w = this.waiting, open = app.takes.open; if (open && !w) this.waiting = { tool: open.tool, base: this.before || app.project }; if (open || !w) return; this.waiting = null; if (w.tool === 'chat' && app.project !== w.base) this.begin(w.base); });
    for (const view of [app.views.song, app.views.notes]) view.layers.push({ paint: g => view === app.views.song ? this.mark(g, view) : this.ghosts(g, view) });
  }
  heard(c) {
    if (this.mine) return; if (c.kind !== 'edit' || c.whole) { this.session = null; if (c.kind === 'load') this.waiting = null; return; } if (c.take) { this.before = c.prev; this.session = null; if (this.waiting) this.waiting.base = c.prev; return; } if (!c.quiet) this.begin(c.prev);
  }
  begin(base) {
    const { app } = this, p = app.project; if (!arranged(p)) { this.session = null; return; } const l = touched(base, p), old = this.session, now = Date.now(); if (!l.length) return; if (l.length > 1) { this.session = null; return; }
    this.session = old && !old.taken && !old.refused.size && old.track === l[0] && now - old.at < REST ? { ...old, at: now } : { base, track: l[0], at: now, n: ++this.count, refused: new Set() }; this.next.later();
  }
  get live() { return Boolean(this.session) && !this.quiet; }
  get offers() {
    const { session: s, app } = this, p = app.project; if (!this.live) return []; if (s.for !== p) { s.for = p; s.list = ripples(s.base, p, { track: s.track, refused: s.refused }); if (!s.list.length) s.list = elsewhere(p, s.base).filter(o => !s.refused.has(o.id)); } return s.list;
  }
  get steps() { const { bar } = this.app.project; return this.offers.map(o => ({ id: `ripple:${o.id}`, ripple: o, text: o.text, button: 'Do it', make: () => { const r = o.make(this.app.project); return r && (r.project ? r : { project: r, title: o.text, note: '', from: Math.max(o.from - bar, 0), to: o.to }); } })); }
  put(o, made) { const { app, session: s } = this; this.mine = true; try { return app.edit(o.text, () => made, { merge: `ripple ${s.n}`, long: true, by: 'studio' }); } finally { this.mine = false; } }
  take(step, made) { const s = this.session; if (!s || !this.put(step.ripple, made)) return; s.taken = true; this.refusals = 0; }
  // the same figure from another step of the key is a guess, so it is asked for one by one
  all() { let n = 0; for (; n < MOST; n++) { const o = this.offers.find(x => x.kind === 'twin' || x.kind === 'chord'); if (!o) break; this.take({ ripple: o }, o.make(this.app.project)); } return n; }
  refuse(step) { const s = this.session; if (!s) return; s.refused.add(step.ripple.id); s.for = null; if (++this.refusals < REFUSALS) return; this.quiet = true; this.app.say('Nothing more is suggested after an edit', { label: 'Go on suggesting', run: () => { this.wake(); } }); }
  get on() { return !this.quiet && this.next.on; }
  toggle() { if (this.on) { this.quiet = true; this.next.now(); } else if (this.next.on) this.wake(); else this.next.toggle(true); }
  wake() { this.quiet = false; this.refusals = 0; this.next.now(); }
  show(step) { const o = step?.ripple, v = this.app.views.song; if (!o || !v.W) return; const x = v.x(o.from); if (x < v.gutter || v.x(o.to) > v.W) v.reveal?.(o.from); }

  // between a change of the song and the next look at it, the offer still speaks of the song before
  get marked() { const { next, app } = this; return next.of === app.project && next.step?.ripple || null; }
  mark(g, v) {
    const o = this.marked, p = this.app.project; if (!o?.bars) return; g.save(); g.beginPath(); g.rect(v.gutter, v.top, v.W - v.gutter, v.H - v.top - v.bottom); g.clip(); g.setLineDash([4, 3]); g.lineWidth = 2; g.strokeStyle = '#ffb066'; g.fillStyle = '#ffb06626';
    for (const id of o.tracks) for (const b of o.bars) { const c = index(p).lanes.get(id).find(k => k.t < (b + 1) * p.bar - 0.01 && k.t + k.len > b * p.bar + 0.01); if (!c) continue; const y = v.y(v.rowOfClip(c.id)), x = v.x(b * p.bar), w = p.bar * v.zx; if (x + w < v.gutter || x > v.W) continue; box(g, x + 1, y + 2, Math.max(w - 2, 3), v.rowH - 4, 3); g.fill(); g.stroke(); } g.restore();
  }
  ghosts(g, v) {
    const o = this.marked, open = v.open; if (!o?.tracks?.includes(open?.t.id)) return; const made = this.next.made()?.project; if (!made) return; const was = written(this.app.project, open.q.id), now = written(made, open.q.id), fresh = [...now].filter(([k]) => !was.has(k)).map(([, m]) => m), gone = [...was].filter(([k]) => !now.has(k)).map(([, m]) => m);
    g.save(); g.beginPath(); g.rect(v.gutter, v.top, v.W - v.gutter, v.H - v.bottom - v.top); g.clip(); g.setLineDash([4, 3]); g.lineWidth = 1.5; for (const [l, line, fill] of [[gone, '#ff9b8f', '#1a2228b0'], [fresh, '#ffb066', '#ffb06640']]) for (const m of l) { const x = v.x(m.t), y = Math.round(v.y(v.rowOf(open, m))), w = open.drums ? v.hitW : Math.max(m.l * v.zx - 1.5, 3); if (x > v.W || x + w < v.gutter) continue; box(g, x + 0.75, y + 1.75, w - 1.5, v.rowH - 4.5, 3); g.fillStyle = fill; g.fill(); g.strokeStyle = line; g.stroke(); } g.restore();
  }
}
