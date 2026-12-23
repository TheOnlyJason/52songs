// What can be measured of a stretch of the song, as short text for Claude: how loud each instrument is and where in the spectrum it sits, whether the tune comes through, how two places differ. Works on what renderParts() gives (render.js); pure.
import { db, fft, peak } from '../dsp.js';
import { index } from '../model.js';

const EDGES = [20, 120, 300, 800, 2500, 5000, 20000], NAMES = ['below 120 Hz', '120-300', '300-800', '800-2500', '2.5-5 kHz', 'above 5 kHz'], N = 4096, r = x => (Math.round(x * 10) / 10).toString(), pause = () => new Promise(ok => setTimeout(ok));
/** power per frame and band of a stereo sound: frames x 6 numbers; left and right in one transform */
function bands([l, rt], rate, end) {
  const w = Float64Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N)), count = Math.max(Math.floor((Math.min(l.length, end) - N) / N) + 1, 1), out = new Float64Array(count * 6), cut = EDGES.map(f => Math.min(Math.round(f * N / rate), N / 2)), re = new Float64Array(N), im = new Float64Array(N);
  for (let f = 0; f < count; f++) { for (let i = 0; i < N; i++) { re[i] = (l[f * N + i] || 0) * w[i]; im[i] = (rt[f * N + i] || 0) * w[i]; } fft(re, im); for (let b = 0; b < 6; b++) { let s = 0; for (let k = cut[b]; k < cut[b + 1]; k++) { const j = N - k; s += re[k] * re[k] + im[k] * im[k] + re[j] * re[j] + im[j] * im[j]; } out[f * 6 + b] = s / (N * N * 0.375) / 2; } }
  return out;
}
const total = b => { const s = new Float64Array(6); for (let i = 0; i < b.length; i++) s[i % 6] += b[i]; return s.map(x => x / (b.length / 6)); }, sum = l => l.reduce((a, x) => a + x, 0), clear = (b, f) => b[f * 6 + 2] + b[f * 6 + 3] + b[f * 6 + 4];
/** {all: level of the mix (dB), peak, share: per cent per band, tracks: [{id, level, rel: dB against all instruments together, share, over: dB of a tune against all others in 300 Hz-5 kHz while it plays}]} */
export async function measure(p, parts) {
  const secs = (parts.to - parts.from) * 60 / p.bpm, end = Math.round(secs * parts.rate), mix = total(bands(parts.mix, parts.rate, end)), all = sum(mix), own = new Map(); for (const id in parts.tracks) { own.set(id, bands(parts.tracks[id], parts.rate, end)); await pause(); }
  const share = t => { const s = sum(t); return [...t].map(x => Math.round(100 * x / Math.max(s, 1e-14))); }, tracks = []; for (const t of p.tracks) {
    const b = own.get(t.id); if (!b) continue; const m = total(b), s = sum(m); if (s < 1e-9) continue; const e = { id: t.id, level: db(s), sum: s, share: share(m) };
    if (['vocal', 'lead', 'backing'].includes(t.role)) { let mine = 0, others = 0, top = 0; const n = b.length / 6; for (let f = 0; f < n; f++) top = Math.max(top, clear(b, f)); for (let f = 0; f < n; f++) if (clear(b, f) > top * 0.03) { mine += clear(b, f); for (const [id, o] of own) if (id !== t.id) others += clear(o, f); } e.over = db(mine / Math.max(others, 1e-14)); }
    tracks.push(e);
  }
  const together = sum(tracks.map(t => t.sum)); for (const t of tracks) t.rel = db(t.sum / Math.max(together, 1e-14));   // the mix itself is no measure for them: it has been through the effects and the level of the whole song
  return { all: db(all), peak: 20 * Math.log10(Math.max(peak(parts.mix[0]), peak(parts.mix[1]), 1e-6)), share: share(mix), tracks };
}
const spread = s => s.map((x, i) => [x, NAMES[i]]).filter(([x]) => x >= 12).map(([x, n]) => `${x} % ${n}`).join(', ');
/** one or two measured places as lines; what: their names */
export function told(p, list, what) {
  const x = index(p), out = []; list.forEach((m, k) => {
    out.push(`${what[k]}: ${r(m.all)} dB on average, peaks ${r(m.peak)} dB; energy ${m.share.map((s, i) => `${s} % ${NAMES[i]}`).join(', ')}`);
    if (!k) for (const t of [...m.tracks].sort((a, b) => b.rel - a.rel)) out.push(`- ${x.tracks.get(t.id).name}: ${r(t.rel)} dB against all instruments together${t.over === undefined ? '' : `, ${t.over > 0 ? '+' : ''}${r(t.over)} dB against all others between 300 Hz and 5 kHz while it plays`}; ${spread(t.share)}`);
    else { const [a] = list, d = p.tracks.flatMap(t => { const u = a.tracks.find(q => q.id === t.id), v = m.tracks.find(q => q.id === t.id); return !u && !v ? [] : !u ? [`${t.name} only here`] : !v ? [`${t.name} silent here`] : Math.abs(v.level - u.level) >= 1.5 ? [`${t.name} ${v.level > u.level ? '+' : ''}${r(v.level - u.level)} dB`] : []; }); out.push(`  against ${what[0]}: ${r(m.all - a.all)} dB as a whole${d.length ? `; ${d.join(', ')}` : ''}`); for (const t of m.tracks) if (t.over !== undefined) out.push(`  ${x.tracks.get(t.id).name}: ${t.over > 0 ? '+' : ''}${r(t.over)} dB against all others between 300 Hz and 5 kHz`); }
  });
  return out.join('\n');
}
