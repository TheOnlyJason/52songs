import { FFT, hann } from './core.js';
import { hits } from './beats.js';

export function onsets(x, n, rate = 44100) {
  const N = 2048, hop = rate / 100, T = Math.max(Math.floor(n / hop), 1), fft = new FFT(N), w = hann(N), re = new Float64Array(N), im = new Float64Array(N), B = 24, edge = Array.from({ length: B + 1 }, (_, b) => Math.max(Math.round(40 * (14000 / 40) ** (b / B) / rate * N), b + 1)), was = new Float64Array(2 * B), now = new Float64Array(2 * B), all = new Float64Array(T), low = new Float64Array(T);
  for (let t = 0; t < T; t += 2) {   // two moments in one transform cost half as much
    const a = Math.round(t * hop) - N / 2, b = Math.round((t + 1) * hop) - N / 2; for (let i = 0; i < N; i++) { re[i] = (a + i >= 0 && a + i < n ? x(a + i) : 0) * w[i]; im[i] = (b + i >= 0 && b + i < n ? x(b + i) : 0) * w[i]; } fft.go(re, im);
    for (const second of [0, 1]) {
      if (t + second >= T) break; let up = 0, bass = 0;
      for (let k = 0; k < B; k++) { let p = 0; for (let j = edge[k]; j < Math.max(edge[k + 1], edge[k] + 1); j++) { const m = N - j, r = second ? im[j] + im[m] : re[j] + re[m], q = second ? re[m] - re[j] : im[j] - im[m]; p += r * r + q * q; } const v = Math.log1p(Math.sqrt(p) * 0.5), d = v - was[k]; now[k] = v; if (d > 0) { up += d; if (edge[k] * rate / N < 160) bass += d; } }
      was.set(now); all[t + second] = up; low[t + second] = bass;
    }
  }
  return { all, low };
}
function peaks(o) { const n = o.length, r = 25, y = new Float64Array(n); let s = 0, c = 0; for (let i = -r; i < n; i++) { if (i + r < n) { s += o[i + r]; c++; } if (i - r - 1 >= 0) { s -= o[i - r - 1]; c--; } if (i >= 0) y[i] = Math.max(o[i] - s / c, 0); } let p = 0; for (const v of y) p += v * v; p = Math.sqrt(p / n) || 1; return y.map(v => v / p); }

function pulse(o, f, from = 0, to = o.length) { const w = 2 * Math.PI * f / 100, c = Math.cos(w), s = Math.sin(w); let x = Math.cos(w * from), y = Math.sin(w * from), a = 0, b = 0; for (let t = from; t < to; t++) { a += o[t] * x; b += o[t] * y; const z = x * c - y * s; y = x * s + y * c; x = z; } return [Math.hypot(a, b) / (to - from), ((Math.atan2(b, a) / (2 * Math.PI)) % 1 + 1) % 1]; }

