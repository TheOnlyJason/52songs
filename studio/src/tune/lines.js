// The pitch lines of the notes in the piano roll (bend.js): drawn on every note that has one; while Slide is on (app.state.slide) also made and changed there with
// mouse, pen or finger. A layer of the piano roll, see View.layers in view.js.
//
//   pull a note         the pitch leaves it where it was taken and arrives where it is let go; at its first pixels: it starts there and slides to its own pitch
//   a round handle      a point of the line: move it. The little diamond between two points bends the way between them
//   twice on a line     a new point; twice on a point: gone. Right click or a long touch on a point: a menu
import { FONT, coarse, mix, tag } from '../view.js';
import * as M from '../model.js';
import * as B from '../bend.js';
import { glides } from '../compile.js';
import { barBeat, inKey, noteName, snapTo } from '../theory.js';

const HIGH = 108, INK = '#11181d', signed = x => `${x > 0 ? '+' : x < 0 ? '−' : ''}${+Math.abs(x).toFixed(2)}`;
/** can this instrument slide? 'all' of its sounds, 'some', or 'none' */
export function able(project, track, notes) {
  const used = new Set(notes?.length ? notes.map(n => n.x || 0) : track.voices.keys()), l = [...used].map(x => track.voices[x]).filter(Boolean).map(v => v.layers.some(la => glides(project, la)));
  return l.every(Boolean) ? 'all' : l.some(Boolean) ? 'some' : 'none';
}
/** the nearest pitch a line may have: a semitone, with the lock one of the key; free: any, by hundredths */
export function pitchAt(app, n, free) { if (free) return Math.round(n * 100) / 100; const r = Math.round(n); if (!app.state.lock || inKey(r, app.key)) return r; for (const d of n > r ? [1, -1, 2] : [-1, 1, -2]) if (inKey(r + d, app.key)) return r + d; return r; }

export class Lines {
  constructor(app) { this.app = app; this.held = null; }   // held: the lines of the notes in hand, while they are pulled: Map note -> line
  get on() { return this.app.state.slide && !this.app.readOnly; }
  voice(o, n) { return o.t.voices[n.x || 0]; }
  line(o, n) { return this.held?.get(n.i) ?? B.lineOf(this.voice(o, n), n); }
  /** the height of a pitch on the screen: the middle of its row */
  y(v, o, n) { return v.y(HIGH - n - o.shift + 0.5); }
  /** the pitch at this height */
  n(v, o, p) { return HIGH - p.row + 0.5 - o.shift; }

