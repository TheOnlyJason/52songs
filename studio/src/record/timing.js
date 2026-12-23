// When something sounded: pure functions on samples. They find where a beat lies in what was heard, and how long sound is on its way
// from the page to the loudspeaker, through the air and the microphone, and back.
import { fft } from '../dsp.js';

/** Short, almost silent marks (about -80 dB) are played into silence at known times, so that one knows where a time of the engine lies among the samples. The engine starts sounds in steps of 128 samples: marks at uneven distances narrow it down.
 *  x: what the engine played, times: seconds of the marks counted from the first, rate. The index where a sound for time 0 begins, on the average of the steps, or null */
export function marksAt(x, times, rate, step = 128) {
  const on = []; let quiet = 0; const end = x.length;
  for (let i = 0; i < end; i++) { if (Math.abs(x[i]) > 1.5e-5) { if (quiet > 60 || !on.length) on.push(i); quiet = 0; } else quiet++; }
  if (on.length < 3) return null; let best = null;
  for (let skip = 0; skip <= Math.max(on.length - 3, 0) && skip < 6; skip++) {   // marks can be missing at the front
    for (let lost = 0; lost < 3; lost++) {
      let lo = Infinity, hi = -Infinity, n = 0; const found = on.slice(skip, skip + times.length - lost); found.forEach((f, k) => { const t = times[k + lost] * rate; lo = Math.min(lo, f - t); hi = Math.max(hi, f - t); n++; });
      if (n >= 3 && hi - lo <= step + 1 && (!best || n > best.n)) best = { n, at: (lo + hi) / 2 };
    }
  }
  return best?.at ?? null;
}