// A first sound is a beat more often than not, so its place counts.
export function tempo(curves, start = -1, like = 0) {
  const n = curves[0][0].all.length, o = new Float64Array(n), low = new Float64Array(n); if (n < 300) return null; for (const [c, w] of curves) { const a = peaks(c.all), b = peaks(c.low); for (let i = 0; i < n; i++) { o[i] += w * a[i]; low[i] += w * b[i]; } }
  const mean = o.reduce((a, b) => a + b, 0) / n, z = o.map(v => v - mean), L = Math.min(500, n >> 1), ac = new Float64Array(L + 1); if (!(mean > 0)) return null; for (let l = 0; l <= L; l++) { let s = 0; for (let i = l; i < n; i++) s += z[i] * z[i - l]; ac[l] = s / (n - l); }
  const at = l => { const i = Math.floor(l), f = l - i; return i + 1 > L ? 0 : ac[i] * (1 - f) + ac[i + 1] * f; }, near = l => Math.max(at(l - 1), at(l - 0.5), at(l), at(l + 0.5), at(l + 1)), prior = b => Math.exp(-0.5 * (Math.log2(b / 118) / 0.75) ** 2);
  const score = b => { const l = 6000 / b; let s = 0, c = 0; for (const [k, w] of [[1, 1], [2, 0.8], [3, 0.4], [4, 0.8]]) if (l * k + 1 <= L) { s += w * near(l * k); c += w; } return s / c / ac[0] * prior(b); };
  const list = []; for (let b = 55; b <= 215; b *= 1.004) list.push([b, score(b)]); const tops = list.filter(([, s], i) => s > 0 && s >= (list[i - 1]?.[1] ?? 0) && s >= (list[i + 1]?.[1] ?? 0)).sort((a, b) => b[1] - a[1]).slice(0, 6); if (!tops.length || tops[0][1] < 0.02) return null;
  const exact = b0 => { const power = b => pulse(o, b / 60)[0] + pulse(o, b / 30)[0] + pulse(o, b / 15)[0] * 0.7; let best = [0, b0]; const wide = b0 * 0.012, fine = Math.min(0.25 * 6000 / n, 0.3); for (let b = b0 - wide; b <= b0 + wide; b += fine) { const p = power(b); if (p > best[0]) best = [p, b]; } for (let d = fine / 2; d > 0.002; d /= 2) for (const b of [best[1] - d, best[1] + d]) { const p = power(b); if (p > best[0]) best = [p, b]; } return best[1]; };
  // a grouping in threes looks like a tempo, too, but its halves and quarters of a beat do not sound
  const power = b => pulse(o, b / 60)[0] + pulse(o, b / 30)[0] + pulse(o, b / 15)[0]; for (const t of tops) { t[0] = exact(t[0]); t[2] = t[1] * power(t[0]); } tops.sort((a, b) => b[2] - a[2]); const mine = like && [...tops.map(t => t[0]), ...[2, 0.5].map(k => tops[0][0] * k)].find(b => Math.abs(b / like - 1) < 0.004 || Math.abs(b - like) * n / 6000 < 0.25);
  let bpm = mine || tops[0][0]; const whole = Math.round(bpm); if (Math.abs(bpm - whole) < Math.max(0.05 * 6000 / n, 0.03)) bpm = whole;   // less than a twentieth of a beat over the whole sound cannot be told apart
  const l = 6000 / bpm, comb = (c, p) => { let s = 0, k = 0; for (let t = p; t < n - 1; t += l) { const i = Math.round(t); s += Math.max(c[i], c[i - 1] || 0, c[i + 1] || 0); k++; } return s / k; }; let first = 0, top = -1; for (let p = 0; p < l; p += 0.5) { const d = Math.abs(((start * 100 - p) % l + l) % l), s = (comb(o, p) + 0.8 * comb(low, p)) * (start >= 0 && Math.min(d, l - d) < 4 ? 1.25 : 1); if (s > top) { top = s; first = p; } }
  // half beats, because which beat is accented may change in a steady song
  let turn = [0, 0], c = 0; for (let t = 0; t + 800 <= n; t += 400) { const [p, f] = pulse(o, bpm / 30, t, t + 800), q = p > 0.02 ? 1 : 0; turn[0] += q * Math.cos(2 * Math.PI * f); turn[1] += q * Math.sin(2 * Math.PI * f); c += q; }
  const others = [bpm * 2, bpm / 2, ...tops.filter(t => t[1] > tops[0][1] * 0.6).map(t => t[0])].filter((b, i, a) => b >= 50 && b <= 220 && Math.abs(b / bpm - 1) > 0.02 && a.findIndex(x => Math.abs(x / b - 1) < 0.02) === i).slice(0, 3).map(b => Math.round(b * 100) / 100);
  return { bpm: Math.round(bpm * 100) / 100, first: Math.max(first, 0) / 100, sure: Math.min(tops[0][1] * 2.5, 1, 4 * (1 - (tops.find(t => { const q = Math.log2(t[0] / tops[0][0]); return Math.abs(q - Math.round(q)) > 0.03; })?.[2] || 0) / tops[0][2])), steady: c ? Math.hypot(...turn) / c : 1, others };
}

export function sharpen(x, n, first, beat, rate = 44100) {
  const step = Math.round(rate / 500), reach = Math.min(22, Math.floor(beat * 125)), sum = new Float64Array(2 * reach + 1); let top = 0; for (let i = 0; i < n; i += 31) top = Math.max(top, Math.abs(x(i))); const level = k => { const a = Math.round(k * rate / 500); if (a < 0 || a + step > n) return 0; let s = 0; for (let i = 0; i < step; i++) s += x(a + i) ** 2; return Math.sqrt(s / step); };
  for (let b = 0; (first + b * beat) * rate < n; b++) { const mid = Math.round((first + b * beat) * 500); let was = Math.log(level(mid - reach - 1) + top * 2e-3); for (let d = -reach; d <= reach; d++) { const v = Math.log(level(mid + d) + top * 2e-3); if (v > was) sum[d + reach] += v - was; was = v; } }
  const at = d => sum[d] || 0; let best = [0, reach]; for (let d = 0; d < sum.length; d++) { const s = at(d - 1) + at(d) + at(d + 1); if (s > best[0]) best = [s, d]; } return best[0] ? first + (best[1] - reach) / 500 : first;
}

