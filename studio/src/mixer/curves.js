// Volume curves on the timeline: a layer over the rows (view.layers), entries in the menus of blocks, instruments and sections, and keys while a curve is open.
import { FONT, box, coarse, tag } from '../view.js';
import { barBeat } from '../theory.js';
import * as L from './lines.js';

const { MIX, MOST } = L, INK = '#f3f7f9', DARK = '#10181d', clamp = (x, a, b) => Math.min(Math.max(x, a), b), per = v => `${Math.round(v * 100)} %`;

export class Curves {
  constructor(app) {
    this.app = app; this.id = null; this.at = -1; const a = app.adds; app.keys.unshift(e => this.key(e));
    a.block.push(() => app.state.sel.size ? [this.fadeItem(0), this.fadeItem(1)] : []);
    a.track.push(id => [{ label: 'Draw its volume', off: app.readOnly, run: () => this.open(id) }]);
    a.section.push(i => { const s = app.project.sections[i], off = app.readOnly, go = (name, fn) => () => { if (app.edit(name, p => L.setLine(p, MIX, fn(L.lineOf(p, MIX), s.t, s.t + s.len)))) app.say(`${name} over ${s.name}`, { label: 'Undo', now: true, run: () => app.undo() }); };
      return [{ label: 'Fade the song in here', off, run: go('Fade in', L.fadeIn) }, { label: 'Fade the song out here', off, run: go('Fade out', L.fadeOut) }, L.lineOf(app.project, MIX).length > 0 && { label: 'Take the song’s fades away', off, run: () => app.edit('no fades', p => L.setLine(p, MIX, [])) }]; });
    app.on(what => { if (!this.id) return; if (what.has('week') || app.readOnly || !app.index.tracks.has(this.id)) this.close(); else if (what.has('project')) this.at = Math.min(this.at, this.line.length - 1); });
  }
  get view() { return this.app.views.song; }
  get line() { return L.lineOf(this.app.project, this.id); }
  /** once the timeline is there */
  hang() { const v = this.view; if (v && !v.layers.includes(this)) v.layers.push(this); }
  fadeItem(side) {
    const { app } = this, x = app.index, p = app.project, cs = [...app.state.sel].map(i => x.clips.get(i)).filter(Boolean), most = Math.max(...cs.map(c => c.len)), now = cs.length ? L.fadeOf(cs[0])[side] : 0, words = b => b < 0.01 ? 'Off' : app.views.song.words(b), name = side ? 'Fade out' : 'Fade in';
    const l = [0, 1, p.bar / 2, p.bar, 2 * p.bar, 4 * p.bar, 8 * p.bar].filter((b, i, a) => b < most - 0.01 && a.indexOf(b) === i), set = b => () => app.edit(name.toLowerCase(), q => L.setFade(q, app.state.sel, side, b));
    return { label: name, hint: words(now), off: app.readOnly, sub: () => [...l.map(b => ({ label: words(b), on: Math.abs(b - now) < 0.01, run: set(b) })), { label: cs.length > 1 ? 'Over each whole block' : 'Over the whole block', on: Math.abs(now - most) < 0.01, run: set(1e5) }] };
  }

  // ---- the curve that is open
  open(id) {
    const { app } = this; if (app.readOnly) return app.edit(); this.hang(); this.close(); this.id = id; this.at = -1; app.set({ panel: 'song' }); this.view.revealRow(this.row); this.view.scroll.focus({ preventScroll: true }); this.tell(coarse() ? 'Tap the row to set points, drag them.' : 'Click the row to set points, drag them. Double-click removes one.'); this.view.redraw();
  }
  close() { if (!this.id) return; this.id = null; const d = this.done; this.done = null; d?.(); this.view?.redraw(); }
  /** the message stands as long as the curve is open */
  tell(text) { const { app } = this, name = app.index.tracks.get(this.id).name, mine = this.id; this.done = null; let live = true; app.say(`Volume of ${name}: ${text}`, { label: 'Done', run: () => { if (live) this.close(); }, gone: () => { if (this.mark === mark && this.id === mine) { live = false; } } }, 0); const mark = this.mark = {}; this.done = () => { if (this.mark === mark && live) app.hush?.(); }; }
  edit(l, label = 'volume curve', merge) { return this.app.edit(label, p => L.setLine(p, this.id, l), merge ? { merge: `curve ${this.id} ${merge}` } : {}); }
  get row() { return this.app.project.tracks.findIndex(t => t.id === this.id); }
  span(r) { const v = this.view, y = v.y(r) + 3, h = v.rowH - 7; return [y, h]; }
  Y(r, f) { const [y, h] = this.span(r); return y + h * (1 - Math.min(f, MOST) / MOST); }
  f(r, y) { const [t, h] = this.span(r), v = clamp((1 - (y - t) / h) * MOST, 0, MOST); return Math.abs(v - 1) < 0.045 ? 1 : v < 0.03 ? 0 : Math.round(v * 100) / 100; }
  /** a new point there, or the one that is there already: [line, its number] */
  add(b, f) { const l = L.trim([...this.line, [b, f]]); let i = -1; l.forEach((q, k) => { if (Math.abs(q[0] - b) < 1e-3) i = k; }); return [l, i]; }
  words(i, l = this.line) { return l[i] ? `bar ${barBeat(l[i][0], this.app.project)}, ${per(l[i][1])}` : ''; }

