import { YOURS, rowsOf, shut, standsFor } from '../sing/one.js';
import { FONT, box, coarse, tag } from '../view.js';
import { barBeat } from '../theory.js';
import { fadeAt, fadeClips, fadeIn, fadeOut } from '../model.js';
import { hush } from '../ui.js';
import * as F from './effects.js';
import { knobOf, placeOf } from './knobs.js';
import * as L from './lines.js';

const { MIX, MOST } = L, INK = '#f3f7f9', DARK = '#10181d', clamp = (x, a, b) => Math.min(Math.max(x, a), b), per = v => `${Math.round(v * 100)} %`;
const WHAT = {
  vol: { name: 'Volume', word: 'volume', top: MOST, say: per, marks: [1.5, 1, 0.75, 0.5, 0.25, 0], flat: 'The same volume all the way' },
  pan: { name: 'Balance', word: 'balance', top: 2, say: v => Math.abs(v - 1) < 0.005 ? 'middle' : `${per(Math.abs(v - 1))} ${v < 1 ? 'left' : 'right'}`, marks: [2, 1.5, 1, 0.5, 0], flat: 'Up is right, down is left' },
  tone: { name: 'Filter', word: 'filter', top: 2, say: v => Math.abs(v - 1) < 0.005 ? 'open' : `${per(Math.abs(v - 1))} ${v < 1 ? 'darker' : 'thinner'}`, marks: [1.75, 1.5, 1, 0.75, 0.5, 0.25], flat: 'Down is darker, up is thinner' },
};