export function chroma(x, n, spans, rate = 44100) {
  const step = 4, r = rate / step, N = 4096, fft = new FFT(N), w = hann(N), re = new Float64Array(N), im = new Float64Array(N), m = Math.floor(n / step), y = new Float32Array(m); for (let i = 0; i < m; i++) { let s = 0; for (let k = 0; k < step; k++) s += x(i * step + k); y[i] = s / step; }
  const note = new Float64Array(N / 2); for (let k = 1; k < N / 2; k++) note[k] = 69 + 12 * Math.log2(k * r / N / 440);
  return spans.map(([from, to]) => {
    const out = new Float64Array(12), a0 = Math.floor(from * r), a1 = Math.max(Math.floor(to * r) - N, a0 + 1); for (let a = a0; a < a1; a += N / 2) {
      for (let i = 0; i < N; i++) { re[i] = (y[a + i] || 0) * w[i]; im[i] = 0; } fft.go(re, im); const p = k => Math.hypot(re[k], im[k]);
      for (let k = 20; k < 740; k++) { const v = p(k); if (v < 1e-3 || v < p(k - 1) || v < p(k + 1)) continue; const l = Math.log(p(k - 1) + 1e-9), c = Math.log(v), h = Math.log(p(k + 1) + 1e-9), d = 0.5 * (l - h) / (l - 2 * c + h || 1), f = 69 + 12 * Math.log2((k + d) * r / N / 440); out[((Math.round(f) % 12) + 12) % 12] += Math.sqrt(v); }
    } return out;
  });
}
const MAJOR = [5, 2, 3.5, 2, 4.5, 4, 2, 4.5, 2, 3.5, 1.5, 4], MINOR = [5, 2, 3.5, 4.5, 2, 4, 2, 4.5, 3.5, 2, 3, 3], NAMES = { major: ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'], minor: ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'] };   // Temperley's profiles
export function keyOf(c) {
  const like = (p, r) => { const a = c.reduce((s, v) => s + v, 0) / 12, b = p.reduce((s, v) => s + v, 0) / 12; let x = 0, y = 0, z = 0; for (let i = 0; i < 12; i++) { const u = c[(i + r) % 12] - a, v = p[i] - b; x += u * v; y += u * u; z += v * v; } return x / Math.sqrt(y * z || 1); };
  const all = [...Array(12).keys()].flatMap(r => [['major', MAJOR], ['minor', MINOR]].map(([m, p]) => ({ key: `${NAMES[m][r]} ${m}`, s: like(p, r) }))).sort((a, b) => b.s - a.s); return all[0].s > 0.3 ? { key: all[0].key, sure: Math.min((all[0].s - all[1].s) * 6, 1), others: all.slice(1, 3).map(k => k.key) } : null;
}
// Chords and bass notes change with the bar. There may be sound before the first one.
export function firstBar(t, per, tones, low, start = 0) {
  const beat = 60 / t.bpm, count = tones.length, s = Array(per).fill(0), n = Array(per).fill(0); for (let b = 1; b < count; b++) { let a = 0, p = 0, q = 0; for (let i = 0; i < 12; i++) { a += tones[b][i] * tones[b - 1][i]; p += tones[b][i] ** 2; q += tones[b - 1][i] ** 2; } if (p > 0 && q > 0) { s[b % per] += 1 - a / Math.sqrt(p * q); n[b % per]++; } }
  const m = s.map((v, i) => v / (n[i] || 1)), hit = Array(per).fill(0); for (let b = 0; b < count; b++) { const i = Math.round((t.first + b * beat) * 100); hit[b % per] += Math.max(low[i] || 0, low[i - 1] || 0, low[i + 1] || 0) / Math.ceil(count / per); }
  const up = a => { const top = Math.max(...a), least = Math.min(...a); return a.map(v => (v - least) / (top - least || 1) * Math.min((top - least) / (top || 1) * 2, 1)); }, x = up(m), y = up(hit), from = Math.round((start - t.first) / beat), whole = Math.abs(start - t.first - from * beat) < 0.06 ? ((from % per) + per) % per : -1, all = x.map((v, i) => v + 0.6 * y[i] + (i === whole ? 0.45 : 0)), k = all.indexOf(Math.max(...all)); let at = t.first + k * beat; while (at - per * beat > start - 0.06) at -= per * beat; while (at < start - 0.06) at += per * beat; return at;
}

