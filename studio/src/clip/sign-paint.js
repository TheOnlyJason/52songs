import { CREAM, INK } from './colors.js';
import { boundsOf } from './signs.js';

const EPS = 1e-6, css = (c, a = 1) => `rgba(${c.map(Math.round).join(',')},${a})`, mix = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);
/** -> draw(g, t, {phase, main, soft}): the sign in a unit square. hits: {event: [seconds]}; secs: the clip goes round after them */
export function signPainter(sign, hits, secs, beat, bar) {
  const turnOf = { kick: Math.PI / 8, snare: Math.PI / 4, tune: Math.PI / 10, word: Math.PI / 6, bass: Math.PI / 6, beat: Math.PI / 6, bar: Math.PI / 6 }, all = { ...hits, beat: Array.from({ length: Math.round(secs / beat) }, (_, i) => i * beat), bar: Array.from({ length: Math.round(secs / bar) }, (_, i) => i * bar) };
  const groups = new Map(); for (const s of sign.shapes) if (s.do === 'appear') { const l = groups.get(s.on) || groups.set(s.on, []).get(s.on); l.push(s); }
  const count = (l, t) => { let a = 0, b = l.length; while (a < b) { const m = (a + b) >> 1; if (l[m] <= t + EPS) a = m + 1; else b = m; } return a; }, ease = x => 1 - (1 - Math.min(Math.max(x, 0), 1)) ** 3;
  /** the whole object acts: it hops along with the beat, sways with the bar, or rattles with the snare */
  const act = (g, t) => { const x = t / beat, k = x % 1, half = Math.floor(x) % 2 ? 1 : -1, last = l => { const n = count(l, t); return n ? t - l[n - 1] : 9; }, move = (dx, dy, a) => { g.translate(0.5 + dx, 0.92 + dy); g.rotate(a); g.translate(-0.5, -0.92); }; const slow = beat < 0.45 ? 2 : 1, q = x / slow % 1, side = Math.floor(x / slow) % 2 ? 1 : -1;
    if (sign.act === 'run') move(side * 0.03 * Math.sin(q * Math.PI), -0.11 * Math.sin(q * Math.PI), 0.13 * side * Math.sin(q * Math.PI)); else if (sign.act === 'rock') move(0, 0, 0.09 * Math.sin(t / bar * Math.PI)); else if (sign.act === 'float') move(0, -0.035 * (1 - Math.cos(t / bar * Math.PI * 2)), 0.03 * Math.sin(t / bar * Math.PI)); else if (sign.act === 'shake') { const s = Math.exp(-last(all.snare || []) / 0.12); move(0, 0, 0.07 * s * Math.sin(t * 60)); } else if (sign.act === 'drive') move(0.03 * Math.sin(t / bar * Math.PI), -0.02 * Math.abs(Math.sin(k * Math.PI)) * (half > 0 ? 1 : 0.5), 0.012 * half); };
  return (g, t, { phase, main, back, soft, part = 1 }) => {
    act(g, t); const shown = Math.ceil(sign.shapes.length * part - 1e-6);
    const color = { paper: CREAM, ink: phase ? INK : mix(INK, main, 0.12), line: soft(phase ? 0.45 : 0.45), accent: phase ? mix(main, INK, 0.42) : main, ground: back };
    for (const s of sign.shapes.slice(0, shown)) {
      const l = all[s.on] || [], n = count(l, t), age = n ? t - l[n - 1] : 9; g.save(); g.fillStyle = g.strokeStyle = css(color[s.c]); g.lineJoin = g.lineCap = 'round';
      if (s.do === 'appear') { const own = groups.get(s.on), i = own.indexOf(s), full = own.length, now = l.length ? (n - 1 + (full + 1) * 99) % (full + 1) : full; if (i > now) { g.restore(); continue; } if (i === now) { const [x0, y0, x1, y1] = boundsOf(s), z = 0.6 + 0.4 * ease(age / 0.09); g.translate((x0 + x1) / 2, (y0 + y1) / 2); g.scale(z, z); g.translate(-(x0 + x1) / 2, -(y0 + y1) / 2); } }
      else if (s.do) { const [x0, y0, x1, y1] = boundsOf(s), [x, y] = s.o || [(x0 + x1) / 2, (y0 + y1) / 2]; if (s.do === 'grow') { const z = 1 + 0.13 * Math.exp(-age / 0.16); g.translate(x, y); g.scale(z, z); g.translate(-x, -y); } else if (s.do === 'turn') { g.translate(x, y); g.rotate((n - 1 + ease(age / 0.1)) * turnOf[s.on]); g.translate(-x, -y); } else if (s.do === 'step') { const k = Math.exp(-age / 0.18); g.translate(s.d[0] * k, s.d[1] * k); } }
      g.beginPath(); if (s.k === 'circle') g.arc(s.x, s.y, s.r, 0, Math.PI * 2); else if (s.k === 'rect') g.roundRect(s.x, s.y, s.w, s.h, Math.min(s.r, s.w / 2, s.h / 2)); else if (s.k === 'arc') g.arc(s.x, s.y, s.r, s.a * Math.PI / 180, s.b * Math.PI / 180, s.b < s.a); else if (s.s) { const m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], l = s.p, z = l.length; g.moveTo(...m(l[z - 1], l[0])); l.forEach((q, i) => g.quadraticCurveTo(...q, ...m(q, l[(i + 1) % z]))); } else { s.p.forEach((q, i) => i ? g.lineTo(...q) : g.moveTo(...q)); if (s.k === 'poly') g.closePath(); } if (s.k === 'line' || s.k === 'arc') { g.lineWidth = s.w; g.stroke(); } else g.fill(); g.restore();
    }
  };
}
