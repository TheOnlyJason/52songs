// Shows on the timeline and in the piano roll what the open take changed: a light frame and a corner on what is different, a dashed frame where something is gone.
import { box } from '../view.js';
import * as M from '../model.js';

const MARK = '#8ff0c4', DARK = '#10181d', HIGH = 108;
const corner = (g, x, y, s) => { g.beginPath(); g.moveTo(x - s, y); g.lineTo(x, y); g.lineTo(x, y + s); g.closePath(); g.fillStyle = MARK; g.fill(); g.strokeStyle = DARK; g.lineWidth = 1; g.stroke(); };
const frame = (g, x, y, w, h, r = 4) => { box(g, x, y, w, h, r); g.strokeStyle = DARK; g.lineWidth = 4; g.stroke(); g.strokeStyle = MARK; g.lineWidth = 2; g.stroke(); };
const lost = (g, x, y, w, h, r = 4) => { box(g, x, y, w, h, r); g.setLineDash([5, 4]); g.fillStyle = '#8ff0c41c'; g.fill(); g.strokeStyle = MARK; g.lineWidth = 1.5; g.stroke(); g.setLineDash([]); };

export function marks(app, takes) {
  app.views.song.layers.push({ paint(g, v) {
    const m = takes.marks, p = app.project; if (!m || !p) return; const { gutter: G, top: T, W, H, rowH } = v, X = b => Math.round(v.x(b)), row = new Map(p.tracks.map((t, i) => [t.id, i])), y = r => Math.round(v.y(r)), in_ = (a, b) => b > G && a < W;
    g.save(); g.beginPath(); g.rect(G, T, W - G, H - T); g.clip();
    for (const id of m.tracks) { const r = row.get(id); g.fillStyle = MARK; g.fillRect(G, y(r) + 1, 4, rowH - 3); for (const c of app.index.lanes.get(id)) { const a = X(c.t), b = X(c.t + c.len); if (in_(a, b)) g.fillRect(a, y(r) + rowH - 6, b - a - 1, 3); } }
    for (const c of m.lost) { const r = row.get(c.track), a = X(c.t), b = X(c.t + c.len); if (r !== undefined && in_(a, b)) lost(g, a + 1, y(r) + 2, b - a - 3, rowH - 6); }
    for (const [id] of m.clips) { const c = app.index.clips.get(id); if (!c) continue; const a = X(c.t), b = X(c.t + c.len), r = row.get(app.index.pats.get(c.p).track); if (!in_(a, b)) continue; frame(g, a + 1, y(r) + 2, b - a - 3, rowH - 6); if (b - a > 14) corner(g, b - 2, y(r) + 1, 9); }
    g.restore(); g.save(); g.beginPath(); g.rect(G, 0, W - G, H); g.clip(); for (const [i] of m.sections) { const s = p.sections[i], a = X(s.t), b = X(s.t + s.len); if (in_(a, b)) frame(g, a + 2, v.mini + 3, b - a - 4, v.parts - 6, 3); }
    g.fillStyle = MARK; const by = v.mini + v.parts + v.bars; for (const [a, b] of m.spans) if (in_(X(a), X(b))) g.fillRect(X(a), by - 4, X(b) - X(a), 3); g.restore();   // under the bar numbers: where it is heard
  } });
  app.views.notes.layers.push({ paint(g, v) {
    const m = takes.marks, o = v.open; if (!m || !o?.c) return; const { gutter: G, top: T, W, rowH } = v, foot = v.H - v.bottom, { q, c, drums, base } = o; g.save(); g.beginPath(); g.rect(G, T, W - G, foot - T); g.clip();
    const at = (row, t, l) => [v.x(t), Math.round(v.y(row)) + 1, drums ? v.hitW : Math.max(l * v.zx - 1.5, 3), rowH - 3], fits = ([x, y, w, h]) => x < W && x + w > G && y < foot && y + h > T;
    for (const n of m.gone) { if (n.track !== o.t.id || n.t < c.t - 1e-3 || n.t > c.t + c.len - 1e-3) continue; const b = at(drums ? n.row : Math.min(Math.max(HIGH - Math.round(n.n), 0), v.rows - 1), ((n.t - base) % q.len + q.len) % q.len, n.l); if (fits(b)) lost(g, ...b, 3); }
    for (const n of q.notes) if (m.notes.has(`${c.id} ${n.i}`)) { const b = at(v.rowOf(o, n), n.t, n.l); if (!fits(b)) continue; frame(g, ...b, 3); if (b[2] > 10) corner(g, b[0] + b[2], b[1], 6); } g.restore();
  } });
}
