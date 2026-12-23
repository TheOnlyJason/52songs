import { FONT, box, coarse, tag } from '../view.js';
import { Roll } from '../roll.js';
import { inKey, noteName, snapTo } from '../theory.js';
import * as V from './voice.js';
import * as P from './plan.js';

const HIGH = 108, INK = '#141b20', cents = d => { const c = Math.round(d * 100); return c ? `${c > 0 ? '+' : '−'}${Math.abs(c)}` : ''; };
export class Sheet extends Roll {
  constructor(host, app, voice, show) {
    super(host, app); Object.assign(this, { voice, showPanel: show }); this.scroll.setAttribute('aria-label', 'The sung notes of a recording. Comma and full stop go to the previous and next note, up and down change the pitch, left and right the time, Alt with left and right the length, X cuts at the playhead, J joins with the next note, Delete takes a note back to how it was sung, the menu key opens the menu.');
    voice.on(() => this.arrive()); this.arrive();
  }
  /** another recording: all of it in view. Another block of the same one: what that block plays */
  arrive() {
    const { voice: v } = this, id = v.state === 'ready' ? v.root : null, c = v.now?.c; this.seen = null; if (!id) { this.homed = null; return this.measure(); } if (id !== this.homed) { this.homed = id; this.block = c?.id; return this.home(); }
    this.measure(); if (c && c.id !== this.block) { this.block = c.id; const a = c.off || 0; if (this.x(a) < this.gutter || this.x(a + c.len) > this.W) this.reveal(a, a + c.len); this.redraw(); }
  }
  get open() {
    const n = this.voice?.now; if (!n) return null; const v = this.voice, key = `${v.version} ${n.src} ${n.base} ${n.spb} ${n.q.id} ${n.c?.id} ${n.c?.off} ${n.c?.len}`; if (this.seen?.key === key && this.seen.p === n.p) return this.seen;
    const len = n.long * v.k / n.spb; return this.seen = { key, p: n.p, q: { id: n.q.id, len, notes: v.notes.map((o, i) => ({ t: P.at(o) / n.spb, l: P.len(o) / n.spb, n: P.pitch(o), i })) }, t: n.t, c: n.c, drums: false, shift: 0, base: n.base, spb: n.spb };
  }
  resized() { super.resized(); this.folded = true; this.bottom = 0; this.shape(); this.room = this.H - this.top; }
  shape() { super.shape(); this.rowH = Math.min(Math.max(this.rowH, coarse() ? 22 : 16), 26); }
  zoomTo(a, b) { super.zoomTo(a, Math.min(b, a + Math.max(6 / (this.open?.spb || 0.5), 4))); }
  levels() {}
  keys(g, ...more) { this.bottom = -40; super.keys(g, ...more); this.bottom = 0; }   // the word under the keys of the piano roll belongs to its level strip
  get list() { return this.drag?.notes || this.voice.notes; }
  curve(l) { if (this.drawn?.l !== l) this.drawn = { l, d: V.shifts(this.voice.tr, l) }; return this.drawn.d; }