  // ---- drawing
  paint(g, v) { const o = v.open; if (!o || o.drums) return this.marks(g, v, o); this.clipped(g, v, () => { for (const n of o.q.notes) if (!this.held?.has(n.i) && !v.drag?.which?.has(n.i)) this.draw(g, v, o, n); }); }
  front(g, v) {
    const o = v.open; if (!o || o.drums) return; if (this.held) this.clipped(g, v, () => { for (const n of o.q.notes) if (this.held.has(n.i)) this.draw(g, v, o, n); });
    const d = v.drag; if (d?.which && d.at) this.clipped(g, v, () => { for (const n of o.q.notes) if (d.which.has(n.i)) { const m = d.at(n); this.draw(g, v, o, { ...n, t: m.t, l: m.l, n: HIGH - m.row - o.shift, s: B.refit(n.s, n.l, m.l) }, true); } });
    if (this.told && v.last && v.drag) tag(g, this.told, v.last.x, v.last.y, v.W, v.H, v.gutter);
  }
  clipped(g, v, fn) { g.save(); g.beginPath(); g.rect(v.gutter, v.top, v.W - v.gutter, v.H - v.bottom - v.top); g.clip(); fn(); g.restore(); }
  /** a hit that slides has a small sign: the grid of drum sounds has no room for pitches */
  marks(g, v, o) { if (!o) return; this.clipped(g, v, () => { g.strokeStyle = INK; g.lineWidth = 2; for (const n of o.q.notes) if (n.s) { const x = v.x(n.t) + 3, y = v.y(v.rowOf(o, n)) + v.rowH / 2, w = Math.max(v.hitW - 7, 4), d = B.line(n.s, n.l) - B.line(n.s, 0) || (n.s.v ? 0.1 : 0); g.beginPath(); g.moveTo(x, y + Math.sign(d) * 4); g.lineTo(x + w, y - Math.sign(d) * 4); g.stroke(); } }); }
  draw(g, v, o, n, moving) {
    const s = moving ? n.s : this.line(o, n); if (!s) return this.on && this.chosen(n) ? this.stubs(g, v, o, n) : undefined; const x0 = v.x(n.t), x1 = v.x(n.t + n.l); if (x1 < v.gutter || x0 > v.W) return;
    const spb = 60 / this.app.project.bpm, a = Math.max(x0, v.gutter - 2), b = Math.min(x1, v.W + 2), own = Boolean(n.s) || this.held?.has(n.i); g.beginPath();
    for (let x = a, first = true; ; x += 2) { const e = Math.min(x, b), y = this.y(v, o, n.n + B.at(s, (e - x0) / v.zx, spb)); if (first) g.moveTo(e, y); else g.lineTo(e, y); first = false; if (e >= b) break; }
    g.lineJoin = g.lineCap = 'round'; g.globalAlpha = own ? 1 : 0.6; g.strokeStyle = INK; g.lineWidth = own ? 5 : 3.5; g.stroke(); g.strokeStyle = this.chosen(n) ? '#ffffff' : '#ffe2b8'; g.lineWidth = own ? 2.2 : 1.4; g.stroke(); g.globalAlpha = 1;
    const name = n.w ? n.w.replace(/-$/, '') : noteName(n.n + o.shift, this.app.key), y = v.y(HIGH - Math.round(n.n + o.shift)), at = Math.max(x0, v.gutter) + 14; g.font = `600 13px ${FONT}`; const w = g.measureText(name).width;   // the line would cross it out
    if (v.rowH >= 12 && at + w + 8 < x1) { g.fillStyle = mix(o.t.color, '#ffffff', this.chosen(n) ? 0.42 : 0); g.fillRect(at - 3, y + 2, w + 6, v.rowH - 4); g.fillStyle = '#161d22'; g.textBaseline = 'middle'; g.fillText(name, at, y + v.rowH / 2 - 0.5); }
    if (this.on && this.chosen(n) && !moving) this.handles(v, o, n, s).forEach(h => this.handle(g, h));
  }
  /** a chosen note without a line shows where it can be taken */
  stubs(g, v, o, n) { for (const x of [v.x(n.t) + 5, v.x(n.t + n.l) - 6]) if (n.l * v.zx > 26) this.handle(g, { x, y: this.y(v, o, n.n), kind: 'stub' }); }
  handle(g, { x, y, kind }) {
    const r = kind === 'point' ? 5.5 : 4; g.beginPath(); if (kind === 'way') { g.moveTo(x, y - 6); g.lineTo(x + 6, y); g.lineTo(x, y + 6); g.lineTo(x - 6, y); g.closePath(); } else g.arc(x, y, r, 0, 7);
    g.fillStyle = kind === 'way' ? '#f59d4c' : '#ffffff'; g.fill(); g.lineWidth = 1.5; g.strokeStyle = INK; g.stroke();
  }
  chosen(n) { return this.app.state.notes.has(n.i); }
  handles(v, o, n, s) {
    const p = s.p || [], in_ = t => n.l * v.zx > 26 ? t < 1e-3 ? 5 : t > n.l - 1e-3 ? -6 : 0 : 0,   // those at the ends a little inside: where one note slides into the next, both can be taken
      out = p.map(([t, up], k) => ({ kind: 'point', k, i: n.i, x: v.x(n.t + t) + in_(t), y: this.y(v, o, n.n + up) }));
    for (let k = 1; k < p.length; k++) if (Math.abs(p[k][1] - p[k - 1][1]) > 0.4 && (p[k][0] - p[k - 1][0]) * v.zx > (coarse() ? 60 : 30)) { const t = (p[k][0] + p[k - 1][0]) / 2; out.push({ kind: 'way', k, i: n.i, x: v.x(n.t + t), y: this.y(v, o, n.n + B.line(s, t)) }); }
    return out;
  }