export class Curves {
  constructor(app) {
    this.app = app; this.id = null; this.kind = 'vol'; this.at = -1; const a = app.adds; app.keys.unshift(e => this.key(e));
    a.block.push(() => this.plain.length ? [this.fadeItem('fi'), this.fadeItem('fo')] : []);
    a.track.push(id => [{ label: 'Draw its volume', off: app.readOnly, run: () => this.open(id) }, { label: 'Draw its balance or filter', off: app.readOnly, run: () => this.open(id, 'tone') }]);
    a.section.push(i => { const s = app.project.sections[i], off = app.readOnly, go = (name, fn) => () => { if (app.edit(name, p => L.setLine(p, MIX, fn(L.lineOf(p, MIX), s.t, s.t + s.len)))) app.say(`${name} over ${s.name}`, { label: 'Undo', now: true, run: () => app.undo() }); };
      return [{ label: 'Fade the song in here', off, run: go('Fade in', L.lineIn) }, { label: 'Fade the song out here', off, run: go('Fade out', L.lineOut) }, L.KINDS.some(k => L.lineOf(app.project, MIX, k).length) && { label: 'Take the song’s fades and curves away', off, run: () => app.edit('no fades', p => L.KINDS.reduce((q, k) => L.setLine(q, MIX, [], k), p)) }]; });
    app.on(what => { if (what.has('voices')) this.close(); if (what.has('project') || what.has('week')) this.rowsNow(); if (!this.id) return; if (what.has('week') || app.readOnly || !(this.id === MIX || F.channelOf(app.project, this.id)) || (!WHAT[this.kind] && !knobOf(F.channelOf(app.project, this.id), this.kind))) this.close(); else if (what.has('project')) { this.at = Math.min(this.at, this.line.length - 1); this.tell(); } });
  }
  // recordings have the same entries from src/record
  get plain() { const { app } = this, x = app.index, l = [...app.state.sel].filter(i => x.clips.has(i)); return l.every(i => x.tracks.get(x.pats.get(x.clips.get(i).p).track).kind !== 'audio') ? l : []; }
  fade(side, beats, again) { this.hang(); const ids = this.plain; this.app.edit(side === 'fi' ? 'fade in' : 'fade out', q => fadeClips(q, ids, side, beats), again ? { merge: `${side}${ids}` } : {}); if (side === 'fi' && beats && !again && ids.some(i => this.follows(i))) this.app.say('The end of the block before fades, too: both are one instrument'); }
  follows(id) { const x = this.app.index, c = x.clips.get(id); return x.lanes.get(x.pats.get(c.p).track).some(k => k !== c && !k.mute && Math.abs(k.t + k.len - c.t) < 0.5); }
  step(side, dir) { this.fade(side, b => Math.max(b + dir * (b + (dir < 0 ? -0.01 : 0) < 1 ? 0.25 : 1), 0), true); const c = this.app.index.clips.get(this.plain[0]); this.app.announce?.(`${side === 'fi' ? 'Fade in' : 'Fade out'}: ${this.app.views.song.words(side === 'fi' ? fadeIn(c) : fadeOut(c))}`); }
  fadeItem(side) {
    const { app } = this, p = app.project, cs = this.plain.map(i => app.index.clips.get(i)), most = Math.max(...cs.map(c => c.len)), now = side === 'fi' ? fadeIn(cs[0]) : fadeOut(cs[0]), words = b => b < 0.01 ? 'Off' : app.views.song.words(b);
    const l = [0, 1, p.bar / 2, p.bar, 2 * p.bar, 4 * p.bar, 8 * p.bar].filter((b, i, a) => b < most - 0.01 && a.indexOf(b) === i);
    return { label: side === 'fi' ? 'Fade in' : 'Fade out', key: coarse() ? undefined : side === 'fi' ? '[' : ']', hint: now > 0.01 || coarse() ? words(now) : undefined, off: app.readOnly, sub: () => [...l.map(b => ({ label: words(b), on: Math.abs(b - now) < 0.01, run: () => this.fade(side, b) })), { label: cs.length > 1 ? 'Over each whole block' : 'Over the whole block', on: Math.abs(now - most) < 0.01, run: () => this.fade(side, 1e5) }] };
  }
  get view() { return this.app.views.song; }
  /** groups and the whole mix have a row below the instruments as soon as something is drawn there, or is about to be */
  get extra() { const p = this.app.project, has = id => id === this.id || Object.keys(F.channelOf(p, id)?.lines || {}).length; return p ? [...(p.groups || []).map(g => g.id), MIX].filter(id => has(id) && !(id === YOURS && shut(p, this.app.state.voices))) : []; }
  get rows() { const { project: p, state } = this.app; return [...rowsOf(p, state.voices).map(t => standsFor(p, t.id, state.voices)), ...this.extra]; }
  rowsNow() { const now = this.extra.join(), v = this.view; if (now === this.shown) return; this.shown = now; if (v) { v.rowsFit(); v.head(); v.measure(); v.redraw(); } }
  get line() { return L.lineOf(this.app.project, this.id, this.kind); }
  get what() {
    if (WHAT[this.kind]) return WHAT[this.kind]; const o = F.channelOf(this.app.project, this.id), k = knobOf(o, this.kind); if (!k) return { name: 'Knob', word: 'knob', top: 1, say: per, marks: [], flat: '', free: true, rest: 0 };
    const say = x => k.n.unit ? F.reading(k.n, F.valueAt(k.n, x), this.app.project) : per(x), rest = placeOf(o, this.kind); return { name: k.name, word: k.name.toLowerCase(), top: 1, say, marks: [1, 0.75, 0.5, 0.25, 0], flat: `It stands at ${say(rest)}`, free: true, rest };
  }
  at0(l, b, side) { return l.length ? L.lineAt(l, b, side) : this.what.rest ?? 1; }
  title(id) { return id === MIX ? 'Whole mix' : F.channelOf(this.app.project, id)?.name || ''; }
  hang() { const v = this.view; if (v && !v.layers.includes(this)) v.layers.push(this); }
  open(id, kind = 'vol') {
    const { app } = this; if (app.readOnly) return app.edit(); this.hang(); this.close(); hush(); id = standsFor(app.project, id, app.state.voices); this.id = id; this.kind = kind; this.at = -1; app.set({ panel: 'song' }); this.rowsNow(); this.view.revealRow(this.row); this.view.scroll.focus({ preventScroll: true });
    const bar = this.bar = document.createElement('div'), text = document.createElement('span'), button = (name, run) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = name; b.onclick = run; return b; }; bar.className = 'curvebar'; text.textContent = `${this.title(id)}: ${coarse() ? 'tap' : 'click'} its row for a point, drag points`; const kinds = document.createElement('div'); kinds.className = 'seg'; for (const [k, w] of [...Object.entries(WHAT), ...WHAT[kind] ? [] : [[kind, this.what]]]) { const b = button(w.name, () => { this.kind = k; this.at = -1; this.tell(); this.view.redraw(); this.app.announce?.(`${w.name}. ${w.flat}`); }); b.dataset.k = k; kinds.append(b); }
    bar.append(text, kinds, button('Remove curve', () => { if (this.line.length) this.edit([], `remove the ${this.what.word} curve`); }), button('Done', () => this.close())); document.querySelector('#song .tools').prepend(bar); this.tell(); app.announce?.(`${text.textContent}. Keys: N adds a point, left and right choose one, up and down change it, Delete removes it, Escape ends.`); this.view.redraw();
  }
  tell() { for (const b of this.bar?.querySelectorAll('.seg button') || []) { b.setAttribute('aria-pressed', String(b.dataset.k === this.kind)); b.classList.toggle('used', L.lineOf(this.app.project, this.id, b.dataset.k).length > 0); } }
  close() { if (!this.id) return; const inside = this.bar?.contains(document.activeElement); this.id = null; this.bar?.remove(); this.bar = null; if (inside) this.view.scroll.focus({ preventScroll: true }); this.rowsNow(); this.view?.redraw(); }
  edit(l, label = `${this.what.word} curve`, merge) { const { id, kind } = this; return this.app.edit(label, p => L.setLine(p, id, l, kind), merge ? { merge: `curve ${id} ${kind} ${merge}` } : {}); }
  get row() { return this.rows.indexOf(this.id); }
  span(r) { const v = this.view, y = v.y(r) + 3, h = v.rowH - 7; return [y, h]; }
  Y(r, f, top = this.what.top) { const [y, h] = this.span(r); return y + h * (1 - Math.min(f, top) / top); }
  f(r, y) { const [t, h] = this.span(r), { top } = this.what, v = clamp((1 - (y - t) / h) * top, 0, top); return !this.what.free && Math.abs(v - 1) < 0.045 ? 1 : v < 0.03 * top ? 0 : Math.round(v * 200) / 200; }
  add(b, f) { const own = this.line, l = L.trim([...own.filter(q => Math.abs(q[0] - b) > 1e-3), [b, f]]); let i = -1; l.forEach((q, k) => { if (Math.abs(q[0] - b) < 1e-3) i = k; }); return [l, i]; }
  words(i, l = this.line) { return l[i] ? `bar ${barBeat(l[i][0], this.app.project)}, ${this.what.say(l[i][1])}` : ''; }

  hit(p, v) {
    if (p.x < v.gutter || p.y < v.top) return null; const r = Math.floor(p.row), id = this.extra[r - (this.rows.length - this.extra.length)]; if (id && id !== this.id) return { kind: 'whole', id }; if (!this.id || r !== this.row) return null; const z = p.touch ? 22 : 9, near = this.line.map((q, i) => [Math.hypot(v.x(q[0]) - p.x, (this.Y(this.row, q[1]) - p.y) * (p.touch ? 0.6 : 1)), i]).filter(q => q[0] < z).sort((a, b) => a[0] - b[0])[0];
    return near ? { kind: 'point', i: near[1] } : { kind: 'curve' };
  }
  cursor(h) { return h.kind === 'whole' ? 'pointer' : h.kind === 'point' ? 'move' : 'copy'; }
  grabs(h) { return h.kind !== 'whole'; }
  /** the row of a group or the whole mix opens the curve that is there */
  enter(id) { this.open(id, Object.keys(F.channelOf(this.app.project, id)?.lines || {})[0]); }
  press(h, p, v) {
    if (h.kind === 'whole') return null; const own = this.line; let l = own, i = h.i, moved = false; const start = v.snap(p.beat, p.free); if (h.kind !== 'point') { [l, i] = this.add(clamp(start, 0, this.app.length), this.f(this.row, p.y)); } const at = l[i], d = { kind: 'point', line: l, i, sideways: true, move: q => {
      moved = true; const lo = i ? l[i - 1][0] : 0, hi = i < l.length - 1 ? l[i + 1][0] : this.app.length, b = clamp(h.kind === 'point' && Math.abs(q.x - p.x) < 5 ? at[0] : v.snap(at[0] + q.beat - p.beat, q.free), lo, hi); d.line = l.map((o, k) => k === i ? [b, this.f(this.row, q.y)] : o); this.at = i; d.text = this.words(i, d.line);
    }, end: () => { if (moved) { this.edit(d.line); this.app.announce?.(this.words(i)); } } }; return d;
  }
  click(h, p, v) { if (h.kind === 'whole') return this.enter(h.id); if (h.kind === 'point') this.at = h.i; else { const [l, i] = this.add(clamp(v.snap(p.beat, p.free), 0, this.app.length), this.f(this.row, p.y)); this.edit(l); this.at = i; this.fresh = performance.now(); } this.app.announce?.(this.words(this.at)); v.redraw(); }
  dbl(h) { if (h.kind === 'point' && performance.now() - (this.fresh || 0) > 700) this.remove(h.i); }
  menu(h, p) {
    if (h.kind === 'whole') return this.enter(h.id); const { app } = this, l = this.line, i = h.i; app.menu([...(h.kind === 'point' ? [{ title: this.words(i) }, ...this.what.marks.map(n => ({ label: n || this.kind !== 'vol' ? this.what.say(n) : 'Silent', on: Math.abs(l[i][1] - n) < 0.005, run: () => this.edit(l.map((q, k) => k === i ? [q[0], n] : q)) })), '-', { label: 'Remove this point', run: () => this.remove(i) }] : []), { label: 'Remove the whole curve', off: !l.length, run: () => this.edit([]) }, { label: 'Done', run: () => this.close() }], p.ev.clientX, p.ev.clientY);
  }
  remove(i) { this.edit(this.line.filter((_, k) => k !== i), 'remove a point'); this.at = Math.min(i, this.line.length - 1); this.app.announce?.('Point removed'); this.view.redraw(); }
  key(e) {
    const side = { '[': ['fi', 1], '{': ['fi', -1], ']': ['fo', 1], '}': ['fo', -1] }[e.key]; if (side && this.app.state.panel === 'song' && this.plain.length && !e.ctrlKey && !e.metaKey) { this.step(...side); return true; }
    const { app } = this; if (!this.id || app.state.panel !== 'song' || this.view.drag || e.ctrlKey || e.metaKey) return false; const l = this.line, i = this.at, way = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key], v = this.view, show = () => { const q = this.line[this.at]; if (q) { v.reveal(q[0]); app.announce?.(this.words(this.at)); } v.redraw(); return true; };
    if (e.key === 'Escape') { this.close(); return true; } if (/^(n|N|Enter)$/.test(e.key)) { if (e.repeat) return true; const b = Math.min(v.snap(v.here), app.length), [k, j] = this.add(b, this.at0(l, b)); this.edit(k, `${this.what.word} point`); this.at = j; return show(); }
    if (way && /Left|Right/.test(e.key) && !e.shiftKey) { this.at = clamp(i < 0 ? way > 0 ? 0 : l.length - 1 : i + way, l.length ? 0 : -1, l.length - 1); return show(); } if (!l[i]) return Boolean(way || /^(Delete|Backspace)$/.test(e.key));
    if (way && e.shiftKey && /Left|Right/.test(e.key)) { const g = Math.max(v.grid || 0.25, 0.25), b = clamp(l[i][0] + way * g, i ? l[i - 1][0] : 0, i < l.length - 1 ? l[i + 1][0] : app.length); this.edit(l.map((q, k) => k === i ? [b, q[1]] : q), undefined, `x${i}`); return show(); }
    if (way) { this.edit(l.map((q, k) => k === i ? [q[0], clamp(Math.round((q[1] + way * (e.shiftKey ? 0.2 : 0.05)) * 100) / 100, 0, this.what.top)] : q), undefined, `y${i}`); return show(); } if (/^(Delete|Backspace)$/.test(e.key)) { this.remove(i); return true; } return false;
  }

  stroke(g, v, r, l, c, w, top, rest = 1) {
    const len = this.app.length, X = b => v.x(b); g.beginPath(); const y = f => this.Y(r, f, top); g.moveTo(Math.max(X(0), v.gutter - 2), y(l.length ? L.lineAt(l, Math.max(v.from, 0)) : rest)); for (const [b, f] of l) if (X(b) >= v.gutter) g.lineTo(X(b), y(f)); g.lineTo(Math.min(X(len), v.W + 2), y(l.length ? L.lineAt(l, Math.min(len, v.to)) : rest));
    g.strokeStyle = DARK; g.lineWidth = w + 2.5; g.lineJoin = 'round'; g.stroke(); g.strokeStyle = c; g.lineWidth = w; g.stroke();
  }
  paint(g, v) {
    const p = this.app.project, { gutter: G, top: T, W, H } = v; if (!p) return; const x = this.app.index; g.save(); g.beginPath(); g.rect(G, T, W - G, H - T); g.clip();
    this.rows.map(id => F.channelOf(p, id)).forEach((t, r) => {
      const [y, h] = this.span(r), extra = r >= this.rows.length - this.extra.length; if (y > H || y + h < T) return; if (extra) { g.fillStyle = '#2a343b'; g.fillRect(G, v.y(r), W - G, v.rowH - 1); } else if (t.kind !== 'audio') for (const c of x.lanes.get(t.id) || []) if ((c.fi || c.fo) && c.t < v.to && c.t + c.len > v.from) this.shade(g, v, r, c);
      const l = t.lines?.vol || []; if ((t.id || MIX) !== this.id) { for (const [k, dash] of [['pan', [2, 5]], ['tone', [7, 4]]]) if (t.lines?.[k]?.length) { g.setLineDash(dash); this.stroke(g, v, r, t.lines[k], '#d7e2e8', 1.2, 2); g.setLineDash([]); } if (l.length) this.stroke(g, v, r, l, INK, 1.5, MOST); for (const [k, x] of Object.entries(t.lines || {})) if (!WHAT[k] && x.length) { if (!extra) g.setLineDash([1, 4]); this.stroke(g, v, r, x, '#f3b26e', 1.4, 1); g.setLineDash([]); } if (!extra && Object.values(t.lines || {}).some(k => k?.length)) v.names(g, r); return; }
      g.fillStyle = '#141b20a8'; g.fillRect(G, v.y(r), W - G, v.rowH - 1); g.fillStyle = '#ffffff30'; g.fillRect(G, Math.round(this.Y(r, 1)), W - G, 1);
    }); g.restore();
    const m = p.mix?.lines?.vol; if (m?.length) {
      g.save(); g.beginPath(); g.rect(G, v.mini, W - G, v.parts); g.clip(); const points = [[v.from, L.lineAt(m, v.from)], ...m.filter(q => q[0] > v.from && q[0] < v.to), [v.to, L.lineAt(m, v.to)]], dark = g.createLinearGradient(v.x(v.from), 0, v.x(v.to), 0);
      for (const [b, f] of points) dark.addColorStop(clamp((b - v.from) / (v.to - v.from), 0, 1), `rgba(16, 24, 29, ${(0.72 * (1 - Math.min(f, 1))).toFixed(3)})`); g.fillStyle = dark; g.fillRect(G, v.mini, W - G, v.parts); g.restore();
    }
  }
  shade(g, v, r, c) {
    const Y = v.y(r) + 1, h = v.rowH - 4, X = b => v.x(c.t + b), y = f => Y + h * (1 - f); for (const [a, b] of [[0, fadeIn(c)], [c.len - fadeOut(c), c.len]]) { if (b - a < 0.01) continue; const u = fadeAt(c, a), w = fadeAt(c, b); g.beginPath(); g.moveTo(X(a), y(u)); g.lineTo(X(b), y(w)); g.lineTo(X(b), Y); g.lineTo(X(a), Y); g.closePath(); g.fillStyle = '#10181d8c'; g.fill(); g.beginPath(); g.moveTo(X(a), y(u)); g.lineTo(X(b), y(w)); g.strokeStyle = INK; g.lineWidth = 1.5; g.stroke(); }
  }
  front(g, v) {
    if (!this.id) return; const { rest } = this.what, d = v.drag?.kind === 'point' ? v.drag : null, l = d ? d.line : this.line, r = this.row, { gutter: G, top: T, W, H } = v; g.save(); g.beginPath(); g.rect(G, T, W - G, H - T); g.clip(); this.stroke(g, v, r, l, '#f59d4c', 2, undefined, rest);
    l.forEach(([b, f], i) => { const x = v.x(b), y = this.Y(r, f), on = i === (d ? d.i : this.at); if (x < G - 8 || x > W + 8) return; g.beginPath(); g.arc(x, y, on ? 6 : 4.5, 0, 7); g.fillStyle = on ? '#fff' : '#f59d4c'; g.fill(); g.strokeStyle = DARK; g.lineWidth = 1.5; g.stroke(); });
    if (!l.length) { g.font = `600 13px ${FONT}`; const s = this.what.flat, w = g.measureText(s).width + 14; const mid = v.y(r) + v.rowH / 2; box(g, G + 8, mid - 11, w, 22, 4); g.fillStyle = '#141b20d9'; g.fill(); g.fillStyle = INK; g.textAlign = 'left'; g.fillText(s, G + 15, mid + 1); } g.restore();
    if (d?.text && v.last) tag(g, d.text, v.last.x, v.last.y, W, H, G);
  }
}