  paint(g) {
    const { app, W, H, gutter: G, top: T, voice: v } = this, o = this.open, p = app.project; g.textBaseline = 'middle'; g.fillStyle = '#273138'; g.fillRect(0, 0, W, H); const say = (s, more) => { g.fillStyle = '#c4d0d7'; g.font = `500 16px ${FONT}`; g.textAlign = 'center'; const words = s.split(' '), lines = ['']; for (const w of words) if (g.measureText(`${lines.at(-1)} ${w}`).width > W - 40) lines.push(w); else lines[lines.length - 1] = `${lines.at(-1)} ${w}`.trim(); lines.forEach((l, i) => g.fillText(l, W / 2, H / 2 - 12 + (i - (lines.length - 1) / 2) * 22)); if (more !== undefined) { g.fillStyle = '#1b2227'; g.fillRect(W / 2 - 100, H / 2 + 24, 200, 6); g.fillStyle = '#f59d4c'; g.fillRect(W / 2 - 100, H / 2 + 24, 200 * more, 6); } g.textAlign = 'left'; };
    if (!p) return; if (!o) return say('Select a recording above to see what is sung in it'); if (v.state === 'busy') return say('Finding the notes', v.progress); if (v.state !== 'ready') return say({ empty: 'No sung notes were found here. This works with one voice or one instrument that plays one note at a time.', missing: 'This recording is not on this device', broken: 'This recording could not be read' }[v.state] || '');
    const { q, c, base, spb } = o, key = app.key, X = b => Math.round(this.x(b)), l = Math.max(X(0), G), r = Math.min(X(q.len), W), r0 = Math.max(Math.floor(this.rowAt(T)), 0), r1 = Math.min(Math.ceil(this.rowAt(H)), this.rows), { zx, rowH } = this;
    g.save(); g.beginPath(); g.rect(G, T, W - G, H - T); g.clip(); for (let i = r0; i < r1; i++) { const y = Math.round(this.y(i)), h = Math.round(this.y(i + 1)) - y, n = HIGH - i; g.fillStyle = (n - key.tonic) % 12 === 0 ? '#3d4b55' : inKey(n, key) ? '#36424a' : '#2a343a'; g.fillRect(l, y, r - l, h); g.fillStyle = n % 12 === 0 ? '#1f272d' : '#29333a'; g.fillRect(l, y + h - 1, r - l, 1); }
    const line = (b, col, w = 1) => { const x = X(b - base); if (x >= l && x <= r) { g.fillStyle = col; g.fillRect(x, T, w, H - T); } }, a = base + Math.max(this.from, 0), z = base + Math.min(this.to, q.len), step = this.grid || 1; if (step * zx >= 7 && step < 1) for (let k = Math.ceil(a / step - 1e-6); k * step <= z; k++) line(k * step, '#2e383f'); if (zx >= 5) for (let b = Math.ceil(a - 1e-6); b <= z; b++) line(b, '#242d33'); for (let n = Math.ceil(a / p.bar - 1e-6); n * p.bar <= z; n++) line(n * p.bar, '#161c20', 2);
    if (c) { const s = c.off || 0, e = s + c.len; g.fillStyle = '#1b2227a8'; if (s > 1e-3) g.fillRect(l, T, Math.max(X(s) - l, 0), H - T); if (e < q.len - 1e-3) g.fillRect(Math.max(X(e), l), T, r - Math.max(X(e), l), H - T); } if (app.state.ghosts && c) this.others(g, o, l, r);
    if (!this.drag?.notes) this.blobs(g, this.list, spb); g.restore(); this.keys(g, o, r0, r1); this.ruler(g, o, X, l, r);
  }
  blobs(g, list, spb) {
    const { tr } = this.voice, { hop, f, loud } = tr, d = this.curve(list), { gutter: G, W, rowH, voice: v } = this, top = Math.max(-60, loud.reduce((m, x) => Math.max(m, x), -90)), Y = n => this.y(HIGH - n) + rowH / 2, color = this.open.t.color; g.lineJoin = 'round';
    list.forEach((n, i) => {
      const x0 = this.x(P.at(n) / spb), x1 = this.x(P.end(n) / spb); if (x1 < G || x0 > W) return; const a = Math.round(n.a / hop), b = Math.min(Math.round(n.b / hop), f.length), y = Y(P.pitch(n)), sel = v.sel.has(i), X = j => x0 + (x1 - x0) * (j - a) / Math.max(b - a, 1), skip = Math.max(Math.floor((b - a) / Math.max((x1 - x0) * 1.5, 1)), 1), half = j => { let m = 0, k = 0; for (let q = Math.max(j - 4, a); q <= Math.min(j + 4, b - 1); q++, k++) m += loud[q]; return 2 + Math.min(Math.max(1 + (m / k - top) / 30, 0), 1) * rowH * 0.42; };
      g.beginPath(); for (let j = a; j <= b; j += skip) g.lineTo(X(j), y - half(Math.min(j, b - 1))); g.lineTo(x1, y - 2); g.lineTo(x1, y + 2); for (let j = b; j >= a; j -= skip) g.lineTo(X(j), y + half(Math.min(j, b - 1))); g.closePath(); g.fillStyle = sel ? '#ffe2b8' : color; g.globalAlpha = sel ? 1 : 0.8; g.fill(); g.globalAlpha = 1; g.lineWidth = sel ? 2 : 1; g.strokeStyle = sel ? '#ffffff' : INK; g.stroke();
      const way = (add, col, w) => { g.beginPath(); let on = false; for (let j = a; j < b; j += Math.max(Math.floor(skip / 2), 1)) { if (!f[j]) { on = false; continue; } const x = X(j + 0.5), u = Y(f[j] + (add ? d[j] : 0)); on ? g.lineTo(x, u) : g.moveTo(x, u); on = true; } g.strokeStyle = col; g.lineWidth = w; g.stroke(); }; if (Math.abs(P.pitch(n) - n.n) > 0.03 || n.flat) way(false, '#ffffff4d', 1); way(true, INK, 3.4); way(true, '#ffffff', 1.6);
      if (x1 - x0 > 30) { const off = cents(P.pitch(n) - Math.round(P.pitch(n))), s = `${noteName(Math.round(P.pitch(n)), this.app.key)}${off ? ` ${off}` : ''}`; g.font = `600 13px ${FONT}`; const t = this.clipText(g, s, x1 - x0 + 14); if (t) { const yy = y + rowH * 0.42 + 11; g.strokeStyle = '#1b2227'; g.lineWidth = 3; g.strokeText(t, Math.max(x0, G) + 1, yy); g.fillStyle = sel ? '#ffffff' : '#d5dee3'; g.fillText(t, Math.max(x0, G) + 1, yy); } }
    });
  }
  front(g) {
    const { app, W, H, gutter: G, top: T, drag: d } = this, o = this.open; if (!o || this.voice.state !== 'ready') return; const pos = app.within ?? -1; g.save(); g.beginPath(); g.rect(G, T, W - G, H - T); g.clip(); if (d?.notes) this.blobs(g, d.notes, o.spb);
    if (d?.kind === 'box') { const l = this.x(Math.min(d.a, d.b)), r = this.x(Math.max(d.a, d.b)), t = this.y(Math.min(d.r, d.s)), b = this.y(Math.max(d.r, d.s)); g.fillStyle = '#ffffff1f'; g.fillRect(l, t, r - l, b - t); g.strokeStyle = '#fff'; g.lineWidth = 1; g.strokeRect(l + 0.5, t + 0.5, r - l, b - t); } g.restore();
    if (pos >= 0 && pos <= o.q.len) { if (app.player.playing && app.state.follow) this.follow(pos); const x = Math.round(this.x(pos)); if (x >= G) { g.fillStyle = '#f59d4c'; g.fillRect(x - 1, T - 4, 2, H); g.beginPath(); g.moveTo(x - 6, 4); g.lineTo(x + 6, 4); g.lineTo(x, T - 3); g.fill(); } } if (d?.text && this.last) tag(g, d.text, this.last.x, this.last.y, W, H, G);
  }

