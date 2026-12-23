import { FFT, hann } from './core.js';
import { chroma } from './find.js';

const PRICE = 0.4, LEAST = 4, SAME = 0.2;

const NAMES = { intro: 'Intro', hook: 'Chorus', outro: 'Outro' };

const BANDS = 7, SIZE = 2048;
function bars(parts, spans, rate) {
  const names = Object.keys(parts), n = parts[names[0]].length / 2, fft = new FFT(SIZE), w = hann(SIZE), re = new Float64Array(SIZE), im = new Float64Array(SIZE), edge = Array.from({ length: BANDS + 1 }, (_, b) => Math.round(60 * 180 ** (b / BANDS) / rate * SIZE));
  const colour = names.flatMap(k => { const rows = spans.map(([a, b]) => { const sum = new Float64Array(BANDS).fill(1e-9); for (let g = 0; g < 16; g++) { const at = Math.floor((a + (b - a) * g / 16) * rate); for (let i = 0; i < SIZE; i++) { const q = at + i; re[i] = q >= 0 && q < n ? (parts[k][2 * q] + parts[k][2 * q + 1]) / 65536 * w[i] : 0; im[i] = 0; } fft.go(re, im); for (let c = 0; c < BANDS; c++) for (let q = Math.max(edge[c], 1); q <= edge[c + 1]; q++) sum[c] += re[q] ** 2 + im[q] ** 2; } return Array.from(sum, v => 10 * Math.log10(v)); }); return Array.from({ length: BANDS }, (_, c) => rows.map(r => r[c])); }), top = Math.max(...colour.flat());
  const tuned = names.filter(k => k !== 'drums' && k !== 'vocals').map(k => parts[k]), tones = chroma(i => { let s = 0; for (const x of tuned) s += x[2 * i] + x[2 * i + 1]; return s / 65536; }, n, spans, rate);
  return spans.map((_, b) => { const size = Math.hypot(...tones[b]) || 1, full = colour.map(l => Math.max(l[b] - top, -45) / 10); return { full, power: Math.log10(colour.reduce((s, l) => s + 10 ** (l[b] / 10), 0)), tone: Array.from(tones[b], v => v / size) }; });
}
const apart = (a, b) => a.reduce((s, v, i) => s + (v - b[i]) ** 2, 0), mean = l => l[0].map((_, i) => l.reduce((s, r) => s + r[i], 0) / l.length);

function cut(rows) {
  // what changes from bar to bar inside a loop is no border: four bars against the next four
  const n = rows.length, news = b => { const r = Math.min(4, b, n - b); return Math.sqrt(apart(mean(rows.slice(b - r, b)), mean(rows.slice(b, b + r)))) * (r < 4 ? 0.8 : 1); }, change = Array.from({ length: n }, (_, b) => b && b < n ? news(b) : 0), usual = [...change].sort((a, b) => a - b)[n >> 1], strong = Math.max(...change) || 1, gain = b => (change[b] - PRICE * usual) / strong;
  const best = [0], from = [0]; for (let b = 1; b <= n; b++) { best[b] = -Infinity; for (let a = Math.max(b - 40, 0); a < b; a++) { const l = b - a, odd = l % 8 === 0 ? 0 : l % 4 === 0 ? 0.03 : l % 2 === 0 ? 0.12 : 0.2, c = best[a] + (b < n ? gain(b) : 0) - 2 * odd - (l < LEAST ? 9 : l < 6 ? 0.1 : l > 16 ? 0.02 * (l - 16) : 0); if (c > best[b]) { best[b] = c; from[b] = a; } } }
  const out = []; for (let b = n; b > 0; b = from[b]) out.unshift([from[b], b]);
  // the last chord ringing out is no section
  if (out.length > 1 && out.at(-1)[1] - out.at(-1)[0] < LEAST) { const [, end] = out.pop(); out.at(-1)[1] = end; } return out;
}

export function sectionsOf(parts, { bpm, bar = 0, per = 4, rate = 44100 }) {
  const n = Object.values(parts)[0].length / 2 / rate, long = per * 60 / bpm, count = Math.floor((n - bar) / long + 0.3); if (count < 8) return [];
  const spans = Array.from({ length: count }, (_, b) => [bar + b * long, bar + (b + 1) * long]), of = bars(parts, spans, rate), rows = of.map(r => [...r.full, ...r.tone.map(v => v * 1.5)]), list = cut(rows).map(([a, b]) => ({ a, b, tone: mean(of.slice(a, b).map(r => r.tone)), full: mean(of.slice(a, b).map(r => r.full)) }));
  for (const s of list) s.power = of.slice(s.a, s.b).reduce((x, r) => x + r.power, 0) / (s.b - s.a); const kinds = [], unlike = (x, y) => 3 * apart(x.tone, y.tone) + apart(x.full, y.full), pairs = list.flatMap((x, i) => list.slice(i + 1).map(y => unlike(x, y))).sort((x, y) => x - y), usual = pairs[pairs.length >> 1] || 0; for (const s of list) { const same = kinds.find(k => unlike(k[0], s) < SAME * usual); if (same) { same.push(s); s.kind = kinds.indexOf(same); } else { kinds.push([s]); s.kind = kinds.length - 1; } }
  if (list.length < 2) return [];
  const weight = k => k.reduce((s, x) => s + x.power, 0) / k.length + (k.length > 1 ? 0.35 : 0), hook = kinds.indexOf([...kinds].sort((a, b) => weight(b) - weight(a))[0]), met = {}, letters = [], letter = k => { if (!letters.includes(k)) letters.push(k); const same = met[`letter ${k}`] = (met[`letter ${k}`] || 0) + 1; return `Part ${String.fromCharCode(65 + letters.indexOf(k) % 26)}${same > 1 ? ` ${same}` : ''}`; };
  return list.map((s, i) => { const kind = i === 0 && s.kind !== hook ? 'intro' : i === list.length - 1 && list.length > 2 && s.kind !== hook ? 'outro' : s.kind === hook ? 'hook' : 'part'; met[kind] = (met[kind] || 0) + 1; return { at: bar + s.a * long, to: bar + s.b * long, kind, name: kind === 'intro' || kind === 'outro' ? NAMES[kind] : kind === 'hook' ? `${NAMES.hook} ${met.hook}` : letter(s.kind) }; });
}
