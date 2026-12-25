import { BANDS, EDGES, LOUD, LOWS, MIDDLES, bandOf, course, db, loudness } from './ear.js';
import { voicesOf } from './kin.js';

export const between = (a, b) => Float64Array.from({ length: BANDS }, (_, k) => Math.max(0, Math.min(1, Math.log(Math.min(b, EDGES[k + 1]) / Math.max(a, EDGES[k])) / Math.log(EDGES[k + 1] / EDGES[k]))));
const ZONES = { rumble: between(20, 36), low: between(36, 250), mud: between(220, 520), body: between(520, 2500), warm: between(250, 2500), lead: between(300, 5000), bite: between(2500, 6000), air: between(6000, 16200), top: between(2500, 16200) };
const dot = (zone, x) => { let s = 0; for (let k = 0; k < BANDS; k++) s += zone[k] * x[k]; return s; }, whole = x => x.reduce((a, b) => a + b, 0), WIDE = Float64Array.from({ length: BANDS }, (_, k) => k < LOWS ? 0.5 : 1);
export const quantile = (l, q) => l.length ? [...l].sort((a, b) => a - b)[Math.min(Math.floor(l.length * q), l.length - 1)] : 0;
const FLOOR = 1e-5, known = new WeakMap();

export function measure(h, p, f) {
  const was = known.get(h); if (was) return was; const n = h.mix.frames, N = n * BANDS, ids = Object.keys(h.tracks), all = new Float64Array(N), gain = h.out ** 2, m = { tracks: {}, voices: new Set(voicesOf(p)) }; for (const id of ids) { const t = h.tracks[id]; if (t.peak > 1e-5) for (let i = 0; i < N; i++) all[i] += t.ll[i] + t.rr[i]; }
  let sum = 0; for (let i = 0; i < N; i++) sum += all[i]; const eps = Math.max(sum / n * FLOOR, 1e-12), over = new Float64Array(n); for (let q = 0; q < n; q++) for (let k = 0, o = q * BANDS; k < BANDS; k++) over[q] += all[o + k] * LOUD[k];
  let press = 0, hard = 0, hot = 0; for (const v of h.tops) if (v > 0.99) { const d = 20 * Math.log10(v / 0.99); press += d; hot++; if (d > 3) hard++; } m.squeeze = { mean: press / h.tops.length, hot: hot / h.tops.length, hard: hard / h.tops.length };
  m.loud = loudness(over) + db(gain) - m.squeeze.mean;
  for (const id of ids) {
    const t = h.tracks[id], c = course(t), loud = loudness(c), here = [], use = []; const x = m.tracks[id] = { loud, clear: 0, frames: 0, sum: new Float64Array(BANDS), left: 0, right: 0, both: 0 }; if (loud < -60) { x.silent = true; continue; }
    for (let q = 0; q < n; q++) { const o = q * BANDS; for (let k = 0; k < BANDS; k++) { x.sum[k] += (t.ll[o + k] + t.rr[o + k]) / n; x.left += t.ll[o + k] * LOUD[k]; x.right += t.rr[o + k] * LOUD[k]; x.both += t.lr[o + k] * LOUD[k]; } if (db(c[q]) < loud - 15) continue; use.push(q); let d = 0; for (let k = 5; k < 36; k++) { const a = t.ll[o + k] + t.rr[o + k]; d += WIDE[k] * Math.log2(1 + a / (Math.max(all[o + k] - a, 0) + eps)); } here.push(d); }
    x.clear = quantile(here, 0.8); x.frames = use.length; x.use = use;
  }
  const top = Math.max(...ids.map(id => m.tracks[id].loud)); for (const id of ids) m.tracks[id].under = m.tracks[id].loud - top;
  const lead = m.lead = leadOf(h, m, f, all, eps), full = new Float64Array(BANDS), around = new Float64Array(BANDS); for (const id of ids) for (let k = 0; k < BANDS; k++) { full[k] += m.tracks[id].sum[k]; if (id !== lead?.track && !(lead && m.voices.has(lead.track) && m.voices.has(id))) around[k] += m.tracks[id].sum[k]; }
  const A = Math.max(whole(full), 1e-12), B = Math.max(whole(around), 1e-12); m.sum = full; m.tone = Object.fromEntries(Object.keys(ZONES).map(z => [z, dot(ZONES[z], full) / A])); m.tone.mudAround = dot(ZONES.mud, around) / B; m.tone.mudBody = db(dot(ZONES.mud, around) / Math.max(dot(ZONES.body, around), 1e-12)); m.tone.bright = dot(ZONES.top, full) / Math.max(dot(ZONES.warm, full), 1e-12); m.tone.around = B / A;
  // What one hears, and so what a recording of the song measures. LIMIT goes by the instruments themselves.
  const out = full.map((v, k) => v * (h.leaves?.[k] ?? 1)), C = Math.max(whole(out), 1e-12); m.out = Object.fromEntries(Object.keys(ZONES).map(z => [z, dot(ZONES[z], out) / C])); m.out.bright = m.tone.bright;
  let l = 0, r = 0, x = 0; for (const id of ids) { const t = m.tracks[id]; l += t.left; r += t.right; x += t.both; } m.sides = { lean: db(l / Math.max(r, 1e-12)), wide: db((l + r + 2 * x) / Math.max(l + r - 2 * x, 1e-9)) };
  m.clash = clash(h, p, f, all, eps); known.set(h, m); return m;
}

