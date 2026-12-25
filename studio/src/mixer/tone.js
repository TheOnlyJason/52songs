import { fft } from '../dsp.js';
import * as F from './effects.js';
import { seen } from './lines.js';
import { el, slider } from './panel.js';

const LO = 20, HI = 20000, UP = 18, clamp = (x, a, b) => Math.min(Math.max(x, a), b), N = 4096, LOW = -90, HIGH = -12;
const P = [['hp', 'Low cut', 20, '1'], ['low', 'Lows', 100, '2'], ['a', 'Low middle', 400, '3'], ['b', 'High middle', 3000, '4'], ['high', 'Highs', 8000, '5'], ['lp', 'High cut', 20000, '6']], CUT = new Set(['hp', 'lp']);
const freq = { k: 'hz', lo: LO, hi: HI, curve: 'log' }, narrow = { k: 'q', lo: 0.3, hi: 8, curve: 'log' };

const wide = q => q < 0.7 ? 'wide' : q < 2 ? 'medium' : q < 4.5 ? 'narrow' : 'very narrow';

export class Tone {
  constructor(m, page) {
    this.m = m; this.at = 'a'; this.avg = null; this.w = 0; const c = this.canvas = el('canvas'); c.setAttribute('role', 'img'); this.chips = el('div', 'chips'); this.chips.setAttribute('role', 'group'); this.chips.setAttribute('aria-label', 'Points of the equalizer');
    for (const [k, name, , n] of P) { const b = el('button', '', name); b.dataset.k = k; b.prepend(el('b', '', n)); b.onclick = () => { this.at = k; this.draw(); }; this.chips.append(b); }
    this.hz = slider('Frequency', x => this.put({ hz: F.valueAt(freq, x) }), { type: t => { const hz = F.typed({ ...freq, unit: 'Hz' }, t); if (hz) this.put({ hz }); } }); this.db = slider('Louder or quieter', x => { let d = Math.round((x * 2 - 1) * UP * 2) / 2; if (Math.abs(d) < 0.6) d = 0; this.put({ db: d }); }, { usual: () => this.put({ db: 0 }), type: t => { const db = F.typed({ lo: -UP, hi: UP }, t); if (db !== null) this.put({ db: Math.round(db * 10) / 10 }); } }); this.q = slider('How narrow', x => this.put({ q: F.valueAt(narrow, x) })); this.reset = el('button', 'flat', 'Reset all'); this.reset.onclick = () => m.edit('reset equalizer', p => F.setStrip(p, m.id, Object.fromEntries(P.map(([k]) => [k, undefined]))));
    for (const [k, r, say] of [['hz', this.hz, F.herz], ['db', this.db, F.signedDb], ['q', this.q, wide]]) m.moving.add(r, () => CUT.has(this.at) ? `eq.${this.at}` : `eq.${this.at}.${k}`, v => say(v));
    page.append(c, this.chips, this.hz, this.db, this.q, this.reset); this.hands(c);
  }
  /** the equalizer as it is heard now: with a curve its points move */
  get s() { const { id, moving } = this.m, o = F.channelOf(this.m.p, id), keys = Object.keys({ ...o?.lines, ...o?.moves }).filter(k => k.startsWith('eq.')); return (keys.length ? seen(o, keys.map(k => [k, moving.stands(id, k)]).filter(e => e[1] !== undefined)) : o)?.strip || {}; }
  spot(k) { const v = this.s[k], usual = P.find(e => e[0] === k)[2]; return CUT.has(k) ? { hz: v || usual, db: 0, q: 1 } : { hz: v?.[0] ?? this.kept?.[`${this.m.id} ${k}`] ?? usual, db: v?.[1] ?? 0, q: v?.[2] ?? 1 }; }
  put(o, k = this.at) {
    const now = { ...this.spot(k), ...o }, id = this.m.id, c = F.channelOf(this.m.p, id), told = Object.keys({ ...c?.lines, ...c?.moves }).some(x => x === `eq.${k}` || x.startsWith(`eq.${k}.`)); let v; if (CUT.has(k)) v = !told && (k === 'hp' ? now.hz <= 22 : now.hz >= 18500) ? undefined : Math.round(now.hz); else { (this.kept ||= {})[`${id} ${k}`] = now.hz; v = now.db || told ? [Math.round(now.hz), now.db, ...(k === 'a' || k === 'b' ? [now.q] : [])] : undefined; }   // a point without gain does nothing: it only keeps its place on the screen
    this.m.edit('equalizer', p => F.setStrip(p, id, { [k]: v }), `eq ${id} ${k} ${Object.keys(o).join()}`); this.draw(); this.paint();
  }
  draw() {
    const s = this.s, k = this.at, v = this.spot(k), cut = CUT.has(k); for (const b of this.chips.children) { b.setAttribute('aria-pressed', String(b.dataset.k === k)); b.classList.toggle('used', Boolean(s[b.dataset.k])); }
    this.hz.show(F.share(freq, v.hz), cut && !s[k] ? 'off' : F.herz(v.hz)); this.db.hidden = cut; this.db.show((v.db / UP + 1) / 2, F.signedDb(v.db)); this.q.hidden = k !== 'a' && k !== 'b'; this.q.show(F.share(narrow, v.q), wide(v.q)); this.reset.disabled = !P.some(([x]) => s[x]);
    this.canvas.setAttribute('aria-label', `Equalizer: ${P.filter(([x]) => s[x]).map(([x, n]) => { const g = this.spot(x); return CUT.has(x) ? `${n} at ${F.herz(g.hz)}` : `${n} ${F.signedDb(g.db)} at ${F.herz(g.hz)}`; }).join(', ') || 'flat'}`); if (this.w) this.paint();
  }
  size() { const c = this.canvas; if (!c.offsetWidth) return; const d = Math.min(devicePixelRatio || 1, 2); this.w = c.clientWidth; this.h = c.clientHeight; c.width = this.w * d; c.height = this.h * d; this.d = d; }
  x(hz) { return this.w * Math.log(hz / LO) / Math.log(HI / LO); }
  y(db) { return this.h * (0.5 - db / (2 * (UP + 3))); }
  hands(c) {
    let d = null; const spot = e => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, near = (x, y) => P.map(([k]) => { const v = this.spot(k); return [k, Math.hypot(clamp(this.x(v.hz), 9, this.w - 9) - x, this.y(v.db) - y)]; }).sort((a, b) => a[1] - b[1])[0];
    c.addEventListener('pointerdown', e => { if (e.button || d) return; const [x, y] = spot(e), [k, far] = near(x, y); if (far > (e.pointerType === 'mouse' ? 18 : 30)) return; const v = this.spot(k); this.at = k; d = { id: this.m.id, by: e.pointerId, x, y, px: this.x(v.hz), db: v.db }; c.setPointerCapture(e.pointerId); d.keys = CUT.has(k) ? [`eq.${k}`] : [`eq.${k}.hz`, `eq.${k}.db`]; for (const x of d.keys) this.m.moving.grab(d.id, x); this.draw(); });
    c.addEventListener('pointermove', e => { const [x, y] = spot(e); if (d && d.id !== this.m.id) d = null; if (d && e.pointerId !== d.by) return; if (!d) { c.style.cursor = near(x, y)[1] < 18 ? 'grab' : ''; return; } if (!d.far && Math.hypot(x - d.x, y - d.y) < 3) return; d.far = true; const hz = clamp(LO * (HI / LO) ** ((d.px + x - d.x) / this.w), LO, HI); let db = clamp(d.db - (y - d.y) * 2 * (UP + 3) / this.h, -UP, UP); db = Math.abs(db) < 0.4 ? 0 : Math.round(db * 10) / 10; this.put(CUT.has(this.at) ? { hz } : { hz, db }); for (const x of d.keys) this.m.moving.ride(d.id, x); });
    const end = e => { if (d?.by !== e.pointerId) return; for (const x of d.keys) this.m.moving.rest(d.id, x); d = null; }; c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end); c.addEventListener('dblclick', e => { const [k, far] = near(...spot(e)); if (far < 20) this.put(CUT.has(k) ? { hz: k === 'hp' ? LO : HI } : { db: 0 }, k); });
  }
  hear(dt) {
    const pl = this.m.app.player, s = dt > 0 && pl.playing ? pl.scope() : null, cols = Math.ceil(this.w / 3); if (this.avg?.length !== cols || this.whose !== this.m.id) { this.avg = new Float32Array(cols).fill(LOW); this.whose = this.m.id; }
    const got = new Float32Array(cols).fill(LOW); if (s) {
      const b = s.interleaved, w = Number(s.writePosition || 0), re = this.re ||= new Float64Array(N), im = this.im ||= new Float64Array(N), win = this.win ||= Float64Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N)), g = this.m.id === F.MIX ? 1 : 0.3 * (this.m.p.mix?.vol ?? 1), n = b.length / 2; for (let i = 0; i < N; i++) { const j = (w + i) % n; re[i] = (b[2 * j] + b[2 * j + 1]) * 0.5 * g * win[i]; im[i] = 0; } fft(re, im);
      for (let c = 0; c < cols; c++) { const f0 = LO * (HI / LO) ** (c / cols), f1 = LO * (HI / LO) ** ((c + 1) / cols), a = f0 * N / 44100, z = f1 * N / 44100; let m = 0; if (z - a < 1) { const k = Math.floor(a), t = a - k; m = (1 - t) * Math.hypot(re[k], im[k]) + t * Math.hypot(re[k + 1], im[k + 1]); } else for (let k = Math.floor(a); k < z; k++) m = Math.max(m, Math.hypot(re[k], im[k])); got[c] = 20 * Math.log10(Math.max(m * 4 / N, 1e-6)) + 4.5 * Math.log2(f0 / 1000) * 0.67; }   // 3 dB per octave: music falls about that much, so a balanced sound looks level
    }
    for (let c = 0; c < cols; c++) this.avg[c] = got[c] > this.avg[c] ? this.avg[c] + (got[c] - this.avg[c]) * Math.min(dt * 18, 1) : Math.max(this.avg[c] - 36 * dt, got[c], LOW); return this.avg;
  }
  paint(dt = 0) {
    if (!this.w) this.size(); if (!this.w) return; const g = this.canvas.getContext('2d'), { w, h } = this, s = this.s, avg = this.hear(dt); g.setTransform(this.d, 0, 0, this.d, 0, 0); g.fillStyle = '#1a2025'; g.fillRect(0, 0, w, h); g.font = '500 13px Barlow Semi Condensed, Arial Narrow, sans-serif'; g.textBaseline = 'alphabetic';
    g.fillStyle = '#4b6a78'; g.beginPath(); g.moveTo(0, h); avg.forEach((v, i) => g.lineTo(i * 3, h * (1 - (clamp(v, LOW, HIGH) - LOW) / (HIGH - LOW)))); g.lineTo(w, h); g.fill();
    g.strokeStyle = '#2f3b43'; g.lineWidth = 1; g.beginPath(); for (const f of [50, 100, 200, 500, 1000, 2000, 5000, 10000]) { const x = Math.round(this.x(f)) + 0.5; g.moveTo(x, 0); g.lineTo(x, h); } for (const d of [-12, 12]) { const y = Math.round(this.y(d)) + 0.5; g.moveTo(0, y); g.lineTo(w, y); } g.stroke(); g.strokeStyle = '#56656f'; g.beginPath(); g.moveTo(0, Math.round(h / 2) + 0.5); g.lineTo(w, Math.round(h / 2) + 0.5); g.stroke();
    g.fillStyle = '#b1bec6'; g.textAlign = 'center'; for (const [f, t] of [[100, '100'], [1000, '1k'], [10000, '10k']]) g.fillText(t, this.x(f), h - 5); g.textAlign = 'left'; g.fillText('+12', 4, this.y(12) - 3); g.fillText('−12', 4, this.y(-12) - 3);
    g.strokeStyle = '#f59d4c'; g.lineWidth = 2; g.lineJoin = 'round'; g.beginPath(); for (let x = 0; x <= w; x += 2) { const y = clamp(this.y(F.toneAt(s, LO * (HI / LO) ** (x / w))), -4, h + 4); if (x) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke();
    if (s[this.at]) { const v = this.spot(this.at); g.fillStyle = '#eaf0f3'; g.textAlign = 'right'; g.fillText(CUT.has(this.at) ? F.herz(v.hz) : `${F.herz(v.hz)}  ${F.signedDb(v.db)}`, w - 6, 15); }
    g.textAlign = 'center'; g.textBaseline = 'middle'; for (const [k, , , n] of P) { const v = this.spot(k), x = clamp(this.x(v.hz), 10, w - 10), y = this.y(v.db), on = Boolean(s[k]); g.beginPath(); g.arc(x, y, 9, 0, 7); g.fillStyle = on ? '#f59d4c' : '#3a464e'; g.fill(); g.lineWidth = k === this.at ? 2.5 : 1.5; g.strokeStyle = k === this.at ? '#fff' : on ? '#1a2025' : '#8496a1'; g.stroke(); g.fillStyle = on ? '#22160a' : '#eaf0f3'; g.fillText(n, x, y + 0.5); }
  }
}