const repeats = (list, every) => {
  const mean = list.reduce((a, b) => a + b, 0) / list.length, spread = Math.sqrt(list.reduce((a, b) => a + (b - mean) ** 2, 0) / list.length); let x = 0, y = 0; if (!spread) return 0;
  list.forEach((v, i) => { x += (v - mean) * Math.cos(2 * Math.PI * i / every); y += (v - mean) * Math.sin(2 * Math.PI * i / every); }); return Math.hypot(x, y) / list.length / spread;
};
function grouping(t, { all, low, tones, drums }) {
  const beat = 60 / t.bpm, at = curve => tones.map((_, b) => { const i = Math.round((t.first + b * beat) * 100); return Math.max(...[-1, 0, 1, 2].map(d => curve[i + d] || 0)); }), change = tones.map((v, b) => { if (!b) return 0; let a = 0, p = 0, q = 0; for (let i = 0; i < 12; i++) { a += v[i] * tones[b - 1][i]; p += v[i] ** 2; q += tones[b - 1][i] ** 2; } return p && q ? 1 - a / Math.sqrt(p * q) : 0; });
  const lines = [at(all), at(low), change], sum = every => lines.reduce((s, l) => s + repeats(l, every), 0), threes = sum(3);
  if (tones.length >= 24 && threes > 0.55 && threes > 1.4 * Math.max(sum(2), sum(4))) return t.bpm >= 120 ? { beats: 3, per: 2, meter: '6/8' } : { beats: 1, per: 3, meter: '3/4' };
  // a snare on every other beat is the usual one; on every fourth, the beat has been counted twice as fast as it is felt
  const snare = tones.map(() => 0); for (const h of drums) if (h.drum === 'snare') { const x = (h.at - t.first) / beat, b = Math.round(x); if (b >= 0 && b < snare.length && Math.abs(x - b) < 0.15) snare[b] = Math.max(snare[b], h.v); }
  return t.bpm > 140 && repeats(snare, 4) > 0.2 && repeats(snare, 2) < 1.3 * repeats(snare, 4) ? { beats: 2 } : { beats: 1 };
}

export function find(parts, { per = 4, rate = 44100, like = 0, felt = false } = {}) {
  const names = Object.keys(parts), n = parts[names[0]].length / 2, of = list => { const a = list.map(k => parts[k]); return i => { let s = 0; for (const x of a) s += x[2 * i] + x[2 * i + 1]; return s / 65536; }; }, loud = f => { let s = 0; for (let i = 0; i < n; i += 97) s += f(i) ** 2; return s; };
  const whole = of(names); let start = 0; const peak = (() => { let p = 0; for (let i = 0; i < n; i += 7) p = Math.max(p, Math.abs(whole(i))); return p; })(); while (start < n && Math.abs(whole(start)) < peak * 0.02) start += 4; start /= rate;
  const curves = [[onsets(whole, n, rate), 1]]; if (parts.drums && loud(of(['drums'])) > loud(whole) * 0.01) curves.push([onsets(of(['drums']), n, rate), 1.5]);
  const tuned = of(names.filter(k => k !== 'drums').length ? names.filter(k => k !== 'drums') : names), t = tempo(curves, start, like), secs = n / rate, key = keyOf(chroma(tuned, n, [[0, secs]], rate)[0]); if (!t) return { tempo: null, key, start };
  const beat = 60 / t.bpm; t.first = sharpen(curves.length > 1 ? of(['drums']) : whole, n, t.first, beat, rate); while (t.first - beat > -0.03) t.first -= beat; t.first = Math.max(t.first, 0);
  const spans = Array.from({ length: Math.max(Math.floor((secs - t.first) / beat), 1) }, (_, b) => [t.first + b * beat, t.first + (b + 1) * beat]), low = curves.at(-1)[0].low, tones = chroma(tuned, n, spans, rate), asked = like && Math.abs(t.bpm / like - 1) < 0.004;
  const plain = !felt || asked, drums = parts.drums && !plain ? hits(of(['drums']), n, rate) : [], group = plain ? { beats: 1, per } : grouping(t, { all: curves[0][0].all, low, tones, drums }), bar = firstBar(t, group.beats * (group.per || per), tones, low, start);
  if (group.beats > 1) { const fast = t.bpm, slow = beat * group.beats; t.bpm = Math.round(fast / group.beats * 100) / 100; t.others = [fast, ...t.others].filter((b, k, l) => Math.abs(b / t.bpm - 1) > 0.02 && l.findIndex(x => Math.abs(x / b - 1) < 0.02) === k).slice(0, 4); t.first = ((bar % slow) + slow) % slow; }
  return { tempo: t, bar, per: group.per || (felt && (per === 2 || per === 3) ? 4 : per), meter: group.meter || null, key, start };
}
