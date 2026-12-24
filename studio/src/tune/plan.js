import * as M from '../model.js';
import * as X from '../times.js';
import * as V from './voice.js';

const r4 = x => Math.round(x * 1e4) / 1e4 || 0, clamp = (v, a, b) => Math.min(Math.max(v, a), b), SHORT = 0.06, GAP = 0.02, NEAR = 0.12;
export const at = n => n.at ?? n.a, len = n => n.len ?? n.b - n.a, end = n => at(n) + len(n), pitch = n => n.to ?? n.n;
/** With at most a consonant between them: when one of the two moves, the other one gives way and the consonant stays as long as it is */
const tied = (n, m) => Boolean(n && m) && m.a - n.b < NEAR, gap = (n, m) => at(m) - end(n), put = (n, t, l) => { const { at: _, len: __, ...o } = n; return Math.abs(t - n.a) < 1e-4 && Math.abs(l - (n.b - n.a)) < 1e-4 ? o : { ...o, at: r4(t), len: r4(l) }; };
export const plain = n => at(n) === n.a && len(n) === n.b - n.a && Math.abs(pitch(n) - n.n) < 1e-4 && (n.vib ?? 1) === 1 && !n.flat;
export const sung = ({ a, b, n }) => ({ a, b, n });

const FIELDS = ['a', 'b', 'n', 'to', 'at', 'len', 'vib', 'flat', 'glide', 'm'];
export const pack = l => l.map(n => { const o = FIELDS.map(k => n[k] ?? null); while (o.at(-1) === null) o.pop(); return o; });
/** The strength of the tuning when nobody has said one. On two real voices no note is more than a quarter of a semitone beside the key from here on; above 0.5 vibrato and the way into a note begin to go, and with them the person */
export const USUAL = 0.4;
/** what became of the pitch of a recording, for its block. s: its entry in the song's samples */
export const answer = s => !s?.src?.startsWith('own:') || s.of && !s.of.notes ? '' : s.of?.x !== undefined ? 'in tune' : s.of?.notes.some(n => (n[FIELDS.indexOf('to')] ?? null) !== null) ? 'by hand' : 'as sung';
export const unpack = l => l.map(o => Object.fromEntries(FIELDS.map((k, i) => [k, o[i]]).filter(q => q[1] !== null && q[1] !== undefined)));

