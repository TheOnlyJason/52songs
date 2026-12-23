import * as M from '../model.js';
import * as V from './voice.js';

const r4 = x => Math.round(x * 1e4) / 1e4 || 0, clamp = (v, a, b) => Math.min(Math.max(v, a), b), SHORT = 0.06, GAP = 0.02, NEAR = 0.12;
export const at = n => n.at ?? n.a, len = n => n.len ?? n.b - n.a, end = n => at(n) + len(n), pitch = n => n.to ?? n.n;
/** With at most a consonant between them: when one of the two moves, the other one gives way and the consonant stays as long as it is */
const tied = (n, m) => Boolean(n && m) && m.a - n.b < NEAR, gap = (n, m) => at(m) - end(n), put = (n, t, l) => { const { at: _, len: __, ...o } = n; return Math.abs(t - n.a) < 1e-4 && Math.abs(l - (n.b - n.a)) < 1e-4 ? o : { ...o, at: r4(t), len: r4(l) }; };
export const plain = n => at(n) === n.a && len(n) === n.b - n.a && Math.abs(pitch(n) - n.n) < 1e-4 && (n.vib ?? 1) === 1 && !n.flat;
export const sung = ({ a, b, n }) => ({ a, b, n });

const FIELDS = ['a', 'b', 'n', 'to', 'at', 'len', 'vib', 'flat', 'glide', 'm'];
export const pack = l => l.map(n => { const o = FIELDS.map(k => n[k] ?? null); while (o.at(-1) === null) o.pop(); return o; });
export const unpack = l => l.map(o => Object.fromEntries(FIELDS.map((k, i) => [k, o[i]]).filter(q => q[1] !== null && q[1] !== undefined)));

/** Which semitones belong to the key, seen from the singer: someone who sings alone may be a little flat all the way through, and is then measured by their own tuning */
export function drift(notes, pcs) {
  let best = 0, least = Infinity, w = 0; for (const n of notes) w += n.b - n.a; if (notes.length < 6) return 0;
  for (let o = -0.45; o <= 0.451; o += 0.05) { let s = 0; for (const n of notes) s += (n.b - n.a) * Math.min(Math.abs(nearest(n.n - o, pcs) - n.n + o), 1) ** 2; s = s / w + 0.12 * o * o; if (s < least - 1e-9) { least = s; best = o; } }
  return Math.abs(best) < 0.12 ? 0 : best;
}
export function nearest(n, pcs) { let best = Math.round(n), d = 99; for (let k = Math.round(n) - 3; k <= Math.round(n) + 3; k++) if (pcs.has(((k % 12) + 12) % 12) && Math.abs(k - n) < d) { d = Math.abs(k - n); best = k; } return best; }
/** x: 0 as sung, 0.5 every note right and everything inside it as sung, 1 a machine */
export const manner = x => { const hard = clamp(x * 2 - 1, 0, 1); return { pull: clamp(x * 2, 0, 1), flat: r4(hard), vib: r4(1 - hard), glide: r4(0.06 - 0.05 * hard) }; };
export function fix(notes, pcs, x, only) {
  const o = drift(notes, pcs), { pull, flat, vib, glide } = manner(x); return notes.map((n, i) => { if (only?.size && !only.has(i)) return n; const { to, vib: _, flat: __, glide: ___, ...q } = n, goal = n.m ? only?.size ? nearest(pitch(n), pcs) : pitch(n) : n.n + (nearest(n.n - o, pcs) - n.n) * pull; return { ...q, ...(Math.abs(goal - n.n) > 1e-4 ? { to: r4(goal) } : {}), ...(flat ? { flat, vib, glide } : {}) }; });
}
/** `steps` higher; whole: arriving on a semitone */
export const lift = (notes, which, steps, whole) => notes.map((n, i) => { if (!which.has(i)) return n; const to = pitch(n) + steps; return { ...n, to: r4(whole ? Math.round(to) : to), m: 1 }; });
/** as it was sung; its place too, where the neighbours leave it that room */
export const back = (notes, which) => notes.map((n, i) => {
  if (!which.has(i)) return n; const free = m => !m || which.has(notes.indexOf(m)), p = notes[i - 1], q = notes[i + 1], left = free(p) || (tied(p, n) ? Math.abs(end(p) - p.b) < 1e-3 : end(p) < n.a), right = free(q) || (tied(n, q) ? Math.abs(at(q) - q.a) < 1e-3 : at(q) > n.b); return left && right ? sung(n) : put(sung(n), at(n), len(n));
});