  // ---- the layer
  hit(p, v) {
    if (!this.id || p.x < v.gutter || p.y < v.top || Math.floor(p.row) !== this.row) return null; const z = p.touch ? 22 : 9, near = this.line.map((q, i) => [Math.hypot(v.x(q[0]) - p.x, (this.Y(this.row, q[1]) - p.y) * (p.touch ? 0.6 : 1)), i]).filter(q => q[0] < z).sort((a, b) => a[0] - b[0])[0];
    return near ? { kind: 'point', i: near[1] } : { kind: 'curve' };
  }
  cursor(h) { return h.kind === 'point' ? 'move' : 'copy'; }
  press(h, p, v) {
    const own = this.line; let l = own, i = h.i, moved = false; const start = v.snap(p.beat, p.free); if (h.kind !== 'point') { [l, i] = this.add(clamp(start, 0, this.app.length), this.f(this.row, p.y)); } const at = l[i], d = { kind: 'point', line: l, i, still: false, sideways: true, move: q => {
      moved = true; const lo = i ? l[i - 1][0] : 0, hi = i < l.length - 1 ? l[i + 1][0] : this.app.length, b = clamp(h.kind === 'point' && Math.abs(q.x - p.x) < 5 ? at[0] : v.snap(at[0] + q.beat - p.beat, q.free), lo, hi); d.line = l.map((o, k) => k === i ? [b, this.f(this.row, q.y)] : o); this.at = i; d.text = this.words(i, d.line);
    }, end: () => { if (moved) { this.edit(d.line); this.app.announce?.(this.words(i)); } } }; return d;
  }
  click(h, p, v) { if (h.kind === 'point') this.at = h.i; else { const [l, i] = this.add(clamp(v.snap(p.beat, p.free), 0, this.app.length), this.f(this.row, p.y)); this.edit(l); this.at = i; } this.app.announce?.(this.words(this.at)); v.redraw(); }
  dbl(h) { if (h.kind === 'point') this.remove(h.i); }
  menu(h, p) {
    const { app } = this, l = this.line, i = h.i; app.menu([...(h.kind === 'point' ? [{ title: this.words(i) }, ...[150, 100, 75, 50, 25, 0].map(n => ({ label: n ? `${n} %` : 'Silent', on: Math.abs(l[i][1] * 100 - n) < 0.5, run: () => this.edit(l.map((q, k) => k === i ? [q[0], n / 100] : q)) })), '-', { label: 'Remove this point', run: () => this.remove(i) }] : []), { label: 'Remove the whole curve', off: !l.length, run: () => this.edit([]) }, { label: 'Done', run: () => this.close() }], p.ev.clientX, p.ev.clientY);
  }
  remove(i) { this.edit(this.line.filter((_, k) => k !== i), 'remove a point'); this.at = Math.min(i, this.line.length - 1); this.app.announce?.('Point removed'); this.view.redraw(); }
  key(e) {
    const { app } = this; if (!this.id || app.state.panel !== 'song' || this.view.drag || e.ctrlKey || e.metaKey) return false; const l = this.line, i = this.at, way = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key], v = this.view, show = () => { const q = this.line[this.at]; if (q) { v.reveal(q[0]); app.announce?.(this.words(this.at)); } v.redraw(); return true; };
    if (e.key === 'Escape') { this.close(); return true; } if (/^(n|N|Enter)$/.test(e.key)) { if (e.repeat) return true; const b = Math.min(v.snap(v.here), app.length), [k, j] = this.add(b, L.lineAt(l, b)); this.edit(k, 'volume point'); this.at = j; return show(); }
    if (way && /Left|Right/.test(e.key) && !e.shiftKey) { this.at = clamp(i < 0 ? way > 0 ? 0 : l.length - 1 : i + way, l.length ? 0 : -1, l.length - 1); return show(); } if (!l[i]) return Boolean(way || /^(Delete|Backspace)$/.test(e.key));
    if (way && e.shiftKey && /Left|Right/.test(e.key)) { const g = Math.max(v.grid || 0.25, 0.25), b = clamp(l[i][0] + way * g, i ? l[i - 1][0] : 0, i < l.length - 1 ? l[i + 1][0] : app.length); this.edit(l.map((q, k) => k === i ? [b, q[1]] : q), 'volume curve', `x${i}`); return show(); }
    if (way) { this.edit(l.map((q, k) => k === i ? [q[0], clamp(Math.round((q[1] + way * (e.shiftKey ? 0.2 : 0.05)) * 100) / 100, 0, MOST)] : q), 'volume curve', `y${i}`); return show(); } if (/^(Delete|Backspace)$/.test(e.key)) { this.remove(i); return true; } return false;
  }

  // ---- drawing
  stroke(g, v, r, l, c, w) {
    const len = this.app.length, X = b => v.x(b); g.beginPath(); const y = f => this.Y(r, f); g.moveTo(Math.max(X(0), v.gutter - 2), y(l.length ? L.lineAt(l, Math.max(v.from, 0)) : 1)); for (const [b, f] of l) if (X(b) >= v.gutter) g.lineTo(X(b), y(f)); g.lineTo(Math.min(X(len), v.W + 2), y(L.lineAt(l, Math.min(len, v.to))));
    g.strokeStyle = DARK; g.lineWidth = w + 2.5; g.lineJoin = 'round'; g.stroke(); g.strokeStyle = c; g.lineWidth = w; g.stroke();
  }
  paint(g, v) {
    const p = this.app.project, { gutter: G, top: T, W, H } = v; if (!p) return; const x = this.app.index; g.save(); g.beginPath(); g.rect(G, T, W - G, H - T); g.clip();
    p.tracks.forEach((t, r) => {
      const [y, h] = this.span(r); if (y > H || y + h < T) return; for (const c of x.lanes.get(t.id)) if (c.fade && c.t < v.to && c.t + c.len > v.from) { const [a, b] = L.fadeOf(c), l = v.x(c.t), e = v.x(c.t + c.len), Y = v.y(r) + 1, B = Y + v.rowH - 4; g.fillStyle = '#10181d8c'; for (const [m, n] of [[l, l + a * v.zx], [e - 1, e - 1 - b * v.zx]]) if (Math.abs(m - n) > 1) { g.beginPath(); g.moveTo(m, B); g.lineTo(m, Y); g.lineTo(n, Y); g.fill(); g.beginPath(); g.moveTo(m, B); g.lineTo(n, Y); g.strokeStyle = INK; g.lineWidth = 1.5; g.stroke(); } }
      const l = t.lines?.vol || []; if (t.id !== this.id) { if (l.length) this.stroke(g, v, r, l, INK, 1.5); return; }
      g.fillStyle = '#141b20a8'; g.fillRect(G, v.y(r), W - G, v.rowH - 1); g.fillStyle = '#ffffff30'; g.fillRect(G, Math.round(this.Y(r, 1)), W - G, 1);
    }); g.restore();
    const m = p.mix?.lines?.vol; if (m?.length) { const y = f => v.mini + v.parts - 3 - (v.parts - 6) * f / MOST; g.save(); g.beginPath(); g.rect(G, v.mini, W - G, v.parts); g.clip(); g.beginPath(); g.moveTo(G, y(L.lineAt(m, v.from))); for (const [b, f] of m) if (v.x(b) >= G) g.lineTo(v.x(b), y(f)); g.lineTo(W, y(L.lineAt(m, v.to))); g.strokeStyle = DARK; g.lineWidth = 3.5; g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.stroke(); g.restore(); }
  }
  front(g, v) {
    if (!this.id) return; const d = v.drag?.kind === 'point' ? v.drag : null, l = d ? d.line : this.line, r = this.row, { gutter: G, top: T, W, H } = v; if (r < 0) return; g.save(); g.beginPath(); g.rect(G, T, W - G, H - T); g.clip(); this.stroke(g, v, r, l, '#f59d4c', 2);
    l.forEach(([b, f], i) => { const x = v.x(b), y = this.Y(r, f), on = i === (d ? d.i : this.at); if (x < G - 8 || x > W + 8) return; g.beginPath(); g.arc(x, y, on ? 6 : 4.5, 0, 7); g.fillStyle = on ? '#fff' : '#f59d4c'; g.fill(); g.strokeStyle = DARK; g.lineWidth = 1.5; g.stroke(); });
    if (!l.length) { g.font = `600 13px ${FONT}`; const s = 'The same volume all the way', w = g.measureText(s).width + 14; box(g, G + 8, v.y(r) + v.rowH / 2 - 11, w, 22, 4); g.fillStyle = '#141b20d9'; g.fill(); g.fillStyle = INK; g.textAlign = 'left'; g.fillText(s, G + 15, v.y(r) + v.rowH / 2 + 1); } g.restore();
    if (d?.text && v.last) tag(g, d.text, v.last.x, v.last.y, W, H, G);
  }
}
