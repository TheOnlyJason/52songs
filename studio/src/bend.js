// The pitch line of a note: slides, bends, vibrato. Pure functions, shared by the compiler, the piano roll, the exports and notes as text.
//
//   note.s = {p: [[at, up, curve?], ...], v: [from, depth, rate, grow]}      either part may be missing
//     p   points of the line: `at` beats after the start of the note, `up` semitones from the note's own pitch. Before the first point the line is as high as
//         that point, behind the last one it stays. `curve` says how the line gets to this point: missing = smooth (slow, fast, slow), 0 = straight,
//         above 0 = late (most of the way at the end), below 0 = early
//     v   vibrato: begins `from` beats after the start, `depth` semitones up and down, `rate` times a second, fully there `grow` beats later
//
// A note with a line follows it instead of the pitch changes its sound was composed with (voice.layers[].c with `dn`).
const EPS = 1e-4, R = (x, k = 1e4) => { const r = Math.round(x * k) / k; return r === 0 ? 0 : r; };
export const FAR = 48;       // semitones a line may go away from its note
export const MOST = 64;      // points in one line
const TINY = 0.01;           // beats: two points are at least this far apart

/** how far a line is on its way (0..1) from one point to the next */
export function ease(x, curve) {
  if (x <= 0) return 0; if (x >= 1) return 1; if (curve === undefined) return 0.5 - 0.5 * Math.cos(Math.PI * x);
  return Math.abs(curve) < 0.01 ? x : (1 - Math.exp(curve * x)) / (1 - Math.exp(curve));
}
/** semitones above the note at beat t, without the vibrato */
export function line(s, t) {
  const p = s?.p; if (!p?.length) return 0; if (t <= p[0][0]) return p[0][1];
  for (let k = 1; k < p.length; k++) if (t < p[k][0]) { const [a, x] = p[k - 1], [b, y, c] = p[k]; return x + (y - x) * ease((t - a) / (b - a), c); }
  return p.at(-1)[1];
}
/** what the vibrato adds at beat t; spb: seconds in a beat */
export function shake(s, t, spb) { const v = s?.v; if (!v || t <= v[0]) return 0; const x = t - v[0]; return v[1] * (v[3] > 0 ? Math.min(x / v[3], 1) : 1) * Math.sin(2 * Math.PI * v[2] * x * spb); }
export const at = (s, t, spb) => line(s, t) + shake(s, t, spb);

/**
 * The line as a chain of ramps for the sound engine: {start, steps: [{at, take, to, shape, curve}]}: `start` semitones at beat `from`, then at beat `at` (counted from the start of the
 * note) a ramp of `take` beats to `to`. Shapes as the engine numbers them: 1 straight, 3 smooth, 4 a quarter of a wave, 5 with `curve`.
 */
export function ramps(s, len, spb, from = 0) {
  const p = s.p || [], v = s.v && s.v[0] < len - EPS && s.v[1] ? s.v : null, half = v && 0.5 / v[2] / spb, marks = new Set([from, len]), steps = [], y = t => at(s, t, spb);
  for (const [t] of p) if (t > from + EPS && t < len - EPS) marks.add(t);
  if (v) { if (v[0] > from + EPS) marks.add(v[0]); for (let t = v[0] + half / 2; t < len; t += half) if (t > from + EPS) marks.add(t); }
  const all = [...marks].sort((a, b) => a - b);
  for (let k = 1; k < all.length; k++) {
    const a = all[k - 1], b = all[k], i = p.findIndex(q => q[0] > a + EPS), way = i > 0 && p[i][1] !== p[i - 1][1] ? p[i] : null, moving = v && b > v[0] + EPS; if (b - a < EPS || (!way && !moving)) continue;
    if (way && !moving && Math.abs(p[i - 1][0] - a) < EPS && Math.abs(way[0] - b) < EPS) { const c = way[2]; steps.push({ at: a, take: b - a, to: way[1], shape: c === undefined ? 3 : Math.abs(c) < 0.01 ? 1 : 5, curve: c || 0 }); continue; }
    if (moving && !way && (a > v[0] - EPS) && (b - a > half * 0.99 || Math.abs(a - v[0]) < EPS) && b < len - EPS && (!(v[3] > 0) || a >= v[0] + v[3] - EPS)) { steps.push({ at: a, take: b - a, to: y(b), shape: Math.abs(a - v[0]) < EPS ? 4 : 3, curve: 0 }); continue; }
    const n = Math.max(Math.ceil((b - a) * spb / 0.015), 1); for (let j = 0; j < n; j++) steps.push({ at: a + (b - a) * j / n, take: (b - a) / n, to: y(a + (b - a) * (j + 1) / n), shape: 1, curve: 0 });   // both at once, or entered midway: short straight pieces
  }
  return { start: y(from), steps };
}
/** seconds until a sample that lasts `secs` at its usual speed has been played along this line */
export function lasting(s, secs, spb) { const dt = 0.002; let left = secs, t = 0; for (; left > 0 && t < 600; t += dt) left -= dt * 2 ** (at(s, t / spb, spb) / 12); return t; }