/** how far the chosen notes can go in time before they meet others */
export function room(notes, which) {
  let lo = -Infinity, hi = Infinity; notes.forEach((n, i) => { if (!which.has(i)) return; const p = notes[i - 1], q = notes[i + 1];
    if (!which.has(i - 1)) lo = Math.max(lo, p ? (tied(p, n) ? at(p) + SHORT + gap(p, n) : end(p) + GAP) - at(n) : -at(n)); if (q && !which.has(i + 1)) hi = Math.min(hi, (tied(n, q) ? end(q) - SHORT - gap(n, q) : at(q) - GAP) - end(n)); }); return [Math.min(lo, 0), Math.max(hi, 0)];
}
export function move(notes, which, dt, dur = Infinity) {
  const [lo, hi] = room(notes, which), last = Math.max(...[...which].map(i => end(notes[i]))), d = clamp(dt, lo, Math.min(hi, Math.max(dur - last, 0))); if (Math.abs(d) < 1e-4) return notes;
  return notes.map((n, i) => { let a = at(n), b = end(n); if (which.has(i)) { a += d; b += d; } else { if (which.has(i - 1) && tied(notes[i - 1], n)) a += d; if (which.has(i + 1) && tied(n, notes[i + 1])) b += d; } return a === at(n) && b === end(n) ? n : put(n, a, b - a); });
}
export function edge(notes, i, side, t, dur = Infinity) {
  const n = notes[i], p = notes[i - 1], q = notes[i + 1], out = [...notes];
  if (side === 'l') { const x = clamp(t, p ? tied(p, n) ? at(p) + SHORT + gap(p, n) : end(p) + GAP : 0, end(n) - SHORT); out[i] = put(n, x, end(n) - x); if (tied(p, n)) out[i - 1] = put(p, at(p), x - gap(p, n) - at(p)); }
  else { const x = clamp(t, at(n) + SHORT, q ? tied(n, q) ? end(q) - SHORT - gap(n, q) : at(q) - GAP : dur); out[i] = put(n, at(n), x - at(n)); if (tied(n, q)) { const a = x + gap(n, q); out[i + 1] = put(q, a, end(q) - a); } }
  return out;
}
/** note beginnings to the grid. where(seconds) -> seconds of the nearest line; how: 0..1 of the way */
export function lineUp(notes, where, how, only) {
  const starts = notes.map((n, i) => only?.size && !only.has(i) ? at(n) : at(n) + (where(at(n)) - at(n)) * how); let free = 0;
  const go = notes.map((n, i) => { const t = Math.max(starts[i], free); free = t + SHORT + (notes[i + 1] ? tied(n, notes[i + 1]) ? gap(n, notes[i + 1]) : GAP : 0); return t; });
  return notes.map((n, i) => { const q = notes[i + 1], stop = q ? go[i + 1] - (tied(n, q) ? gap(n, q) : GAP) : Infinity, e = tied(n, q) ? stop : Math.min(go[i] + len(n), stop); return put(n, go[i], Math.max(e - go[i], SHORT)); });
}
export function cut(notes, i, t, tr) {
  const n = notes[i], x = n.a + (t - at(n)) / len(n) * (n.b - n.a); if (!n || t - at(n) < SHORT || end(n) - t < SHORT || x - n.a < 0.04 || n.b - x < 0.04) return notes; const up = pitch(n) - n.n;
  const part = (a, b, t0, t1) => { const m = r4(V.centre(tr, a, b)) || n.n; return put({ ...n, a: r4(a), b: r4(b), n: m, ...(up ? { to: r4(m + up) } : {}) }, t0, t1 - t0); }; return [...notes.slice(0, i), part(n.a, x, at(n), t), part(x, n.b, t, end(n)), ...notes.slice(i + 1)];
}
export const joins = (notes, i) => Boolean(notes[i] && notes[i + 1]) && notes[i + 1].a - notes[i].b < NEAR;
export function join(notes, i, tr) {
  if (!joins(notes, i)) return notes; const n = notes[i], q = notes[i + 1], m = r4(V.centre(tr, n.a, q.b)) || n.n, up = pitch(n) - n.n; return [...notes.slice(0, i), put({ ...n, b: q.b, n: m, ...(up ? { to: r4(m + up) } : {}) }, at(n), end(q) - at(n)), ...notes.slice(i + 2)];
}
/** seconds of the recording to seconds of the new one; k: all of it so much longer */
export function mapOf(notes, dur, k = 1) {
  const m = [[0, 0]], add = (a, t) => { const l = m.at(-1); if (a > l[0] + 1e-5 && t > l[1] + 1e-5) m.push([a, t]); }; if (k === 1 && notes.every(n => n.at === undefined)) return null; for (const n of notes) { add(n.a, at(n)); add(n.b, end(n)); } add(dur, Math.max(dur * k, m.at(-1)[1] + 0.001)); return m;
}
export const stretched = (notes, by) => notes.map(n => put(n, at(n) * by, len(n) * by));

/** the recording `src` of the song is now this one, made from `of`: {src, dur, notes, k?, x?, g?}; without `of` it is the recording itself again */
export function swap(p, src, sound, of) {
  const name = M.used(p).get(src), old = name && p.samples[name]; if (!old) return p; let q = sound.src === src ? p : M.swapSound(p, src, sound.src, sound.dur); const now = M.used(q).get(sound.src), { of: was, ...rest } = q.samples[now];
  q = { ...q, samples: { ...q.samples, [now]: { ...rest, dur: sound.dur, ...(of ? { of } : {}) } } }; const loud = (of?.g || 1) / (was?.g || 1), by = sound.dur / old.dur, y = `*${now}`; if (Math.abs(loud - 1) > 1e-6) q = { ...q, tracks: q.tracks.map(t => t.kind === 'audio' && t.voices.some(v => v.layers[0].y === y) ? { ...t, voices: t.voices.map(v => v.layers[0].y === y ? { ...v, layers: v.layers.map(l => ({ ...l, amp: r4(l.amp * loud) })) } : v) } : t) };
  if (now !== name) { const { [name]: _, ...samples } = q.samples; q = { ...q, samples }; } if (Math.abs(by - 1) < 1e-4) return q; const T = new Map(q.tracks.map(t => [t.id, t])), ids = new Set(q.patterns.filter(o => T.get(o.track).kind === 'audio' && o.notes.some(n => T.get(o.track).voices[n.x || 0].layers[0].y === y)).map(o => o.id)), far = x => M.round(x * by);
  return { ...q, patterns: q.patterns.map(o => ids.has(o.id) ? { ...o, len: far(o.len), notes: o.notes.map(n => ({ ...n, l: far(n.l) })) } : o), clips: q.clips.map(c => { if (!ids.has(c.p)) return c; const n = { ...c, len: far(c.len) }; for (const f of ['off', 'fi', 'fo', 'fa', 'fz']) if (c[f]) n[f] = far(c[f]); if (c.tk) n.tk = { ...c.tk, at: c.tk.at.map(far) }; return n; }) };
}