  // ---- what is where
  hit(p, v) {
    const o = v.open; if (!this.on || !o || o.drums || p.x < v.gutter || p.y < v.top || p.y > v.H - v.bottom || p.ev?.button === 1) return null; const reach = p.touch ? 20 : 9; let best = null, least = reach;
    for (const n of o.q.notes) if (this.chosen(n)) { const s = this.line(o, n); if (s) for (const h of this.handles(v, o, n, s)) { const d = Math.hypot(h.x - p.x, h.y - p.y) + (h.kind === 'way' ? 2 : 0) + (p.x < v.x(n.t) - 1 || p.x > v.x(n.t + n.l) + 1 ? reach / 2 : 0); if (d < least) { least = d; best = h; } } }
    if (best) return best; const spb = 60 / this.app.project.bpm, more = p.touch ? 9 : 3; let near = null;
    for (const n of o.q.notes) {
      const x0 = v.x(n.t), x1 = v.x(n.t + Math.max(n.l, 6 / v.zx)); if (p.x < x0 - more || p.x > x1 + more) continue; const s = this.line(o, n), t = Math.min(Math.max((p.x - x0) / v.zx, 0), n.l), row = v.y(HIGH - Math.round(n.n + o.shift));
      const body = p.y >= row - more && p.y < row + v.rowH + more, off = s ? Math.abs(p.y - this.y(v, o, n.n + B.at(s, t, spb))) : 99, line = off < (p.touch ? 14 : 7); if (!body && !line) continue;
      const score = (this.chosen(n) ? 4 : 0) + (line ? 2 : 0) + (p.y >= row && p.y < row + v.rowH ? 1 : 0); if (!near || score > near.score) near = { kind: 'body', i: n.i, at: t, score };
    }
    return near;
  }
  cursor(h) { return h.kind === 'point' ? 'move' : h.kind === 'way' ? 'ns-resize' : 'crosshair'; }
  note(v, i) { return v.open.q.notes.find(n => n.i === i); }
  choose(i, more) { const S = this.app.state; if (!S.notes.has(i)) this.app.set({ notes: new Set(more ? [...S.notes, i] : [i]) }); }

