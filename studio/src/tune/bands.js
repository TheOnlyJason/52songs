// Time effects on the timeline: a layer of it (View.layers in ../view.js). Those of an instrument or a block lie at the bottom of its row, those of the whole song in a row of their own below, which is there while the song has any.
// Click: chosen (app.state.times, keys of ../times.js). Pull it: somewhere else; its ends: longer or shorter. Twice: the panel opens.
import * as T from '../times.js';
import { FONT, box, coarse, tag } from '../view.js';
import { barBeat } from '../theory.js';

const INK = '#12191e', COLOR = '#bfe3ee', CHOSEN = '#ffffff', r5 = x => Math.round(x * 1e5) / 1e5 || 0;
export class Bands {
  constructor(app, show) {
    Object.assign(this, { app, show, held: null }); const v = this.v = app.views.song; v.layers.push(this); const room = () => { const n = app.project?.times?.some(e => !e.track) ? coarse() ? 28 : 20 : 0; if (v.bottom === n) return; v.bottom = n; v.rowsFit(); v.head(); v.measure(); };
    app.on(what => {
      if (what.has('project') || what.has('week') || what.has('side')) { room(); const s = app.state.times.filter(k => T.find(app.project, k)); if (s.length !== app.state.times.length) return app.set({ times: s }); }
      if (what.has('sel') && !what.has('times') && app.state.sel.size && app.state.times.length) return app.set({ times: [] }); if (what.has('times')) v.redraw();
    });
    app.keys.push(e => { if (e.ctrlKey || e.metaKey || e.altKey || !app.state.times.length || app.state.panel !== 'song' || e.target.closest?.('input, select, .tune, dialog')) return false; if (e.key === 'Delete' || e.key === 'Backspace') { away(app); return true; } if (e.key === 'Escape' && !v.drag) { app.set({ times: [] }); return true; } return false; });
  }
  /** what is really heard, with its place on the screen */
  bands(v) {
    const p = this.app.project, out = [], add = (key, lane, t, len, e) => { const whole = lane === T.WHOLE, r = whole ? -1 : p.tracks.findIndex(k => k.id === lane), tall = whole || v.rowH >= 40, h = whole ? v.bottom - 5 : tall ? 16 : 8, y = whole ? v.H - v.bottom + 3 : v.y(r + 1) - h - 4; if (whole || r >= 0) out.push({ key, e, t, len, whole, tall, y, h, l: v.x(t), r: v.x(t + len) }); };
    const p2 = this.held ? this.held.p : p; if (!p2.times?.length && !p2.clips.some(c => c.e)) return out; for (const [lane, l] of T.lanes(p2)) for (const w of l) add(w.clip ? `${w.clip}/${w.e.id}` : w.e.id, lane, w.t, w.len, w.e); return out;
  }
  paint(g, v) {
    const p = this.app.project; if (!p) return; const G = v.gutter, W = v.W, H = v.H;
    if (v.bottom) { g.fillStyle = '#28323a'; g.fillRect(G, H - v.bottom, W - G, v.bottom); g.fillStyle = '#1b2126'; g.fillRect(0, H - v.bottom, W, 1); g.font = `600 13px ${FONT}`; g.fillStyle = '#c4d0d7'; g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillText(v.clipText(g, 'Whole song', G - 14), G - 8, H - v.bottom / 2 + 1); g.textAlign = 'left'; }
    const on = new Set(this.app.state.times); g.save(); g.beginPath(); g.rect(G, v.top, W - G, H - v.top); g.clip();
    for (const b of this.bands(v)) {
      if (b.r < G || b.l > W) continue; const l = b.l + 0.5, w = Math.max(b.r - b.l - 1, 3), sel = on.has(b.key); g.save(); if (!b.whole) { g.beginPath(); g.rect(G, v.top, W - G, H - v.top - v.bottom); g.clip(); } else { g.fillStyle = '#bfe3ee17'; g.fillRect(l, v.top, w, H - v.top - v.bottom); }
      box(g, l, b.y, w, b.h, 3); g.fillStyle = sel ? CHOSEN : COLOR; g.fill(); g.strokeStyle = sel ? '#f59d4c' : INK; g.lineWidth = sel ? 2 : 1; g.stroke();
      if (b.tall && w > 26) { g.font = `600 13px ${FONT}`; g.fillStyle = INK; g.textBaseline = 'middle'; const L = Math.max(l, G); g.fillText(v.clipText(g, T.KINDS[b.e.k].name, Math.min(b.r, W) - L - 8), L + 5, b.y + b.h / 2 + 0.5); } g.restore();
    } g.restore();
  }
  front(g, v) { if (this.held && v.last) tag(g, this.held.text, v.last.x, v.last.y, v.W, v.H, v.gutter); }
  hit(p, v) {
    if (p.x < v.gutter || p.y < v.top || !this.app.project) return null; const more = p.touch ? 8 : 2, l = this.bands(v).filter(b => (b.whole || p.y < v.H - v.bottom) && p.x >= b.l - more && p.x <= b.r + more && p.y >= b.y - (b.whole ? 3 : p.touch ? 5 : 1) && p.y <= b.y + b.h + 4);
    const b = l.sort((a, c) => this.app.state.times.includes(c.key) - this.app.state.times.includes(a.key))[0]; if (!b) return v.bottom && p.y >= v.H - v.bottom ? { kind: 'nothing' } : null; const w = b.r - b.l, k = Math.min(p.touch ? 16 : 7, w / 4); return { kind: 'time', key: b.key, edge: p.x > b.r - k ? 'r' : p.x < b.l + k ? 'l' : null };
  }
  /** a finger scrolls over one that is not chosen yet */
  grabs(h) { return h.kind !== 'time' || this.app.state.times.includes(h.key); }
  cursor(h) { return h.kind === 'nothing' ? 'default' : h.edge ? 'ew-resize' : 'grab'; }
  pick(h) { if (h.kind === 'time') this.app.set({ times: [h.key], sel: new Set() }); }
  click(h) { if (h.kind === 'nothing') this.app.set({ times: [] }); else { this.pick(h); if (innerWidth >= 1100 || this.app.state.tool === 'tune') this.show('time'); } }
  dbl(h) { if (h.kind === 'time') { this.pick(h); this.show('time'); } }
  menu(h, p) { if (h.kind !== 'time') return; this.pick(h); const { app } = this, f = T.find(app.project, h.key); app.menu([{ label: 'Change it', run: () => this.show('time') }, { label: 'Listen', run: () => listen(app, f.t) }, ...(app.readOnly ? [] : ['-', { label: 'Delete', run: () => away(app) }])], p.ev.clientX, p.ev.clientY); }
  press(h, p, v) {
    if (h.kind !== 'time') return null; this.pick(h); const { app } = this, p0 = app.project, f = T.find(p0, h.key); if (!f || app.readOnly) return null; const end = f.t + f.len, lo = f.clip ? f.clip.t : 0, hi = f.clip ? f.clip.t + f.clip.len : app.length, least = 0.0625; let next = p0;
    return { sideways: true, kind: 'time', move: q => {
      const d = q.beat - p.beat, snap = b => v.snap(b, q.free); let t = f.t, e = end; if (h.edge === 'r') e = Math.min(Math.max(snap(end + d), t + least), hi); else if (h.edge === 'l') t = Math.max(Math.min(snap(f.t + d), e - least), lo); else { t = Math.max(Math.min(snap(f.t + d), hi - f.len), lo); e = t + f.len; }
      next = T.change(p0, h.key, x => T.sized({ ...x, t: r5(t - (f.clip ? f.clip.t : 0)) }, r5(e - t))); this.held = { p: next, text: `${T.KINDS[f.e.k].name}: ${barBeat(t, p0)}, ${beats(e - t)}` }; v.redraw();
    }, end: () => { this.held = null; if (next !== p0) app.edit(h.edge ? 'length of a time effect' : 'move a time effect', p => p === p0 ? next : p); v.redraw(); }, cancel: () => { this.held = null; v.redraw(); } };
  }
}
export const beats = x => `${+x.toFixed(2)} beat${Math.abs(x - 1) < 5e-3 ? '' : 's'}`;
/** from a bar before it */
export function listen(app, t) { const b = app.project.bar; app.do.song.to(Math.max(Math.floor(t / b + 1e-6) * b - b, 0), true); }
export function away(app) { const l = app.state.times; if (l.length && app.edit(l.length > 1 ? 'delete time effects' : 'delete the time effect', p => l.reduce((q, k) => T.change(q, k, () => null), p))) app.say('Time effect deleted', { label: 'Undo', run: () => app.undo() }); }