/** Which semitones belong to the key, seen from the singer: someone who sings alone may be a little flat all the way through, and is then measured by their own tuning */
const off = (notes, pcs, o) => { let s = 0, w = 0; for (const n of notes) { const l = n.b - n.a; w += l; s += l * Math.min(Math.abs(nearest(n.n - o, pcs) - n.n + o), 1) ** 2; } return s / w; };
export function drift(notes, pcs) {
  let best = 0, least = Infinity; if (notes.length < 6) return 0;
  for (let o = -0.45; o <= 0.451; o += 0.05) { const s = off(notes, pcs, o) + 0.12 * o * o; if (s < least - 1e-9) { least = s; best = o; } }
  return Math.abs(best) < 0.12 ? 0 : best;
}
const MAJOR = [0, 2, 4, 5, 7, 9, 11], NAMES = [['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'], ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B']];
/**
 * Sung in another key than the song's? {by: semitones above it, name}, or null. Only when it is plain: a few notes beside the key, the raised seventh in minor and blue notes are the singer's business.
 * Several keys often have all the notes of a tune, and a major key always has those of a minor one: then it is the one whose first note the tune rests and ends on.
 */
export function foreign(notes, { pcs, tonic }) {
  const pc = v => ((v % 12) + 12) % 12; if (notes.length < 6 || new Set(notes.map(n => pc(Math.round(n.n)))).size < 4) return null; const all = notes.reduce((s, n) => s + n.b - n.a, 0), base = [...pcs].find(t => MAJOR.every(m => pcs.has(pc(t + m)))); if (base === undefined) return null;
  const look = by => { const p = new Set([...pcs].map(v => pc(v + by))), o = drift(notes, p), rests = t => notes.reduce((s, n) => { const d = pc(Math.round(n.n - o) - t); return s + (d === 0 ? 1 : d === 7 ? 0.4 : 0) * (n.b - n.a); }, 0) / all + (pc(Math.round(notes.at(-1).n - o) - t) === 0 ? 0.3 : 0), t = pc(base + by), [major, minor] = [rests(t), rests(t + 9)]; return { by, cost: off(notes, p, o), rest: Math.max(major, minor), home: major >= minor ? t : pc(t + 9), name: major >= minor ? `${NAMES[0][t]} major` : `${NAMES[1][pc(t + 9)]} minor` }; };
  const raised = new Set([...pcs, ...(pcs.has(pc(tonic + 3)) ? [pc(tonic + 11)] : [])]), here = Math.min(look(0).cost, off(notes, raised, drift(notes, raised))), l = [1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6].map(look), least = Math.min(...l.map(q => q.cost)); if (!(here - least > 0.06 + 0.3 / notes.length && least < here * 0.7)) return null; const { by, name, home } = l.filter(q => q.cost < least + 0.03).reduce((x, y) => y.rest > x.rest ? y : x); return home === tonic ? null : { by, name };   // the same first note: blue notes, or major against minor. Moving anything would be wrong
}
/** many notes moved far, and not all together, as those of somebody who sings flat all the way do */
export const bent = (was, now) => { const d = now.map((n, i) => pitch(n) - pitch(was[i])), mid = V.median(d); return d.length > 5 && d.filter(v => Math.abs(v - mid) > 0.4).length > d.length * 0.4; };
export function nearest(n, pcs) { let best = Math.round(n), d = 99; for (let k = Math.round(n) - 3; k <= Math.round(n) + 3; k++) if (pcs.has(((k % 12) + 12) % 12) && Math.abs(k - n) < d) { d = Math.abs(k - n); best = k; } return best; }
export const manner = x => { const hard = clamp(x * 2 - 1, 0, 1); return { pull: clamp(x * 2, 0, 1), flat: r4(hard), vib: r4(1 - hard), glide: r4(0.06 - 0.05 * hard) }; };
const shape = n => Object.fromEntries(['vib', 'flat', 'glide'].filter(k => n[k] !== undefined).map(k => [k, n[k]]));
/** m of a note: what was set by hand and is therefore left alone. 1 its pitch, 2 its vibrato or how straight it is. up: the whole voice was moved by so many semitones, and is tuned from there */
export function fix(notes, pcs, x, only, up = 0) {
  const o = drift(up ? notes.map(n => ({ ...n, n: n.n + up })) : notes, pcs), { pull, flat, vib, glide } = manner(x); return notes.map((n, i) => { if (only?.size && !only.has(i)) return n; const { to, vib: _, flat: __, glide: ___, ...q } = n, goal = n.m & 1 ? only?.size ? nearest(pitch(n), pcs) : pitch(n) : n.n + up + (nearest(n.n + up - o, pcs) - n.n - up) * pull; return { ...q, ...(Math.abs(goal - n.n) > 1e-4 ? { to: r4(goal) } : {}), ...(n.m & 2 && !(only?.size && flat) ? shape(n) : flat ? { flat, vib, glide } : {}) }; });
}
export const lift = (notes, which, steps, whole) => notes.map((n, i) => { if (!which.has(i)) return n; const to = pitch(n) + steps; return { ...n, to: r4(whole ? Math.round(to) : to), m: n.m | 1 }; });
export const whole = (notes, d) => notes.map(n => ({ ...n, to: r4(pitch(n) + d) }));
export const back = (notes, which, k = 1, up = 0) => notes.map((n, i) => {
  if (!which.has(i)) return n; const own = up ? { ...sung(n), to: r4(n.n + up) } : sung(n), free = m => !m || which.has(notes.indexOf(m)), p = notes[i - 1], q = notes[i + 1], left = free(p) || (tied(p, n) ? Math.abs(end(p) - p.b * k) < 1e-3 : end(p) < n.a * k), right = free(q) || (tied(n, q) ? Math.abs(at(q) - q.a * k) < 1e-3 : at(q) > n.b * k); return left && right ? put(own, n.a * k, (n.b - n.a) * k) : put(own, at(n), len(n));
});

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
export function lineUp(notes, where, how, only, dur = Infinity) {
  const starts = notes.map((n, i) => only?.size && !only.has(i) ? at(n) : at(n) + (where(at(n)) - at(n)) * how); let free = 0;
  const go = notes.map((n, i) => { const t = Math.max(starts[i], free); free = t + SHORT + (notes[i + 1] ? tied(n, notes[i + 1]) ? gap(n, notes[i + 1]) : GAP : 0); return t; });
  for (let i = notes.length - 1, last = dur; i >= 0; i--) { go[i] = Math.max(Math.min(go[i], last - SHORT), 0); last = go[i] - (tied(notes[i - 1], notes[i]) ? gap(notes[i - 1], notes[i]) : GAP); }
  return notes.map((n, i) => { const q = notes[i + 1], stop = q ? go[i + 1] - (tied(n, q) ? gap(n, q) : GAP) : Infinity, e = tied(n, q) ? stop : Math.min(go[i] + len(n), stop); return put(n, go[i], Math.max(Math.min(e, dur) - go[i], SHORT)); });
}
/** In time without losing the feel: how late somebody is all the way through comes out whole, of what is left 60 %. Whoever is within 15 ms on average is left alone. t: seconds, `beat(t)` and `sec(beat)` the song's place and back, g: the grid in beats */
export function inTime(notes, beat, sec, g, dur = Infinity) {
  if (!notes.length || notes.reduce((s, n) => s + Math.abs(at(n) - sec(Math.round(beat(at(n)) / g) * g)), 0) / notes.length < 0.015) return notes; let x = 0, y = 0; for (const n of notes) { const a = beat(at(n)) / g * 2 * Math.PI; x += Math.cos(a); y += Math.sin(a); } const sure = Math.hypot(x, y) / Math.max(notes.length, 1), per = sec(1) - sec(0); let late = notes.length > 3 && sure > 0.35 ? Math.atan2(y, x) / 2 / Math.PI * g : 0; if (late * per < -0.05 && (late + g) * per < 0.14) late += g;   // voices and microphones are late much more often than early
  return lineUp(notes, t => { const b = beat(t) - late, near = Math.round(b / g) * g; return sec(b + (near - b) * 0.6); }, 1, null, dur);
}
export function cut(notes, i, t, tr) {
  const n = notes[i], x = n.a + (t - at(n)) / len(n) * (n.b - n.a); if (!n || t - at(n) < SHORT || end(n) - t < SHORT || x - n.a < 0.04 || n.b - x < 0.04) return notes; const up = pitch(n) - n.n;
  const part = (a, b, t0, t1) => { const m = r4(V.centre(tr, a, b)) || n.n; return put({ ...n, a: r4(a), b: r4(b), n: m, ...(up ? { to: r4(m + up) } : {}) }, t0, t1 - t0); }; return [...notes.slice(0, i), part(n.a, x, at(n), t), part(x, n.b, t, end(n)), ...notes.slice(i + 1)];
}
export const joins = (notes, i) => Boolean(notes[i] && notes[i + 1]) && notes[i + 1].a - notes[i].b < NEAR;
export function join(notes, i, tr) {
  if (!joins(notes, i)) return notes; const n = notes[i], q = notes[i + 1], m = r4(V.centre(tr, n.a, q.b)) || n.n, up = pitch(n) - n.n; return [...notes.slice(0, i), put({ ...n, b: q.b, n: m, ...(up ? { to: r4(m + up) } : {}) }, at(n), end(q) - at(n)), ...notes.slice(i + 2)];
}
export function mapOf(notes, dur, k = 1) {
  const m = [[0, 0]], add = (a, t) => { const l = m.at(-1); if (a > l[0] + 1e-5 && t > l[1] + 1e-5) m.push([a, t]); }; if (k === 1 && notes.every(n => n.at === undefined)) return null; for (const n of notes) { add(n.a, at(n)); add(n.b, end(n)); } add(dur, Math.max(dur * k, m.at(-1)[1] + 0.001)); return m;
}
export const stretched = (notes, by) => notes.map(n => put(n, at(n) * by, len(n) * by));

/** Another length by the factor `by` for the blocks of these patterns. Pieces of one recording that lie end to end, or that were cut from it and are still in their places, stay together */
export function longer(p, ids, by) {
  const far = x => M.round(x * by), T = new Map(p.patterns.map(q => [q.id, q.track])), to = new Map(); let first = null, last = null, lane = null;
  for (const c of p.clips.filter(c => ids.has(c.p)).sort((a, b) => (T.get(a.p) < T.get(b.p) ? -1 : T.get(a.p) > T.get(b.p) ? 1 : a.t - b.t))) { const start = o => o.t - (o.off || 0), on = first && lane === T.get(c.p) && (Math.abs(last.t + last.len - c.t) < 2e-3 || (c.p === last.p && Math.abs(start(c) - start(last)) < 2e-3)); if (!on) first = c; to.set(c.id, M.round(first.t + (c.t - first.t) * by)); last = c; lane = T.get(c.p); }
  return { ...p, patterns: p.patterns.map(o => ids.has(o.id) ? { ...o, len: far(o.len), notes: o.notes.map(n => ({ ...n, l: far(n.l) })) } : o), clips: p.clips.map(c => { if (!ids.has(c.p)) return c; const n = { ...c, t: to.get(c.id), len: far(c.len) }; for (const f of ['off', 'fi', 'fo', 'fa', 'fz']) if (c[f]) n[f] = far(c[f]); if (c.tk) n.tk = { ...c.tk, at: c.tk.at.map(far) }; return X.resized(n, { ...c, t: n.t }); }) };
}
export const plays = (p, name) => { const T = new Map(p.tracks.map(t => [t.id, t])), y = `*${name}`; return new Set(p.patterns.filter(o => T.get(o.track)?.kind === 'audio' && o.notes.some(n => T.get(o.track).voices[n.x || 0]?.layers[0].y === y)).map(o => o.id)); };
const shared = (p, name) => p.tracks.some(t => t.kind !== 'audio' && t.voices.some(v => v.layers.some(l => l.y === `*${name}`)));
/** an own sound can be an instrument, too: the recording then gets an entry of its own, so that nothing done to it reaches the instrument */
function apart(p, name) {
  if (!shared(p, name)) return [p, name]; let now = name; for (let i = 2; p.samples[now]; i++) now = `${name}_${i}`; return [{ ...p, samples: { ...p.samples, [now]: p.samples[name] }, tracks: p.tracks.map(t => t.kind !== 'audio' ? t : { ...t, voices: t.voices.map(v => ({ ...v, layers: v.layers.map(l => l.y === `*${name}` ? { ...l, y: `*${now}` } : l) })) }) }, now];
}
function under(p, name, sound, of, loud) {
  const old = p.samples[name], { of: _, ...rest } = old, entry = { ...rest, src: sound.src, dur: sound.dur, ...(of ? { of } : {}) }; if (sound.src === old.src) return { ...p, samples: { ...p.samples, [name]: entry } };
  const key = sound.src.replace(/\W/g, '_'), taken = k => p.samples[k] && k !== name && (p.samples[k].src !== sound.src || JSON.stringify(p.samples[k].of) !== JSON.stringify(of || undefined)); let now = key; for (let i = 2; taken(now); i++) now = `${key}_${i}`; const { [name]: __, ...others } = p.samples, samples = shared(p, name) ? p.samples : others, y = `*${name}`;
  return { ...p, samples: { ...samples, [now]: entry }, tracks: p.tracks.map(t => t.kind === 'audio' && t.voices.some(v => v.layers[0].y === y) ? { ...t, voices: t.voices.map(v => ({ ...v, layers: v.layers.map(l => l.y === y ? { ...l, y: `*${now}`, amp: r4(l.amp * loud) } : l) })) } : t) };
}
/** What is to be done to the recording `name`: of {src, dur, notes, k?, x?, g?, due?}, null for nothing. sound {src, dur}: it is there already; without it the one before plays on until arrived() */
export function planned(p0, name0, of, sound) {
  if (!p0.samples[name0]) return p0; const [p, name] = apart(p0, name0), old = p.samples[name], by = (of?.k || 1) / (old.of?.k || 1), ids = plays(p, name), q = sound ? under(p, name, sound, of, 1 / (old.of?.g || 1)) : { ...p, samples: { ...p.samples, [name]: { ...old, dur: of.dur * (of.k || 1), of } } }; return Math.abs(by - 1) < 1e-6 ? q : longer(q, ids, by);
}
export const arrived = (p, name, sound, of) => p.samples[name] ? under(p, name, sound, of, (of.g || 1) / (p.samples[name].of?.g || 1)) : p;