  // ---- doing
  press(h, p, v) {
    const { app } = this, o = v.open; this.choose(h.i, p.shift || p.ctrl); const n = this.note(v, h.i); if (!n) return null; const which = h.kind === 'body' ? v.picked(o) : [n];
    if (able(app.project, o.t, which) === 'none') { this.refuse(o); return null; }
    const lines = new Map(which.map(m => [m.i, B.lineOf(this.voice(o, m), m) || undefined])), id = o.q.id, g = v.grid, change = { way: this.bow, point: this.shift, body: this.pull }[h.kind].call(this, h, p, v, o, n, lines);
    const free = m => m.free || app.state.slideFree, snap = (b, m) => free(m) || !g ? b : snapTo(o.base + n.t + b, g) - o.base - n.t; let done = false;
    const d = { kind: 'slide', still: h.kind === 'way', move: m => { this.held = change(m, free(m), b => snap(b, m)); done = true; }, cancel: () => { this.held = null; this.told = ''; v.redraw(); }, end: () => {
      const held = this.held; this.held = null; this.told = ''; v.redraw(); if (!done || !held) return; if (app.edit(held.size > 1 ? 'slide notes' : 'slide a note', r => M.bendNotes(r, id, new Set(held.keys()), (s, m) => held.get(m.i)))) this.hear(v, n.i);
    } }; v.redraw(); return d;
  }
  /** pull a note: the line leaves it at the place where it was taken and arrives under the pointer */
  pull(h, p, v, o, n, lines) {
    const px = 1 / v.zx, edge = Math.min((p.touch ? 18 : 10) * px, n.l / 4), first = h.at < edge, last = h.at > n.l - edge, from = n.n + B.line(lines.get(n.i), h.at), y0 = this.n(v, o, p);
    return (m, free, snap) => {
      const to = pitchAt(this.app, free ? from + this.n(v, o, m) - y0 : this.n(v, o, m) + o.shift, free) - (free ? 0 : o.shift), by = to - n.n, way = (m.x - p.x) * px, far = Math.abs(way) * v.zx > 8, out = new Map();
      const a = snap(h.at), b = far ? snap(h.at + way) : null; let said;
      for (const [i, s] of lines) {
        const k = this.note(v, i), rel = t => i === n.i ? t : t > n.l / 2 ? Math.max(k.l - n.l + t, 0) : Math.min(t, k.l), use = B.usual(k.l); let q;
        if (first) q = B.SHAPES.start(s, k.l, { by, take: far && way > 0 ? Math.max(rel(b), 0.02) : use });
        else if (last) q = B.SHAPES.end(s, k.l, { by, take: far && way < 0 ? Math.max(k.l - rel(b), 0.02) : use });
        else if (!far) q = B.through(s, k.l, rel(a), rel(a) + Math.min(use, k.l - rel(a)), by); else q = b > a ? B.through(s, k.l, rel(a), rel(b), by) : B.through(s, k.l, rel(b), rel(a), by);
        out.set(i, B.tidy(q, k.l)); if (i === n.i) said = q;
      }
      const name = noteName(Math.round(to + o.shift), this.app.key); this.told = said && Math.abs(by) > 0.005 ? `${first ? 'from ' : 'to '}${name}${free ? ` ${signed(to - Math.round(to))}` : ''} (${signed(by)})` : 'its own pitch'; return out;
    };
  }
  /** move one point of a line */
  shift(h, p, v, o, n, lines) {
    const s = lines.get(n.i), pts = s.p, [t0, up0] = pts[h.k], y0 = this.n(v, o, p); return (m, free, snap) => {
      const lo = h.k ? pts[h.k - 1][0] + 0.01 : 0, hi = h.k < pts.length - 1 ? pts[h.k + 1][0] - 0.01 : n.l, t = Math.min(Math.max(Math.abs(m.x - p.x) < 4 ? t0 : snap(t0 + (m.x - p.x) / v.zx), lo), hi);
      const to = free ? pitchAt(this.app, n.n + up0 + this.n(v, o, m) - y0, true) : pitchAt(this.app, this.n(v, o, m) + o.shift) - o.shift, up = Math.min(Math.max(to - n.n, -B.FAR), B.FAR);
      this.told = `${noteName(Math.round(n.n + up + o.shift), this.app.key)} (${signed(up)}), ${barBeat(o.base + n.t + t, this.app.project)}`; return new Map([[n.i, { ...s, p: pts.map((q, k) => k === h.k ? [t, up, ...q.slice(2)] : q) }]]);
    };
  }
  /** bend the way between two points */
  bow(h, p, v, o, n, lines) {
    const s = lines.get(n.i), q = s.p[h.k], up = q[1] > s.p[h.k - 1][1] ? 1 : -1, c0 = q[2] ?? 0; return m => { let c = Math.min(Math.max(c0 + (m.y - p.y) / 14 * up, -9), 9); if (Math.abs(c) < 0.4) c = 0; c = Math.round(c * 10) / 10; this.told = c ? c > 0 ? 'late' : 'early' : 'straight'; return new Map([[n.i, { ...s, p: s.p.map((x, k) => k === h.k ? [x[0], x[1], c] : x) }]]); };
  }
  down(h, p, v) { if (h.kind === 'body' && !p.touch) return; }
  click(h, p, v) { const S = this.app.state; if (h.kind !== 'body') return; if (p.shift || p.ctrl || S.many) { const s = new Set(S.notes); s.has(h.i) ? s.delete(h.i) : s.add(h.i); this.app.set({ notes: s }); } else this.app.set({ notes: new Set([h.i]) }); this.hear(v, h.i); }
  dbl(h, p, v) { const o = v.open, n = this.note(v, h.i); if (!n) return; if (h.kind === 'point') return this.drop(v, h); if (able(this.app.project, o.t, [n]) === 'none') return this.refuse(o); if (h.kind === 'body') this.change(v, n, 'point in the pitch line', s => { const g = v.grid, t = g && !this.app.state.slideFree ? Math.min(Math.max(snapTo(o.base + n.t + h.at, g) - o.base - n.t, 0), n.l) : h.at; return insert(s, n.l, t); }, true); }
  drop(v, h) { this.change(v, this.note(v, h.i), 'delete a point of the pitch line', s => ({ ...s, p: s.p.filter((_, k) => k !== h.k) })); }
  change(v, n, label, fn) { if (this.app.edit(label, r => M.bendNotes(r, v.open.q.id, new Set([n.i]), fn))) this.hear(v, n.i); }
  menu(h, p, v) {
    const { app } = this; this.choose(h.i); if (h.kind === 'body') return app.menu(app.noteMenu(p.touch), p.ev.clientX, p.ev.clientY); const n = this.note(v, h.i), q = B.lineOf(this.voice(v.open, n), n)?.p?.[h.k]; if (!q) return;
    const way = c => () => this.change(v, n, 'way of the slide', s => ({ ...s, p: s.p.map((x, k) => k === h.k ? [x[0], x[1], ...(c === undefined ? [] : [c])] : x) }));
    app.menu([...(h.k ? [{ title: 'The way to this point' }, ...WAYS.map(([label, c]) => ({ label, on: wayOf(q[2]) === label, run: way(c) })), '-'] : []), h.kind === 'point' && { label: 'Delete this point', run: () => this.drop(v, h) }], p.ev.clientX, p.ev.clientY);
  }
  refuse(o) { this.app.say(cannot(o.t)); }
  hear(v, i) { const n = v.open?.q.notes.find(m => m.i === i); if (n) v.hear(n); }
}
export const cannot = t => `${t.name} cannot slide: ${t.voices.some(x => x.layers.some(la => la.y === 'piano')) ? 'a piano string keeps the pitch it was struck with' : 'its sound has no pitch that could move'}. Another instrument can play these notes with slides.`;
export const WAYS = [['Smooth', undefined], ['Straight', 0], ['Late', 4], ['Early', -4]];
export const wayOf = c => c === undefined ? 'Smooth' : c > 0.2 ? 'Late' : c < -0.2 ? 'Early' : 'Straight';
/** a new point on the line at beat t, the line stays as it is as far as it can. Points on a level are kept until something is pulled there: tidy() would take them away, so the new one is a little hill of a semitone */
export function insert(s, len, t) {
  const p = s?.p?.length ? s.p : [[0, 0], [len, 0]], y = B.line({ p }, t), k = p.findIndex(q => q[0] > t), flat = k > 0 && Math.abs(p[k][1] - p[k - 1][1]) < 1e-3; if (p.some(q => Math.abs(q[0] - t) < 0.02)) return s;
  if (!flat) return { ...s, p: k < 0 ? [...p, [t, y]] : [...p.slice(0, k), [t, y, ...p[k].slice(2)], ...p.slice(k)] };
  const w = Math.min(0.25, (t - p[k - 1][0]) * 0.9, (p[k][0] - t) * 0.9); return { ...s, p: [...p.slice(0, k), [t - w, y], [t, y + 1], [t + w, y], ...p.slice(k)] };
}