function leadOf(h, m, f, all, eps) {
  const plays = role => f.tracks.filter(t => t.part === role && m.tracks[t.id] && !m.tracks[t.id].silent && !t.mute && m.tracks[t.id].frames > 8).sort((a, b) => m.tracks[b.id].frames - m.tracks[a.id].frames)[0], who = plays('vocal') || plays('lead'); if (!who) return null;
  const crowd = (m.voices.has(who.id) ? [...m.voices] : [who.id]).filter(id => h.tracks[id] && m.tracks[id]).map(id => h.tracks[id]), power = o => { let a = 0; for (const t of crowd) a += t.ll[o] + t.rr[o]; return a; }, { use } = m.tracks[who.id], z = ZONES.lead, own = new Float64Array(BANDS), rest = new Float64Array(BANDS), bits = []; for (const q of use) { let d = 0; for (let k = LOWS, o = q * BANDS + k; k < BANDS; k++, o++) if (z[k]) { const a = power(o), b = Math.max(all[o] - a, 0); own[k] += a; rest[k] += b; d += z[k] * Math.log2(1 + a / (b + eps)); } bits.push(d); }
  const loss = k => z[k] * LOUD[k] * own[k] * rest[k] / (own[k] + rest[k] + 1e-12); let at = LOWS; for (let k = LOWS; k < BANDS; k++) if (loss(k) > loss(at)) at = k;
  const cover = {}; for (const id in h.tracks) if (id !== who.id && !(m.voices.has(who.id) && m.voices.has(id)) && !m.tracks[id].silent) { const x = h.tracks[id]; let s = 0; for (const q of use) for (let k = LOWS, o = q * BANDS + k; k < BANDS; k++, o++) s += z[k] * LOUD[k] * (x.ll[o] + x.rr[o]); cover[id] = s; }
  return { track: who.id, margin: db(dot(z, own) / Math.max(dot(z, rest), 1e-12)), clear: quantile(bits, 0.5), at, against: Object.keys(cover).sort((a, b) => cover[b] - cover[a]), dark: db(dot(between(1000, 5000), own) / Math.max(dot(between(300, 1000), own), 1e-12)) };
}

function clash(h, p, f, all, eps) {
  if (!h.kick || h.hits.length < 3) return null; const K = h.kick, low = 16, foes = f.tracks.filter(t => h.tracks[t.id] && t.id !== h.kickOf && !t.mute && t.kind !== 'drums'); let best = null;
  for (const t of foes) {
    const b = h.tracks[t.id]; if (b.peak < 1e-4) continue; const left = [], free = [], kick = new Float64Array(BANDS), bass = new Float64Array(BANDS); for (const q of h.hits) { let l = 0, r = 0; for (let k = 3, o = q * BANDS + k; k < low; k++, o++) { const a = K.ll[o] + K.rr[o], u = b.ll[o] + b.rr[o], rest = Math.max(all[o] - a, 0); kick[k] += a; bass[k] += u; l += Math.log2(1 + a / (u + eps)) / 2; r += Math.log2(1 + a / (Math.max(rest - u, 0) + eps)) / 2; } left.push(l); free.push(r); }
    const x = { bass: t.id, left: quantile(left, 0.5), free: quantile(free, 0.5), hits: h.hits.length }; if (best && x.free - x.left <= best.free - best.left) continue;
    const both = k => Math.min(kick[k], bass[k]); let at = 3; for (let k = 3; k < low; k++) if (both(k) > both(at)) at = k; const [a, c, e] = [at - 1, at, at + 1].map(k => db(both(k))), bend = a - 2 * c + e, off = at > 3 && at < low - 1 && bend < 0 ? Math.max(-0.5, Math.min(0.5, (a - e) / (2 * bend))) : 0;
    best = { ...x, hz: Math.round(MIDDLES[at] * 2 ** (off / 6)), over: db(bass[at] / Math.max(kick[at], 1e-12)) };
  }
  return best;
}
export { MIDDLES, ZONES, dot };
export const inZone = (m, zone) => {
  const z = ZONES[zone], sum = dot(z, m.sum), one = m.lead && m.voices.has(m.lead.track) ? m.lead.track : [...m.voices].find(id => m.tracks[id] && !m.tracks[id].silent), sums = new Map();
  for (const [id, t] of Object.entries(m.tracks)) { if (t.silent) continue; const to = m.voices.has(id) ? one : id, had = sums.get(to); sums.set(to, had ? had.map((v, k) => v + t.sum[k]) : t.sum); }
  return [...sums].map(([id, s]) => { let at = 0; for (let k = 0; k < BANDS; k++) if (z[k] * s[k] > z[at] * s[at]) at = k; return { id, share: dot(z, s) / Math.max(sum, 1e-12), hz: Math.round(MIDDLES[at]) }; }).sort((a, b) => b.share - a.share);
};
export { bandOf };
