// The curve of a time effect, drawn: which moment of the sound is heard at each moment (p), or how loud it is (v). See ../times.js. A canvas for mouse, finger and keyboard.
//   draw across it         the curve goes where the pointer went
//   a round point          pull it; twice: gone. Twice on the curve: a new point
//   keys                   left and right: from point to point, up and down: move it, with Shift left and right too, Enter: a new point after it, Delete: gone
import * as T from '../times.js';
import { FONT, coarse } from '../view.js';

const r4 = x => Math.round(x * 1e4) / 1e4 || 0;
/** as few points as the drawn way needs (within `eps`, in heights of the picture) */
export function thin(l, eps, h) {
  if (l.length < 3) return l; const a = l[0], b = l.at(-1); let k = 0, far = eps; for (let i = 1; i < l.length - 1; i++) { const w = b[0] - a[0] || 1, d = Math.abs(l[i][1] - (a[1] + (b[1] - a[1]) * (l[i][0] - a[0]) / w)) / h; if (d > far) { far = d; k = i; } }
  return k ? [...thin(l.slice(0, k + 1), eps, h).slice(0, -1), ...thin(l.slice(k), eps, h)] : [a, b];
}
export class Curve {
  /** done(points, 'p' | 'v', cy): a change was made by hand; also called while pulling with (…, true) as the fourth: only to look at */
  constructor(done) {
    Object.assign(this, { done, what: 'p', e: null, k: -1, live: null }); const c = this.el = document.createElement('canvas'); c.className = 'tn-curve'; c.tabIndex = 0; c.setAttribute('role', 'application'); this.g = c.getContext('2d');
    c.onpointerdown = e => this.down(e); c.onpointermove = e => this.move(e); c.onpointerup = () => this.up(); c.onpointercancel = () => { this.hold = this.live = null; this.paint(); }; c.onkeydown = e => this.key(e); c.onfocus = c.onblur = () => this.paint(); new ResizeObserver(() => this.paint()).observe(c);
  }
  set(e, what, off, bar) { if (e !== this.e || what !== this.what) { this.live = this.hold = null; if (what !== this.what) this.k = -1; } Object.assign(this, { e, what, off, bar }); const l = this.list; if (this.k >= l.length) this.k = l.length - 1; this.said(); this.paint(); }
  get cy() { return T.curves(this.e).cy; }
  /** the points; a part without any is a straight way through */
  get list() { return this.live || T.curves(this.e)[this.what] || (this.what === 'p' ? [[0, 0], [this.cy, this.cy]] : [[0, 1], [this.cy, 1]]); }
  get span() { if (this.what === 'v') return [0, 1]; const { cy } = this, low = Math.min(-cy / 2, ...(this.hold?.low ?? [Math.min(...this.list.map(q => q[1]))])); return [low, cy]; }
  X(x) { return 10 + x / this.cy * (this.W - 20); } Y(y) { const [a, b] = this.span; return this.H - 10 - (y - a) / (b - a) * (this.H - 20); }
  /** what the pointer means: inside the picture, never later than the song itself */
  spot(e) { const r = this.el.getBoundingClientRect(), [a, b] = this.span, x = Math.min(Math.max((e.clientX - r.left - 10) / (this.W - 20), 0), 1) * this.cy; return [x, this.fit(x, a + (this.H - 10 - (e.clientY - r.top)) / (this.H - 20) * (b - a)), e.clientX - r.left, e.clientY - r.top]; }
  fit(x, y) { return this.what === 'v' ? Math.min(Math.max(y, 0), 1) : Math.min(Math.max(y, Math.min(this.span[0], -4 * this.cy)), x); }
  near(px, py, reach) { let best = -1, d = reach; this.list.forEach((q, i) => { const k = Math.hypot(this.X(q[0]) - px, this.Y(q[1]) - py); if (k <= d) { d = k; best = i; } }); return best; }
  down(e) {
    if (this.off || e.button) return; e.preventDefault(); this.el.focus({ preventScroll: true }); this.el.setPointerCapture(e.pointerId); const [x, y, px, py] = this.spot(e), i = this.near(px, py, e.pointerType === 'touch' ? 20 : 9), now = Date.now(), twice = now - (this.last?.t || 0) < 380 && Math.hypot(px - this.last.px, py - this.last.py) < 14; this.last = { t: now, px, py };
    if (twice) { this.last = null; if (i >= 0) this.gone(i); else { const l = this.list, on = T.at(l, x, u => u); this.finish(this.add(l, [r4(x), r4(Math.abs(this.Y(on) - py) < 16 ? on : y)])); } return; }
    this.hold = { i, from: [px, py], way: [[x, y]], at: 0, base: this.list, low: [this.span[0]], moved: false }; if (i >= 0) { this.k = i; this.said(); this.paint(); }
  }
  move(e) {
    const s = this.hold; if (!s) { if (e.pointerType !== 'touch') { const [, , px, py] = this.spot(e); this.el.style.cursor = this.off ? 'default' : this.near(px, py, 9) >= 0 ? 'move' : 'crosshair'; } return; }
    const [x, y, px, py] = this.spot(e); if (!s.moved && Math.hypot(px - s.from[0], py - s.from[1]) < 3) return; s.moved = true;
    if (s.i >= 0) this.live = this.put(s.base, s.i, x, y); else { const l = s.way.at(s.at), [a, b] = [Math.min(l[0], x), Math.max(l[0], x)], q = [x, y]; s.way = [...s.way.filter(o => (o === l && l[0] !== x) || o[0] < a - 1e-6 || o[0] > b + 1e-6), q].sort((o, u) => o[0] - u[0]); s.at = s.way.indexOf(q); this.live = this.drawn(s); } this.paint();
  }
  up() { const s = this.hold; this.hold = null; if (!s?.moved || !this.live) return; const l = this.live; this.finish(l); }
  /** point i somewhere else, between its neighbours */
  put(l, i, x, y) { const lo = i ? l[i - 1][0] : 0, hi = i < l.length - 1 ? l[i + 1][0] : this.cy; x = !i ? 0 : i === l.length - 1 ? this.cy : Math.min(Math.max(x, lo), hi); return l.map((q, k) => k === i ? [r4(x), r4(this.fit(x, y)), ...q.slice(2)] : q); }
  add(l, q) { const k = l.findIndex(o => o[0] > q[0] + 1e-6), i = k < 0 ? l.length : k; this.k = i; return [...l.slice(0, i), q, ...l.slice(i).map((o, j) => j ? o : o.slice(0, 2))]; }
  /** the way of the pointer takes the place of what was there */
  drawn(s) {
    const [a, b] = [s.way[0][0], s.way.at(-1)[0]], run = u => u, w = this.span[1] - this.span[0], way = thin(s.way, 0.012, w).map(q => q.map(r4)), left = s.base.filter(q => q[0] < a - 1e-6), right = s.base.filter(q => q[0] > b + 1e-6);
    return [...(left.length ? [...left, [r4(a), r4(T.at(s.base, a, run, true))]] : []), ...way, ...(right.length ? [[r4(b), r4(T.at(s.base, b, run))], ...right.map((q, i) => i ? q : q.slice(0, 2))] : [])].filter((q, i, l) => !i || q[0] !== l[i - 1][0] || q[1] !== l[i - 1][1]);
  }
  gone(i) { const l = this.list; if (i <= 0 || i >= l.length - 1) return; this.k = i - 1; this.finish(l.filter((_, k) => k !== i).map((q, k) => k === i ? q.slice(0, 2) : q)); }
  finish(l) { if (l.length > 400) l = l.slice(0, 400); l = l.map((q, i) => [q, i]).sort((a, b) => a[0][0] - b[0][0] || a[1] - b[1]).map(q => q[0]); this.live = l; this.done(l, this.what, this.cy); this.live = null; this.said(); this.paint(); }
  key(e) {
    if (e.key === 'Escape' && this.hold) { this.hold = this.live = null; this.paint(); e.preventDefault(); e.stopPropagation(); return; } if (e.ctrlKey || e.metaKey || e.altKey) return; const l = this.list, q = l[this.k], d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: 1, ArrowDown: -1 }[e.key], side = /Left|Right/.test(e.key), step = this.what === 'v' ? 0.05 : this.cy / 16;
    if (d && side && !e.shiftKey) this.k = Math.min(Math.max(this.k + d, 0), l.length - 1); else if (this.off) return; else if (d && q) { const n = this.put(l, this.k, q[0] + (side ? d * this.cy / 32 : 0), q[1] + (side ? 0 : d * step)); this.finish(n); }
    else if (e.key === 'Enter' && l.length > 1) { const i = Math.min(Math.max(this.k, 0), l.length - 2), x = (l[i][0] + l[i + 1][0]) / 2; if (l[i + 1][0] - l[i][0] > 0.002) this.finish(this.add(l, [r4(x), r4(T.at(l, x, u => u))])); } else if (/^(Delete|Backspace)$/.test(e.key) && q) this.gone(this.k); else return;
    e.preventDefault(); e.stopPropagation(); this.said(); this.paint();
  }
  said() { const q = this.list[this.k], n = x => +x.toFixed(2); this.el.setAttribute('aria-label', `${this.what === 'p' ? 'Which moment is heard' : 'How loud it is'}: ${q ? `point ${this.k + 1} of ${this.list.length}, at beat ${n(q[0])}, ${this.what === 'p' ? `sound of beat ${n(q[1])}` : `${Math.round(q[1] * 100)} %`}. ` : ''}Left and right go from point to point, up and down move it, Shift with left and right too, Enter adds one, Delete takes it away`); }
  paint() {
    const { el, g, e } = this, W = this.W = el.clientWidth, H = this.H = el.clientHeight, k = Math.min(devicePixelRatio || 1, 3); if (!W || !e) return; el.width = W * k; el.height = H * k; g.setTransform(k, 0, 0, k, 0, 0); const { cy, what } = this, l = this.list, run = u => u; g.fillStyle = '#1f282e'; g.fillRect(0, 0, W, H);
    const step = [0.0625, 0.125, 0.25, 0.5, 1, 2, 4, 8, 16, 32].find(s => cy / s <= 16) || cy / 8; for (let x = 0, i = 0; x <= cy + 1e-6; x += step, i++) { g.fillStyle = Math.abs(x - Math.round(x)) < 1e-6 ? '#4b5963' : '#303b43'; g.fillRect(Math.round(this.X(x)), 10, 1, H - 20); }
    if (what === 'p') { g.fillStyle = '#303b43'; const y0 = this.Y(0); g.fillRect(10, y0, W - 20, 1); g.beginPath(); g.moveTo(this.X(0), y0); g.lineTo(this.X(cy), this.Y(cy)); g.lineTo(this.X(0), this.Y(cy)); g.closePath(); g.fillStyle = '#28323a'; g.fill(); g.setLineDash([4, 4]); g.beginPath(); g.moveTo(this.X(0), y0); g.lineTo(this.X(cy), this.Y(cy)); g.strokeStyle = '#8496a1'; g.lineWidth = 1; g.stroke(); g.setLineDash([]); }
    g.font = `500 13px ${FONT}`; g.fillStyle = '#b1bec6'; g.textBaseline = 'middle'; g.textAlign = 'left'; if (what === 'p') { g.fillText('not played yet', 16, 20); g.textAlign = 'right'; g.fillText('played before', W - 14, H - 19); } else { g.fillText('full', 14, 19); g.fillText('silent', 14, H - 19); }
    { const a = e.off || 0, b = a + e.len; g.fillStyle = '#1b2126c0'; if (b < cy - 1e-3) g.fillRect(this.X(b), 10, W - 10 - this.X(b), H - 20); if (a && b <= cy + 1e-3) g.fillRect(10, 10, this.X(a) - 10, H - 20); }   // the effect is over before the curve is
    g.beginPath(); l.forEach((q, i) => { if (!i) return g.moveTo(this.X(q[0]), this.Y(q[1])); const p = l[i - 1], n = q[2] ? 16 : 1; for (let j = 1; j <= n; j++) { const s = j / n, x = p[0] + (q[0] - p[0]) * s; g.lineTo(this.X(x), this.Y(p[1] + (q[1] - p[1]) * (s + (q[2] || 0) * s * (1 - s)))); } }); g.lineJoin = 'round'; g.strokeStyle = this.off ? '#8496a1' : '#ffe2b8'; g.lineWidth = 2.4; g.stroke();
    if (!this.off && l.length <= 60) l.forEach((q, i) => { const on = i === this.k && (document.activeElement === el || this.hold); g.beginPath(); g.arc(this.X(q[0]), this.Y(q[1]), on ? 6.5 : coarse() ? 5 : 4, 0, 7); g.fillStyle = on ? '#f59d4c' : '#fff'; g.fill(); g.lineWidth = 1.5; g.strokeStyle = '#11181d'; g.stroke(); });
  }
}