  hit(p) {
    const o = this.open; if (!o || this.voice.state !== 'ready') return null; if (p.y < this.top) return p.x >= this.gutter ? { kind: 'ruler' } : null; if (p.x < this.gutter) return { kind: 'key', row: Math.floor(p.row) }; const more = p.touch ? 10 : 3; let best = null, least = Infinity;
    this.voice.notes.forEach((n, i) => { const l = this.x(P.at(n) / o.spb), r = this.x(P.end(n) / o.spb), dy = Math.abs(this.y(HIGH - P.pitch(n)) + this.rowH / 2 - p.y); if (p.x < l - more || p.x > r + more || dy > this.rowH * 0.6 + more) return; const d = dy + (p.x < l || p.x > r ? 20 : 0) - (this.voice.sel.has(i) ? 4 : 0); if (d < least) { least = d; const w = Math.min(p.touch ? 14 : 6, (r - l) / 4); best = { kind: 'note', i, edge: p.x < l + w ? 'l' : p.x > r - w ? 'r' : null }; } });
    return best || { kind: 'empty' };
  }
  grabs(h) { return h?.kind === 'note'; }
  cursor(h) { return !h ? 'default' : h.kind === 'note' ? h.edge ? 'ew-resize' : 'grab' : h.kind === 'ruler' ? 'pointer' : 'default'; }
  down() {}
  choose(which) { this.voice.sel = which; this.voice.tell(); }
  pick(h, p) { const { sel } = this.voice; if (p.shift || p.ctrl || this.app.state.many) { const s = new Set(sel); s.has(h.i) ? s.delete(h.i) : s.add(h.i); this.choose(s); } else if (!sel.has(h.i)) this.choose(new Set([h.i])); }
  click(h, p) {
    if (!h) return; const { app } = this, o = this.open; if (h.kind === 'note') { if (p.shift || p.ctrl || app.state.many) this.pick(h, p); else this.choose(new Set([h.i])); } else if (h.kind === 'empty') this.choose(new Set());
    else if (h.kind === 'ruler') { const b = Math.max(p.beat, 0); if (app.state.mode === 'loop') app.player.seek(Math.min(b, o.q.len)); else app.do.song.to(o.base + b); }
  }
  dbl(h, p) { if (h?.kind === 'note') this.cut(h.i, p.beat * this.open.spb); else if (h?.kind === 'ruler') this.app.player.play(this.app.player.rest).catch(() => {}); }
  cut(i, t) { const n = this.voice.notes.length; if (!this.voice.edit('cut a sung note', l => P.cut(l, i, t, this.voice.tr))) return !this.app.readOnly && this.app.say('Too short to cut here'); if (this.voice.notes.length > n) this.choose(new Set([i + 1])); }
  join(i) { if (!P.joins(this.voice.notes, i)) return this.app.say('Only notes that follow each other can become one'); if (this.voice.edit('join sung notes', l => P.join(l, i, this.voice.tr))) this.choose(new Set([i])); }
  menu(h, p) {
    const { app, voice: v } = this; if (h?.kind !== 'note') return app.menu([{ label: 'Select all', run: () => this.all() }, { label: 'Tune this recording', run: () => this.showPanel() }], p.ev.clientX, p.ev.clientY); if (!v.sel.has(h.i)) this.choose(new Set([h.i])); const off = app.readOnly, t = p.beat * this.open.spb;
    app.menu([{ label: 'To the nearest note of the key', off, run: () => this.fix(0.5) }, { label: 'Cut here', off, run: () => this.cut(h.i, t) }, { label: 'Join with the next', off: off || !P.joins(v.notes, h.i), run: () => this.join(h.i) }, '-', { label: 'As it was sung', off, run: () => this.asSung() }, { label: 'Tune this recording', run: () => this.showPanel() }], p.ev.clientX, p.ev.clientY);
  }
  menuKey() { const i = [...this.voice.sel][0], n = this.voice.notes[i]; if (!n) return this.menu(null, { ev: this.spot(this.W / 2, this.H / 2) }); const o = this.open, b = (P.at(n) + P.len(n) / 2) / o.spb; this.menu({ kind: 'note', i }, { beat: b, ev: this.spot(this.x(b), this.y(HIGH - P.pitch(n))) }); }
  fix(x, only = this.voice.sel) { return this.voice.edit('tune to the key', l => P.fix(l, this.app.key.pcs, x, only, this.voice.up), only?.size ? {} : { x }); }
  asSung() { const { sel } = this.voice; if (!sel.size) return; this.voice.edit('as it was sung', l => P.back(l, sel, this.voice.k, this.voice.up)); }
  all() { this.choose(new Set(this.voice.notes.keys())); }

