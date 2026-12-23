// Small answers to what somebody does: what has just landed or changed lights up once, and the names of the instruments move with what they play.
const LAST = 320, MANY = 40, still = matchMedia('(prefers-reduced-motion: reduce)');
const ring = (g, x, y, w, h, k, color) => { const out = 1 - (1 - k) ** 3, d = 5 * out; g.globalAlpha = (1 - k) * 0.9; g.strokeStyle = color; g.lineWidth = 2.5 * (1 - k) + 0.5; g.beginPath(); g.roundRect(x - d, y - d, w + 2 * d, h + 2 * d, 4 + d); g.stroke(); g.globalAlpha = (1 - out) * 0.45; g.fillStyle = '#fff'; g.beginPath(); g.roundRect(x, y, w, h, 4); g.fill(); g.globalAlpha = 1; };

class Glow {
  constructor(view, place) { Object.assign(this, { view, place, ids: new Set(), from: 0 }); view.layers.push(this); }
  light(ids) { if (still.matches || !ids.length || ids.length > MANY) return; this.ids = new Set(ids); this.from = performance.now(); this.view.ask(); }
  front(g, view) {
    if (!this.ids.size) return; const k = (performance.now() - this.from) / LAST; if (k >= 1 || view.drag) { this.ids.clear(); return; }
    g.save(); g.beginPath(); g.rect(view.gutter, view.top, view.W - view.gutter, view.H - view.top - view.bottom); g.clip(); for (const r of this.place(this.ids)) ring(g, ...r, k, '#fff'); g.restore(); view.ask();
  }
}

export function glow(app) {
  const { song, notes } = app.views, blocks = new Glow(song, ids => { const x = app.index; return [...ids].map(i => x.clips.get(i)).filter(Boolean).map(c => [song.x(c.t), song.y(song.rowOfClip(c.id)) + 1, Math.max(c.len * song.zx - 1, 2), song.rowH - 4]); });
  const dots = new Glow(notes, ids => { const o = notes.open; return !o ? [] : o.q.notes.filter(n => ids.has(n.i)).map(n => [notes.x(n.t), notes.y(notes.rowOf(o, n)) + 1, Math.max((o.drums ? notes.rowH * 0.6 : n.l * notes.zx), 5), notes.rowH - 2]); });
  app.model.on(change => {
    if (!['edit', 'undo', 'redo'].includes(change.kind) || !change.prev || app.readOnly) return; const now = app.project, was = change.prev; if (was.clips !== now.clips) { const old = new Map(was.clips.map(c => [c.id, c])); blocks.light(now.clips.filter(c => { const o = old.get(c.id); return !o || o.t !== c.t || o.len !== c.len || o.p !== c.p || o.tr !== c.tr; }).map(c => c.id)); }
    const id = app.state.pattern, q = was.patterns !== now.patterns && now.patterns.find(p => p.id === id), o = q && was.patterns.find(p => p.id === id); if (q && o && q.notes !== o.notes) { const old = new Map(o.notes.map(n => [n.i, n])); dots.light(q.notes.filter(n => { const m = old.get(n.i); return !m || m.t !== n.t || m.n !== n.n || m.l !== n.l; }).map(n => n.i)); }
  });
}
