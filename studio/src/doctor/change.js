// What a change of settings would do to what was heard, worked out in the bands of ear.js without computing the sound again. Pure.
// Level, equaliser, balance and ducking are foretold; drive and compressor are not (the engine measures every fix again anyway).
import { index } from '../model.js';
import { BANDS, EDGES, HOP, LOWS } from './ear.js';
import { hits } from './stretch.js';

const RATE = 44100, TURN = 2 * Math.PI / RATE;
/** |H|² of the engine's filters (studio_strip.py) */
const biquad = (hz, [b0, b1, b2, a0, a1, a2]) => { const c = Math.cos(TURN * hz), s = Math.sin(TURN * hz), c2 = Math.cos(2 * TURN * hz), s2 = Math.sin(2 * TURN * hz); return ((b0 + b1 * c + b2 * c2) ** 2 + (b1 * s + b2 * s2) ** 2) / ((a0 + a1 * c + a2 * c2) ** 2 + (a1 * s + a2 * s2) ** 2); };
const pass = (f, rq, high) => { const w = TURN * f, c = Math.cos(w), al = Math.sin(w) * rq / 2, k = high ? 1 + c : 1 - c; return [k / 2, high ? -k : k, k / 2, 1 + al, -2 * c, 1 - al]; };
const bell = (f, d, q) => { const A = 10 ** (d / 40), w = TURN * f, c = Math.cos(w), al = Math.sin(w) / (2 * Math.max(q, 0.1)); return [1 + al * A, -2 * c, 1 - al * A, 1 + al / A, -2 * c, 1 - al / A]; };
const shelf = (f, d, up) => { const A = 10 ** (d / 40), w = TURN * f, c = Math.cos(w) * (up ? -1 : 1), k = 2 * Math.sqrt(A) * Math.sin(w) / 2 * Math.SQRT2, s = up ? -1 : 1; return [A * (A + 1 - (A - 1) * c + k), s * 2 * A * (A - 1 - (A + 1) * c), A * (A + 1 - (A - 1) * c - k), A + 1 + (A - 1) * c + k, s * -2 * (A - 1 + (A + 1) * c), A + 1 + (A - 1) * c - k]; };
const clip = (x, a, b) => Math.min(Math.max(x, a), b);
/** what a channel's filters let through (power) at a frequency */
export function through(s = {}, hz) {
  let g = 1; if (s.hp > 15) { const f = clip(s.hp, 15, 18000); g *= biquad(hz, pass(f, 0.7654, true)) * biquad(hz, pass(f, 1.8478, true)); } if (s.lp > 15) g *= biquad(hz, pass(clip(s.lp, 60, 19000), 1.4142, false));
  if (s.low?.[1]) g *= biquad(hz, shelf(...s.low, false)); for (const k of 'ab') if (s[k]?.[1]) g *= biquad(hz, bell(s[k][0], s[k][1], s[k][2] ?? 1)); if (s.high?.[1]) g *= biquad(hz, shelf(...s.high, true)); return g;
}
const tone = (a, b) => { if (JSON.stringify(a || {}) === JSON.stringify(b || {})) return null; return Float64Array.from({ length: BANDS }, (_, k) => { let s = 0; for (const x of [0.17, 0.5, 0.83]) { const hz = EDGES[k] * (EDGES[k + 1] / EDGES[k]) ** x; s += through(b, hz) / Math.max(through(a, hz), 1e-6); } return s / 3; }); };
/** how the ducking of a channel moves its level: the power that gets through in every frame, for the low bands (186 ms) and the high ones (93 ms) */
function dips(p, t, s, frames) {
  const by = t.duck && index(p).tracks.get(t.duck.by); if (!by || by.mute) return null; const at = hits(p, by.id, t.duck.row, s.from, s.to), STEP = 0.004, n = Math.ceil((frames * HOP + 8192) / RATE / STEP) + 1, g = new Float32Array(n).fill(1), low = 10 ** (-t.duck.db / 20), hold = t.duck.ms / 4000, back = hold * 3;
  at.forEach((h, i) => { const end = Math.min(at[i + 1] ?? Infinity, h + hold + back + 0.004); for (let k = Math.ceil(h / STEP); k < n && k * STEP < end; k++) { const x = k * STEP - h - 0.004; g[k] = x < hold ? low : low + (1 - low) * (1 - Math.exp(2 * (x - hold) / back)) / (1 - Math.exp(2)); } });
  const over = (f, secs) => { let a = 0, w = 0; const from = f * HOP / RATE; for (let k = Math.ceil(from / STEP); k * STEP < from + secs; k++) { const h = Math.sin(Math.PI * (k * STEP - from) / secs) ** 4; a += (g[k] ?? 1) ** 2 * h; w += h; } return a / w; }; return [Float64Array.from({ length: frames }, (_, f) => over(f, 8192 / RATE)), Float64Array.from({ length: frames }, (_, f) => over(f, 4096 / RATE))];
}
const own = (p, id, s) => { const x = index(p), l = (x.lanes.get(id) || []).filter(c => !c.mute && c.t < s.to - 1e-3 && c.t + c.len > s.from + 1e-3); let w = 0, g = 0; for (const c of l) { const d = Math.min(c.t + c.len, s.to) - Math.max(c.t, s.from); w += d; g += d * (c.g ?? 1); } return w ? g / w : 1; };
const loudOf = (p, t) => t.mute || (p.tracks.some(k => k.solo) && !t.solo) ? 0 : t.vol ?? 1;