/** where sharp sounds begin: [{at: index, level}]; apart: seconds that lie at least between two */
export function onsets(x, rate, apart = 0.12) {
  const hop = Math.round(rate / 1000), n = Math.floor(x.length / hop), e = new Float32Array(n); for (let i = 0, k = 0; i < n; i++) { let s = 0, last = i ? x[i * hop - 1] : 0; for (const to = k + hop; k < to; k++) { const d = x[k] - last; last = x[k]; s += d * d; } e[i] = Math.sqrt(s / hop); }
  const sorted = Float32Array.from(e).sort(), floor = sorted[Math.floor(n * 0.5)] || 0, top = sorted[Math.max(n - 4, 0)] || 0, need = Math.max(floor * 6, top * 0.04, 1e-4), out = []; let i = 0;
  while (i < n) { if (e[i] < need) { i++; continue; } let p = i; for (let k = i; k < Math.min(i + 30, n); k++) if (e[k] > e[p]) p = k; const half = e[p] * 0.25; let b = p; while (b > 0 && b > i - 15 && e[b - 1] > half) b--; let k = Math.max(b * hop - hop, 0); let m = 0; for (let q = k; q < Math.min((p + 1) * hop, x.length); q++) m = Math.max(m, Math.abs(x[q])); while (k < x.length && Math.abs(x[k]) < m * 0.2) k++; out.push({ at: k, level: e[p] }); i = b + Math.round(apart * 1000); }
  return out;
}
const median = l => { const s = [...l].sort((a, b) => a - b), n = s.length; return n ? n % 2 ? s[n >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2 : NaN; };
/** The test: clicks were played at `beats` (indexes), x is what the microphone heard. {kind: 'clicks' (heard straight from the loudspeaker) | 'claps' | 'unclear' | 'nothing', ms, spread, n} */
export function roundTrip(x, beats, rate, { longest = 0.6 } = {}) {
  const gap = beats.length > 1 ? (beats.at(-1) - beats[0]) / (beats.length - 1) : rate, all = onsets(x, rate), top = Math.max(0, ...all.map(o => o.level)); if (!all.length || top < 3e-4) return { kind: 'nothing', n: 0 };
  // clicks of the page itself: always the same time after each beat. Tried first, because claps and clicks may both be heard
  const lags = beats.flatMap(b => all.filter(o => o.at >= b && o.at < b + Math.min(longest * rate, gap)).map(o => ({ b, lag: (o.at - b) / rate * 1000, level: o.level }))); let best = { n: 0 };
  for (const { lag } of lags) { const near = lags.filter(l => Math.abs(l.lag - lag) < 1.6), n = new Set(near.map(l => l.b)).size; if (n > best.n || (n === best.n && lag < best.lag)) best = { n, lag, near }; }
  if (best.n >= Math.max(5, beats.length * 0.7)) { const ms = median(best.near.map(l => l.lag)); return { kind: 'clicks', ms, spread: Math.max(...best.near.map(l => Math.abs(l.lag - ms))), n: best.n }; }
  // claps: the loudest sound around each beat, also a little before it
  const claps = beats.map(b => all.filter(o => o.at > b - 0.15 * rate && o.at < b + Math.min(longest * rate, gap - 0.15 * rate)).sort((a, c) => c.level - a.level)[0]).map((o, i) => o && (o.at - beats[i]) / rate * 1000).filter(v => v !== undefined); if (claps.length < Math.max(4, beats.length / 2)) return { kind: 'unclear', n: claps.length };
  const ms = median(claps), spread = median(claps.map(c => Math.abs(c - ms))); return spread < 45 ? { kind: 'claps', ms, spread, n: claps.length } : { kind: 'unclear', ms, spread, n: claps.length };
}

/** Is `song` in `mic`, and how much later? {lag: seconds, sure: how far the peak stands out (over 12: certain), share: how much of the microphone's sound it is, 0..1}. Looks at one stretch of at most `secs` seconds, the one where the song is loudest */
export function leak(mic, song, rate, { secs = 12, longest = 0.8 } = {}) {
  const by = Math.max(Math.round(rate / 11025), 1), r = rate / by, take = (x, a, n) => { const o = new Float64Array(n); for (let i = 0; i < n; i++) { let s = 0; for (let k = 0; k < by; k++) s += x[a + i * by + k] || 0; o[i] = s / by; } return o; };
  const len = Math.min(Math.floor(Math.min(mic.length, song.length) / by), Math.floor(secs * r)); if (len < r) return { lag: 0, sure: 0, share: 0 };
  let from = 0, loud = -1; for (let a = 0; a + len * by <= Math.min(mic.length, song.length); a += Math.round(rate)) { let s = 0; for (let i = a; i < a + len * by; i += 37) s += song[i] * song[i]; if (s > loud) { loud = s; from = a; } }
  let size = 1; while (size < len + longest * r + 1) size *= 2; const a = take(mic, from, len), b = take(song, from, len), high = x => { for (let i = x.length - 1; i > 0; i--) x[i] -= 0.95 * x[i - 1]; x[0] = 0; }; high(a); high(b);
  const ar = new Float64Array(size), ai = new Float64Array(size), br = new Float64Array(size), bi = new Float64Array(size); ar.set(a); br.set(b); fft(ar, ai); fft(br, bi);
  let ea = 0, eb = 0; for (const v of a) ea += v * v; for (const v of b) eb += v * v; if (ea < 1e-9 * len || eb < 1e-9 * len) return { lag: 0, sure: 0, share: 0 };
  const pr = new Float64Array(size), pi = new Float64Array(size), cr = new Float64Array(size), ci = new Float64Array(size); let mean = 0; for (let i = 0; i < size; i++) mean += Math.hypot(ar[i] * br[i] + ai[i] * bi[i], ai[i] * br[i] - ar[i] * bi[i]); mean /= size;
  for (let i = 0; i < size; i++) { const x = ar[i] * br[i] + ai[i] * bi[i], y = ai[i] * br[i] - ar[i] * bi[i], m = Math.hypot(x, y) + mean * 0.05; pr[i] = x / m; pi[i] = -y / m; cr[i] = x; ci[i] = -y; }   // the conjugate through the same transform is the way back
  fft(pr, pi); fft(cr, ci); const top = Math.ceil(longest * r); let p = 0, sum = 0; for (let i = 0; i < top; i++) { if (pr[i] > pr[p]) p = i; sum += pr[i] * pr[i]; } const y0 = pr[p - 1] ?? pr[p], y1 = pr[p], y2 = pr[p + 1], bend = y0 - 2 * y1 + y2, off = bend < 0 ? (y0 - y2) / (2 * bend) : 0;
  const sd = Math.sqrt(Math.max(sum - y0 * y0 - y1 * y1 - y2 * y2, 1e-30) / top), rho = cr[p] / size / Math.sqrt(ea * eb); return { lag: (p + off) / r, sure: y1 / sd, share: Math.min(Math.max(rho, 0), 1) };
}

/** which of two channels has something in it: 'both', 'left', 'right', 'same' */
export function sides(l, r) { if (!r) return 'left'; let a = 0, b = 0, d = 0; for (let i = 0; i < l.length; i++) { a += l[i] * l[i]; b += r[i] * r[i]; d += (l[i] - r[i]) ** 2; } if (d <= 1e-6 * (a + b)) return 'same'; return b < a * 1e-3 ? 'left' : a < b * 1e-3 ? 'right' : 'both'; }
