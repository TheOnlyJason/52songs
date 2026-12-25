import { FONT, box } from '../view.js';

const INK = '#ffffff';
/** the stretch of the clip on the timeline: drag it, or one of its ends; it keeps to whole bars */
export class Bracket {
  constructor(clip) { this.clip = clip; }
  get on() { return this.clip.shown && this.clip.span; }
  room(v) { const s = this.on; if (!s) return null; const y = v.mini + v.parts; return { l: v.x(s.from), r: v.x(s.to), y, h: v.bars }; }
  front(g, v) {
    const m = this.room(v); if (!m || m.r < v.gutter || m.l > v.W) return; g.save(); g.beginPath(); g.rect(v.gutter, 0, v.W - v.gutter, v.H); g.clip(); const { l, r, y, h } = m;
    g.fillStyle = '#ffffff0d'; g.fillRect(l, v.top, r - l, v.H - v.top); g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); for (const x of [l, r]) { g.moveTo(x, y + 2); g.lineTo(x, v.H); } g.stroke(); box(g, l, y + 1, r - l, h - 2, 4); g.fillStyle = '#ffffff3d'; g.fill(); g.fillStyle = INK; for (const x of [l, r - 6]) { box(g, x, y + 1, 6, h - 2, 2); g.fill(); }
    const a = Math.max(l, v.gutter) + 10, w = Math.min(r, v.W) - a - 14; g.font = `600 13px ${FONT}`; g.textAlign = 'left'; g.textBaseline = 'middle'; const s = v.clipText(g, `Clip ${this.clip.told}`, w); if (s) { box(g, a, y + 3, g.measureText(s).width + 12, h - 6, 3); g.fill(); g.fillStyle = '#161d22'; g.fillText(s, a + 6, y + h / 2 + 0.5); } g.restore();
  }
  /** a press on the name of a section puts the clip there; its menu stays where a menu is expected, under the right button and a long press */
  part(p, v) { if (!this.on || p.x < v.gutter || p.y < v.mini || p.y >= v.mini + v.parts) return null; const i = this.clip.app.project.sections.findIndex(s => p.beat >= s.t && p.beat < s.t + s.len); return i < 0 ? null : { kind: 'clip-part', i }; }
  hit(p, v) { const part = this.part(p, v); if (part) return part; const m = this.room(v); if (!m || p.x < v.gutter || p.y < m.y || p.y > m.y + m.h) return null; const z = p.touch ? 18 : 9, dl = Math.abs(p.x - m.l), dr = Math.abs(p.x - m.r); if (Math.min(dl, dr) < z) return { kind: 'clip-end', side: dl < dr ? 0 : 1 }; return p.x > m.l && p.x < m.r ? { kind: 'clip-span' } : null; }
  cursor(h) { return h.kind === 'clip-end' ? 'ew-resize' : h.kind === 'clip-part' ? 'pointer' : 'grab'; }
  grabs(h) { return h.kind !== 'clip-part'; }
  click(h) { if (h.kind === 'clip-part') this.clip.pick(h.i); }
  menu(h, p, v) { if (h.kind === 'clip-part') v.menu({ kind: 'section', i: h.i }, p); }
  press(h, p) {
    if (h.kind === 'clip-part') return null;
    const { clip } = this, { app } = clip, { bar } = app.project, was = { ...clip.span }, few = clip.fewest * bar, end = Math.floor(app.length / bar + 0.01) * bar, by = q => Math.round((q.beat - p.beat) / bar) * bar, most = Math.max(Math.floor(60 * app.project.bpm / 60 / bar), 1) * bar;
    const move = q => { let { from, to } = was; const d = by(q), snap = b => Math.round(b / bar) * bar; if (h.kind === 'clip-span') { from = Math.min(Math.max(snap(from + d), 0), end - (to - from)); to = from + was.to - was.from; } else if (h.side) to = Math.min(Math.max(snap(to + d), from + few), end, from + most); else from = Math.max(Math.min(snap(from + d), to - few), 0, to - most); clip.drag({ from, to }); };
    return { sideways: true, move, end: () => clip.settle(), cancel: () => { clip.drag(was); clip.settle(); } };
  }
}