// ---------------------------------------------------------------- making and changing lines
/** in order, inside the note, nothing superfluous; undefined: no line at all */
export function tidy(s, len) {
  if (!s) return undefined; const out = {}; let p = (s.p || []).map(([t, y, c]) => [Math.min(Math.max(t, 0), len), Math.min(Math.max(y, -FAR), FAR), c]).sort((a, b) => a[0] - b[0]);
  p = p.filter((q, k) => k === p.length - 1 || p[k + 1][0] - q[0] >= TINY - EPS);
  p = p.filter((q, k) => !(k > 0 && k < p.length - 1 && Math.abs(p[k - 1][1] - q[1]) < 1e-3 && Math.abs(p[k + 1][1] - q[1]) < 1e-3)); while (p.length > 1 && Math.abs(p.at(-1)[1] - p.at(-2)[1]) < 1e-3) p.pop(); while (p.length > 1 && Math.abs(p[0][1] - p[1][1]) < 1e-3 && p.length > 2 && p[0][0] < p[1][0] && Math.abs(p[1][1] - p[2][1]) < 1e-3) p.shift();
  if (p.length && !p.every(q => Math.abs(q[1]) < 1e-3)) out.p = p.slice(0, MOST).map(([t, y, c]) => [R(t), R(y, 1e3), ...(c === undefined ? [] : [R(Math.min(Math.max(c, -9), 9), 100)])]);
  if (s.v && s.v[1] > 1e-3 && s.v[0] < len - TINY) out.v = [R(Math.max(s.v[0], 0)), R(Math.min(s.v[1], 12), 1e3), R(Math.min(Math.max(s.v[2], 0.5), 14), 100), R(Math.max(s.v[3] || 0, 0))];
  return out.p || out.v ? out : undefined;
}
/** the line of a note whose length changed: what happens in its first half stays at the start, what happens in the second half stays at the end */
export function refit(s, was, now) {
  if (!s || Math.abs(was - now) < EPS) return s; const d = now - was, p = s.p?.map(([t, ...r]) => [t > was / 2 + EPS ? t + d : t, ...r]);
  if (p) { let last = 0; const n = p.length; p.forEach((q, k) => { q[0] = Math.min(Math.max(q[0], last), Math.max(now - (n - 1 - k) * TINY, 0)); last = q[0] + TINY; }); }
  return tidy({ ...(p ? { p } : {}), ...(s.v ? { v: s.v } : {}) }, now);
}
/** the line a sound was composed with, as points: the pitch changes of its first layer that has any. null: it has none */
export function composed(voice) {
  for (const la of voice.layers) {
    if (!la.c?.some(c => c.a.dn !== undefined)) continue; const p = [[0, 0]]; let slide = la.a.note_slide || 0, now = 0;
    for (const { dt, a } of la.c) { slide = a.note_slide ?? slide; if (a.dn === undefined || a.dn === now) continue; const t = Math.max(dt, p.at(-1)[0] + (p.length > 1 ? TINY : 0)); if (t > p.at(-1)[0] + EPS) p.push([t, now]); p.push([t + Math.max(slide, TINY), a.dn, 0]); now = a.dn; }
    return { p };
  }
  return null;
}
/** the line that is heard: the note's own, or that of its sound */
const known = new WeakMap(); export const lineOf = (voice, note) => { if (note.s) return note.s; if (!known.has(voice)) known.set(voice, composed(voice)); return known.get(voice); };