/** what would be heard after the change from `a` to `b` (their notes are the same, or an instrument plays them louder or softer in this stretch): a new `heard`, sharing what stays */
export function foretell(heard, a, b) {
  if (a === b) return heard; const A = index(a), tracks = { ...heard.tracks }, frames = heard.mix.frames; let any = false, kick = heard.kick;
  const change = (h, was, now) => {
    const level = (loudOf(b, now) * own(b, now.id, heard) / Math.max(loudOf(a, was) * own(a, was.id, heard), 1e-4)) ** 2, eq = tone(was.strip, now.strip), pan = x => { const w = ((x.pan || 0) + 1) * Math.PI / 4; return [2 * Math.cos(w) ** 2, 2 * Math.sin(w) ** 2]; }, [l0, r0] = pan(was), [l1, r1] = pan(now), L = level * l1 / Math.max(l0, 1e-6), R = level * r1 / Math.max(r0, 1e-6), X = Math.sqrt(L * R), d0 = JSON.stringify(was.duck) !== JSON.stringify(now.duck) && dips(a, was, heard, frames), d1 = JSON.stringify(was.duck) !== JSON.stringify(now.duck) && dips(b, now, heard, frames);
    if (Math.abs(L - 1) < 1e-4 && Math.abs(R - 1) < 1e-4 && !eq && !d0 && !d1) return h; const out = { ...h, ll: new Float32Array(h.ll.length), rr: new Float32Array(h.rr.length), lr: new Float32Array(h.lr.length), peak: h.peak * Math.sqrt(Math.max(L, R)) };
    for (let f = 0; f < frames; f++) for (let k = 0, o = f * BANDS; k < BANDS; k++, o++) { const j = k < LOWS ? 0 : 1, g = (eq ? eq[k] : 1) * (d1 ? d1[j][f] : 1) / (d0 ? d0[j][f] : 1); out.ll[o] = h.ll[o] * g * L; out.rr[o] = h.rr[o] * g * R; out.lr[o] = h.lr[o] * g * X; } return out;
  };
  for (const t of b.tracks) { const was = A.tracks.get(t.id); if (!was || !tracks[t.id]) continue; const n = change(tracks[t.id], was, t); if (n !== tracks[t.id]) { if (heard.kick && heard.kickOf === t.id) kick = change(heard.kick, was, t); tracks[t.id] = n; any = true; } }
  const mv = (b.mix?.vol ?? 1) / (a.mix?.vol ?? 1); if (!any && Math.abs(mv - 1) < 1e-6) return heard;
  const all = x => { const o = new Float64Array(frames); for (const id in x) { const h = x[id]; for (let f = 0; f < frames; f++) { let s = 0; for (let k = f * BANDS; k < (f + 1) * BANDS; k++) s += h.ll[k] + h.rr[k]; o[f] += s; } } return o; }, p0 = all(heard.tracks), p1 = all(tracks);
  return { ...heard, tracks, kick, out: heard.out * mv, tops: heard.tops.map((v, i) => { const f = Math.min(Math.floor((i * 441) / HOP), frames - 1); return v * mv * Math.sqrt(p1[f] / Math.max(p0[f], 1e-12)); }) };
}