  press(h, p) {
    const { app, voice: v } = this, o = this.open; if (!h || h.kind === 'ruler' || h.kind === 'key') return null; if (h.kind === 'empty') { const view = this, was = v.sel, d = { kind: 'box', a: p.beat, b: p.beat, r: p.row, s: p.row, move(q) { d.b = q.beat; d.s = q.row; const [t0, t1] = [Math.min(d.a, d.b) * o.spb, Math.max(d.a, d.b) * o.spb], [hi, lo] = [HIGH - Math.min(d.r, d.s) + 0.5, HIGH - Math.max(d.r, d.s) + 0.5], s = new Set(p.shift ? was : []); v.notes.forEach((n, i) => { if (P.at(n) < t1 && P.end(n) > t0 && P.pitch(n) > lo - 0.5 && P.pitch(n) < hi + 0.5) s.add(i); }); v.sel = s; view.redraw(); }, end() { v.tell(); }, cancel() { v.sel = was; v.tell(); } }; return d; }
    if (app.readOnly) { app.edit(); return null; } if (!v.sel.has(h.i)) this.choose(new Set([h.i])); const view = this, from = v.notes, which = new Set(v.sel), one = from[h.i], dur = v.now.long * v.k, songT = t => o.base + t / o.spb; let way = h.edge ? 'time' : null;
    const d = { kind: 'sung', notes: null, move(q) {
      const dx = q.x - p.x, dy = q.y - p.y; way ||= Math.abs(dx) > Math.abs(dy) ? 'time' : 'pitch'; const grid = q.free ? 0 : view.grid, near = t => grid ? (snapTo(songT(t), grid) - o.base) * o.spb : t, soft = t => { const s = near(t); return Math.abs(s - t) / o.spb * view.zx < 8 ? s : t; };
      if (h.edge) { const t = soft((h.edge === 'l' ? P.at(one) : P.end(one)) + dx / view.zx * o.spb); d.notes = P.edge(from, h.i, h.edge, t, dur); d.text = `${(P.len(d.notes[h.i]) / o.spb).toFixed(2)} beats long`; }
      else if (way === 'time') { const t = soft(P.at(one) + dx / view.zx * o.spb); d.notes = P.move(from, which, t - P.at(one), dur); const m = P.at(d.notes[h.i]) - P.at(one); d.text = `${Math.round(m * 1000)} ms ${m < 0 ? 'earlier' : 'later'}`.replace('-', ''); }
      else { const up = -dy / view.rowH, goal = P.pitch(one) + up, to = q.free ? goal : Math.round(goal), by = to - P.pitch(one); d.notes = P.lift(from, which, Math.abs(by) < 1e-6 ? 0 : by, false); d.text = `${noteName(Math.round(to), app.key)} ${cents(to - Math.round(to))}`.trim(); view.lit = Math.round(HIGH - to); }
      view.redraw();
    }, end() { view.lit = null; if (d.notes) v.edit(h.edge ? 'length of a sung note' : way === 'time' ? 'move a sung note' : 'pitch of a sung note', () => d.notes); view.redraw(); }, cancel() { view.lit = null; view.redraw(); } }; return d;
  }
  key(e) {
    const { voice: v, app } = this, o = this.open; if (!o || v.state !== 'ready') return false; const mod = e.ctrlKey || e.metaKey, k = e.key, low = k.toLowerCase(), { sel, notes } = v, arrow = { ArrowUp: 1, ArrowDown: -1, ArrowRight: 1, ArrowLeft: -1 }[k];
    if (mod) { if (low === 'a') { this.all(); return true; } return /^[xcvd]$/.test(low); } if (k === ',' || k === '.') { const l = [...sel].sort((a, b) => a - b), i = Math.min(Math.max(l.length ? (k === '.' ? l.at(-1) + 1 : l[0] - 1) : 0, 0), notes.length - 1), n = notes[i]; this.choose(new Set([i])); this.reveal(P.at(n) / o.spb, P.end(n) / o.spb); this.revealRow(HIGH - Math.round(P.pitch(n))); app.announce(this.words(n)); return true; }
    const told = () => { const n = v.notes[[...sel][0]]; if (n) app.announce(this.words(n)); }; if (arrow && sel.size) { const dur = v.now.long * v.k; if (/Up|Down/.test(k)) v.edit('pitch of a sung note', l => P.lift(l, sel, arrow * (e.shiftKey ? 12 : 1), true), { merge: 'pitch' }); else if (e.altKey) v.edit('length of a sung note', l => [...sel].reduce((q, i) => P.edge(q, i, 'r', P.end(q[i]) + arrow * 0.02, dur), l), { merge: 'length' }); else v.edit('move a sung note', l => P.move(l, sel, arrow * (e.shiftKey ? this.grid * o.spb || 0.1 : 0.01), dur), { merge: 'time' }); told(); return true; } if (arrow) return true;
    if ((k === 'Delete' || k === 'Backspace')) { this.asSung(); return true; } if (low === 'x') { const t = (app.within ?? -1) * o.spb, i = notes.findIndex(n => t > P.at(n) && t < P.end(n)); i >= 0 ? this.cut(i, t) : app.say('Put the playhead inside a sung note first'); return true; } if (low === 'j') { if (sel.size) this.join(Math.min(...sel)); return true; }
    if (k === 'Escape' && sel.size) { this.choose(new Set()); return true; } return /^[nmsq]$/.test(low);
  }
  words(n) { return `${noteName(Math.round(P.pitch(n)), this.app.key)}${Math.abs(P.pitch(n) - Math.round(P.pitch(n))) > 0.03 ? `, ${Math.round((P.pitch(n) - Math.round(P.pitch(n))) * 100)} hundredths beside it` : ''}, ${(P.len(n) / this.open.spb).toFixed(2)} beats`; }
}