/** a note with this line instead of its own, or without one */
export const bent = (n, s) => { const { s: _, ...rest } = n; return s ? { ...rest, s } : rest; };

const base = (s, t) => s?.p?.length ? line(s, t) : 0;
/** the usual length of a slide: a quarter of a beat, in a short note less */
export const usual = len => R(Math.min(0.25, len / 2));
/** The ways to make a line, all (line, length of the note, {by: semitones, take: beats}) -> line */
export const SHAPES = {
  /** the end of the note goes to another pitch */
  end(s, len, { by, take = usual(len), curve }) { const t = Math.max(len - take, 0), keep = (s?.p || []).filter(q => q[0] < t - TINY); return { ...s, p: [...(keep.length ? keep : [[0, base(s, 0)]]), [t, base(s, t)], [len, by, ...(curve === undefined ? [] : [curve])]] }; },
  /** it begins at another pitch and slides to its own */
  start(s, len, { by, take = usual(len), curve }) { const t = Math.min(take, len), keep = (s?.p || []).filter(q => q[0] > t + TINY); return { ...s, p: [[0, by], [t, base(s, t), ...(curve === undefined ? [] : [curve])], ...keep] }; },
  /** there and back */
  peak(s, len, { by, take = len * 0.6 }) { const a = Math.max((len - take) / 2, 0), m = a + take / 2; return { ...s, p: [[a, 0], [m, by], [Math.min(a + take, len), 0]] }; },
  shake(s, len, { by = 0.4, rate = 5.5, take = Math.min(len * 0.3, 0.5) } = {}) { return { ...s, v: [take, by, rate, Math.min(take, len / 4)] }; },
};
/** drawn by hand: at beat a the line leaves its way and reaches `by` at beat b; what comes later stays */
export function through(s, len, a, b, by, curve) {
  a = Math.min(Math.max(a, 0), len - TINY); b = Math.min(Math.max(b, a + TINY), len); const p = s?.p || [], keep = p.filter(q => q[0] < a - TINY), rest = p.filter(q => q[0] > b + TINY), at0 = base(s, a);
  return { ...s, p: [...(keep.length || a < TINY ? keep : [[0, base(s, 0)]]), [a, at0], [b, by, ...(curve === undefined ? [] : [curve])], ...rest] };
}
/** from beat t on, the note is at another pitch: what a pull at the middle of a note does */
export function from(s, len, t, by, take = usual(len)) { const b = Math.min(t + take, len), a = Math.max(Math.min(t, b - TINY), 0), keep = (s?.p || []).filter(q => q[0] < a - TINY); return { ...s, p: [...(keep.length ? keep : [[0, base(s, 0)]]), [a, base(s, a)], [b, by]] }; }

/** a line and its numbers can be trusted (a project from outside) */
export const valid = s => s !== null && typeof s === 'object' && !Array.isArray(s) && Object.keys(s).every(k => k === 'p' || k === 'v') && (s.p !== undefined || s.v !== undefined)
  && (s.p === undefined || (Array.isArray(s.p) && s.p.length > 0 && s.p.length <= MOST && s.p.every((q, k) => Array.isArray(q) && q.length >= 2 && q.length <= 3 && q.every(Number.isFinite) && q[0] >= (k ? s.p[k - 1][0] : 0) && q[0] <= 1e4 && Math.abs(q[1]) <= FAR && Math.abs(q[2] || 0) <= 9)))
  && (s.v === undefined || (Array.isArray(s.v) && s.v.length === 4 && s.v.every(Number.isFinite) && s.v[0] >= 0 && s.v[1] > 0 && s.v[1] <= 12 && s.v[2] >= 0.5 && s.v[2] <= 14 && s.v[3] >= 0 && s.v[3] <= 1e4));
