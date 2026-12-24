import { checks } from '../brain/checks.js';
import { facts, kindOf } from '../brain/facts.js';
import { parseKey } from '../brain/keys.js';
import { chordsOf } from '../brain/harmony.js';
import { addClip, index, lengthOf, prepare, removeClips, removeTrack, round } from '../model.js';
import { pitch, sounding } from '../score.js';
import { isCompound, noteName } from '../theory.js';
import { EPS, clamp, mod, pc } from './context.js';
import { TUNE, addPart, lay } from './compose.js';
import { writing, strikes } from './idea.js';
import { emptied } from './next.js';
import { voicesIn } from '../maker.js';
import { linesIn, resung } from './words.js';

const LONG = 8, third = (n, key) => { let m = n, k = 0; while (k < 2) { m--; if (key.pcs.has(pc(m))) k++; } return m; };
const isHook = s => s.hook || kindOf(s.name) === 'hook';

/** where a tune for the hook goes: the hook `at` (or the first one), or the loop itself in a song without sections. null with `why` when a voice was recorded there */
export function hookOf(p, at = null) {
  const F = facts(p), S = F.sections.map((f, i) => ({ t: p.sections[i].t, len: p.sections[i].len, name: p.sections[i].name, hook: f.by ? f.hook : isHook(p.sections[i]) || f.hook })), hooks = S.filter(s => s.hook), end = Math.ceil(lengthOf(p) / p.bar - 0.004) * p.bar, one = S[at]?.hook ? S[at] : hooks.find(s => s.len >= 4 * p.bar - EPS), spans = one ? [one, ...hooks.filter(s => s !== one)] : S.length > 1 ? [] : [{ t: 0, len: Math.min(Math.max(end, 4 * p.bar), LONG * p.bar), name: 'Loop' }]; if (!spans.length) return null;
  const [h] = spans, bars = h.len >= LONG * p.bar - EPS ? LONG : h.len >= 4 * p.bar - EPS ? 4 : 0; if (!bars) return null; const plays = t => sounding(p, t.id, h.t, h.t + h.len).length, lead = F.tracks.filter(t => TUNE.has(t.part) && !t.mute), sung = lead.find(t => t.kind === 'audio' && plays(t)) || voicesIn(p, h.t, h.t + h.len)[0], voice = hooks.flatMap(s => voicesIn(p, s.t, s.t + s.len))[0]?.name || null; if (sung) return { why: sung.name }; const own = lead.filter(t => t.kind === 'notes'), track = own.find(plays) || own[0] || null, key = parseKey(F.sections.find(s => Math.abs(s.from - h.t) < EPS)?.key || p.key);
  const old = track ? sounding(p, track.id, h.t, h.t + bars * p.bar).map(m => m.n) : [], tr = track ? index(p).tracks.get(track.id).tr || 0 : 0, mean = old.length ? old.reduce((a, b) => a + b, 0) / old.length : 69; return { spans, from: h.t, bars, voice, track: track?.id || null, key, tr, centre: clamp(Math.round(mean), 65, 68) };
}

// Each kind of tune has its own rhythm, its own shape and its own place for the highest note: [beat, length, step of the scale from the middle of the range]. Two bars a phrase; four phrases, the last one comes home.
const KINDS = {
  chant: { name: 'One note, one twist', about: 'Stays on one note until the end, then jumps', peak: 6, four: [
    [[[0, 0.45, 0], [0.5, 0.45, 0], [1, 0.45, 0], [1.5, 0.45, 0], [2, 1, 1]], [[0, 0.45, 0], [0.5, 0.45, 0], [1, 0.45, 0], [1.5, 0.45, 0], [2, 1.4, -1]], [[0, 0.45, 0], [0.5, 0.45, 0], [1, 0.45, 2], [1.5, 0.45, 2], [2, 1.6, 5]], [[0, 0.9, 2], [1, 0.9, 1], [2, 1.6, 0]]],
    [[[0, 0.7, 0], [0.75, 0.7, 0], [1.5, 0.9, 0], [3, 0.9, 1]], [[0, 0.7, 0], [0.75, 0.7, 0], [1.5, 1.9, -1]], [[0, 0.7, 0], [0.75, 0.7, 2], [1.5, 0.9, 3], [3, 0.9, 5]], [[0, 0.7, 2], [0.75, 0.7, 1], [1.5, 2, 0]]],
    [[[0, 0.45, 0], [0.5, 0.9, 0], [1.5, 0.45, 0], [2, 0.45, 0], [3, 0.7, 1]], [[0, 0.45, 0], [0.5, 0.9, 0], [1.5, 0.45, 0], [2, 1.4, -1]], [[0, 0.45, 0], [0.5, 0.9, 0], [1.5, 0.45, 2], [2, 0.45, 3], [3, 0.9, 5]], [[0, 0.45, 2], [0.5, 0.9, 1], [1.5, 2, 0]]],
    [[[0, 0.45, 0], [0.5, 0.45, 0], [1, 0.9, 0], [2.5, 0.45, 0], [3, 0.7, 1]], [[0, 0.45, 0], [0.5, 0.45, 0], [1, 2.4, -1]], [[0, 0.45, 0], [0.5, 0.45, 2], [1, 0.9, 3], [2.5, 0.45, 3], [3, 0.9, 5]], [[0, 0.45, 2], [0.5, 0.45, 1], [1, 2.4, 0]]],
    [[[0, 0.9, 0], [1, 0.45, 0], [1.5, 0.45, 0], [2, 0.9, 0], [3, 0.7, 1]], [[0, 0.9, 0], [1, 0.45, 0], [1.5, 0.45, 0], [2, 1.4, -1]], [[0, 0.9, 0], [1, 0.45, 2], [1.5, 0.45, 2], [2, 0.9, 3], [3, 0.9, 5]], [[0, 0.9, 2], [1, 0.45, 1], [1.5, 0.45, 1], [2, 1.6, 0]]]], three: [[[[0, 0.7, 0], [0.75, 0.7, 0], [1.5, 0.7, 0], [2.25, 0.6, 1]], [[0, 0.7, 0], [0.75, 0.7, 0], [1.5, 1.2, -1]], [[0, 0.7, 0], [0.75, 0.7, 2], [1.5, 0.7, 3], [2.25, 0.6, 5]], [[0, 0.7, 1], [0.75, 1.9, 0]]]], two: [[[[0, 0.3, 0], [1 / 3, 0.3, 0], [2 / 3, 0.3, 0], [1, 0.6, 1]], [[0, 0.3, 0], [1 / 3, 0.3, 0], [2 / 3, 0.9, -1]], [[0, 0.3, 0], [1 / 3, 0.3, 2], [2 / 3, 0.3, 3], [1, 0.9, 5]], [[0, 0.3, 2], [1 / 3, 0.3, 1], [2 / 3, 1, 0]]]] },
  leap: { name: 'The big leap', about: 'Few long notes, and one great jump', peak: 4, four: [
    [[[0, 0.9, -3], [1, 2.4, 3]], [[1.25, 0.45, 1], [1.75, 0.45, 1], [2.25, 1.4, 0]], [[0, 0.9, -3], [1, 2.4, 5]], [[0, 0.9, -3], [1, 2.6, 0]]],
    [[[0, 1.4, -3], [1.5, 2.2, 3]], [[1, 0.7, 2], [1.75, 0.7, 2], [2.5, 1.2, 0]], [[0, 1.4, -3], [1.5, 2.2, 5]], [[0, 1.4, -3], [1.5, 2.2, 0]]],
    [[[0, 0.7, -3], [0.75, 2.4, 3]], [[1.75, 0.45, 1], [2.25, 0.45, 1], [2.75, 1.1, -1]], [[0, 0.7, -3], [0.75, 2.4, 5]], [[0, 0.7, -3], [0.75, 2.6, 0]]],
    [[[0, 0.45, -3], [0.5, 2.4, 3]], [[0.5, 0.45, 1], [1, 0.45, 1], [1.5, 1.7, 0]], [[0, 0.45, -3], [0.5, 2.4, 5]], [[0, 0.45, -3], [0.5, 2.9, 0]]],
    [[[0, 0.45, -3], [0.5, 0.45, -3], [1.5, 2, 3]], [[1.5, 0.45, 2], [2, 0.45, 2], [2.5, 1.2, -1]], [[0, 0.45, -3], [0.5, 0.45, -3], [1.5, 2, 5]], [[0, 0.45, -3], [0.5, 0.45, -3], [1.5, 2.2, 0]]]], three: [[[[0, 0.9, -3], [1, 1.8, 2]], [[0, 2.4, 1]], [[0, 0.9, -3], [1, 1.8, 5]], [[0, 0.9, -3], [1, 1.6, 0]]]], two: [[[[0, 0.6, -3], [2 / 3, 1.2, 2]], [[1, 0.9, 1]], [[0, 0.6, -3], [2 / 3, 1.2, 5]], [[1, 0.9, 0]]]] },
  answer: { name: 'Call and answer', about: 'A question, a pause, and a lower answer', peak: 2, four: [
    [[[0, 0.9, 3], [1, 1.6, 1]], [[1.5, 0.45, -1], [2, 0.45, -1], [2.5, 0.45, -2], [3, 0.9, -3]], [[0, 0.9, 5], [1, 1.6, 3]], [[0, 0.9, -2], [1, 0.9, -1], [2, 1.7, 0]]],
    [[[0, 1.4, 3], [1.5, 1.2, 1]], [[2, 0.45, -3], [2.5, 0.45, -2], [3, 0.45, -1], [3.5, 0.45, -3]], [[0, 1.4, 5], [1.5, 1.2, 3]], [[0, 1.4, -1], [1.5, 2.2, 0]]],
    [[[0, 0.9, 1], [1, 0.9, 3], [2, 0.9, 1]], [[2, 0.45, -1], [2.5, 0.45, -1], [3, 0.7, -3]], [[0, 0.9, 3], [1, 0.9, 5], [2, 0.9, 3]], [[0, 0.9, -3], [1, 0.9, -1], [2, 1.7, 0]]],
    [[[0, 1.4, 1], [1.5, 1.4, 3]], [[1, 0.45, -1], [1.5, 0.45, -2], [2, 1.6, -3]], [[0, 1.4, 3], [1.5, 1.4, 5]], [[0, 1.4, -1], [1.5, 2.2, 0]]]], three: [[[[0.5, 0.45, 0], [1, 0.45, 1], [1.5, 1.4, 3]], [[1, 0.45, 0], [1.5, 0.45, -1], [2, 0.9, -3]], [[0.5, 0.45, 1], [1, 0.45, 3], [1.5, 1.4, 5]], [[1, 0.45, 1], [1.5, 0.45, 0], [2, 0.9, 0]]]], two: [[[[1 / 3, 0.3, 0], [2 / 3, 0.3, 1], [1, 0.9, 3]], [[1, 0.3, 0], [4 / 3, 0.3, -1], [5 / 3, 0.3, -3]], [[1 / 3, 0.3, 1], [2 / 3, 0.3, 3], [1, 0.9, 5]], [[1, 0.3, 1], [4 / 3, 0.3, 0], [5 / 3, 0.3, 0]]]] },
  tumble: { name: 'Quick words, long note', about: 'Runs down from the top, then holds', peak: 0, four: [
    [[[0, 0.9, 5], [1, 0.3, 4], [4 / 3, 0.3, 3], [5 / 3, 0.3, 2], [2, 1.4, 1]], [[0, 0.3, 3], [1 / 3, 0.3, 2], [2 / 3, 0.3, 1], [1, 2, -1]], [[0, 0.9, 4], [1, 0.3, 3], [4 / 3, 0.3, 2], [5 / 3, 0.3, 1], [2, 1.4, 0]], [[0, 0.3, -3], [1 / 3, 0.3, -2], [2 / 3, 0.3, -1], [1, 2.4, 0]]],
    [[[0, 1.1, 5], [1.25, 0.22, 4], [1.5, 0.22, 3], [1.75, 0.22, 2], [2, 1.4, 1]], [[0.25, 0.22, 3], [0.5, 0.22, 2], [0.75, 0.22, 1], [1, 2, -1]], [[0, 1.1, 4], [1.25, 0.22, 3], [1.5, 0.22, 2], [1.75, 0.22, 1], [2, 1.4, 0]], [[0.25, 0.22, -3], [0.5, 0.22, -2], [0.75, 0.22, -1], [1, 2.4, 0]]]], fast: [[[[0, 1.2, 5], [4 / 3, 0.6, 4], [2, 0.6, 3], [8 / 3, 1.2, 1]], [[0, 0.6, 3], [2 / 3, 0.6, 2], [4 / 3, 2, -1]], [[0, 1.2, 4], [4 / 3, 0.6, 3], [2, 0.6, 2], [8 / 3, 1.2, 0]], [[0, 0.6, -2], [2 / 3, 0.6, -1], [4 / 3, 2.2, 0]]]], three: [[[[0, 0.3, 5], [1 / 3, 0.3, 5], [2 / 3, 0.3, 4], [1, 0.9, 3], [2, 0.9, 0]], [[0, 0.3, 2], [1 / 3, 0.3, 2], [2 / 3, 0.3, 1], [1, 1.7, 0]], [[0, 0.3, 4], [1 / 3, 0.3, 4], [2 / 3, 0.3, 3], [1, 0.9, 2], [2, 0.9, -1]], [[0, 0.3, 1], [1 / 3, 0.3, 1], [2 / 3, 0.3, 0], [1, 1.7, 0]]]], two: [[[[0, 0.9, 5], [1, 0.16, 4], [7 / 6, 0.16, 4], [4 / 3, 0.3, 3], [5 / 3, 0.3, 0]], [[0, 0.16, 2], [1 / 6, 0.16, 2], [1 / 3, 1.3, 0]], [[0, 0.9, 4], [1, 0.16, 3], [7 / 6, 0.16, 3], [4 / 3, 0.3, 2], [5 / 3, 0.3, -1]], [[0, 0.16, 1], [1 / 6, 0.16, 1], [1 / 3, 1.3, 0]]]] },
  off: { name: 'Off the beat', about: 'Always comes in a little after the beat', peak: 5, four: [
    [[[0.5, 0.7, -2], [1.25, 0.45, 0], [1.75, 0.45, 0], [2.5, 1.2, 3]], [[0.5, 0.7, 2], [1.25, 0.45, 1], [1.75, 1.7, 0]], [[0.5, 0.7, -2], [1.25, 0.45, 0], [1.75, 0.45, 2], [2.5, 1.2, 4]], [[0.5, 0.7, 1], [1.25, 0.45, -1], [1.75, 2, 0]], [[0.5, 0.7, 5], [1.25, 0.45, 2], [1.75, 1.7, 0]]],
    [[[0.5, 0.45, 1], [1, 0.45, 1], [2.5, 1.2, -1]], [[0.5, 0.45, 1], [1, 0.45, 1], [2.5, 1.2, 3]], [[0.5, 0.45, 2], [1, 0.45, 2], [2.5, 1.2, 0]], [[0.5, 0.45, 1], [1, 0.45, 1], [2.5, 1.4, 0]], [[0.5, 0.45, 1], [1, 0.45, 2], [2.5, 1.2, 5]]],
    [[[0.25, 0.45, 0], [0.75, 0.45, 1], [1.25, 1.4, 2]], [[0.25, 0.45, 2], [0.75, 0.45, 1], [1.25, 1.4, -1]], [[0.25, 0.45, 0], [0.75, 0.45, 1], [1.25, 1.4, 3]], [[0.25, 0.45, 1], [0.75, 0.45, -1], [1.25, 2, 0]], [[0.25, 0.45, 2], [0.75, 0.45, 3], [1.25, 1.4, 5]]],
    [[[0.5, 0.45, 0], [1, 1.4, 2], [2.5, 1.2, 1]], [[0.5, 0.45, 0], [1, 1.4, 1], [2.5, 1.2, -1]], [[0.5, 0.45, 0], [1, 1.4, 3], [2.5, 1.2, 2]], [[0.5, 0.45, 1], [1, 2.4, 0]], [[0.5, 0.45, 2], [1, 1.4, 5], [2.5, 1.2, 2]]],
    [[[0.75, 0.45, 1], [1.25, 0.45, 1], [1.75, 1.2, 2]], [[0.75, 0.45, 1], [1.25, 0.45, 0], [1.75, 1.2, -1]], [[0.75, 0.45, 1], [1.25, 0.45, 2], [1.75, 1.2, 3]], [[0.75, 0.45, 1], [1.25, 0.45, -1], [1.75, 2, 0]], [[0.75, 0.45, 2], [1.25, 0.45, 3], [1.75, 1.2, 5]]]], three: [[[[0.5, 0.9, 2], [1.5, 0.9, 1], [2.5, 0.45, 0]], [[0.5, 0.9, 0], [1.5, 1.2, -2]], [[0.5, 0.9, 2], [1.5, 0.9, 3], [2.5, 0.45, 3]], [[0.5, 0.9, 5], [1.5, 1.2, 0]]]], two: [[[[1 / 6, 0.45, 2], [2 / 3, 0.3, 1], [7 / 6, 0.6, 0]], [[1 / 6, 0.45, 0], [2 / 3, 1, -2]], [[1 / 6, 0.45, 2], [2 / 3, 0.3, 3], [7 / 6, 0.6, 3]], [[1 / 6, 0.45, 5], [2 / 3, 1, 0]]]] },
};
export const ORDER = ['chant', 'leap', 'answer', 'tumble', 'off'];

const keyOf = (p, s) => { const k = facts(p).sections.find(f => Math.abs(f.from - s.t) < EPS)?.key; return k ? parseKey(k).tonic : parseKey(p.key).tonic; };
const near_ = (n, ok, lo, hi) => { for (let d = 0; d < 7; d++) for (const x of [n + d, n - d]) if (x >= lo && x <= hi && ok(x)) return x; return clamp(n, lo, hi); };
/** one tune of `kind`: the notes from the beginning of the hook, as they sound */
export function hookTune(p, H, kind, seed = 0) {
  const chords = chordsOf(p), held = p.tracks.filter(t => t.kind === 'notes' && !t.mute && t.id !== H.track && t.role !== 'fx').flatMap(t => sounding(p, t.id, H.from, H.from + H.bars * p.bar).map(s => ({ a: s.t - H.from, z: s.t - H.from + s.m.l, n: s.n }))), shape = shapeOf(kind, seed, { bar: p.bar, bars: H.bars, compound: isCompound(p), fast: p.bpm > 112 });
  return shape && sing({ ...shape, kind, key: H.key, bar: p.bar, bars: H.bars, centre: H.centre + [0, 2, -1, 1][seed % 4], held, chord: t => chords.findLast(c => c.at <= H.from + t + 0.02 && c.name) });
}
export function shapeOf(kind, seed, { bar, bars, compound, fast }) {
  const K = KINDS[kind], sets = compound ? K.two : bar === 3 ? K.three : kind === 'tumble' && fast ? K.fast : K.four, set = sets && sets[seed % sets.length]; if (!set || ![2, 3, 4].includes(bar)) return null;
  return { set, high: kind === 'tumble' ? 0 : bars === 4 ? { chant: 2, leap: 2, answer: 2, off: 3 }[kind] : { chant: 6, leap: 4, answer: 2, off: set[4] ? 5 : 7 }[kind], row: bars === 4 ? [0, 1, 2, 3] : kind === 'answer' ? [0, 1, 2, 1, 0, 1, 0, 3] : kind === 'tumble' ? [0, 1, 2, 1, 0, 1, 2, 3] : kind === 'off' && set[4] ? [0, 1, 0, 1, 0, 4, 2, 3] : [0, 1, 0, 1, kind === 'leap' ? 2 : 0, 1, 2, 3] };
}
/** pitches for a shape: `set` its cells, `row` which cell each bar has, `high` the bar of the highest note. open: the end stays on a note of the chord instead of going home */
export function sing({ set, row, high, kind, key, bar, bars, centre, held, chord, low = 57, top: ceiling = 77, open = false }) {
  const scale = [...key.pcs], up = (n, k) => { let m = n; for (let i = 0; i < Math.abs(k); i++) do m += Math.sign(k); while (!key.pcs.has(pc(m))); return m; }, mid = near_(centre + ({ tumble: -2, leap: 1 }[kind] || 0), n => scale.includes(pc(n)), Math.max(low + 3, 48), ceiling - 5), lo = Math.max(mid - 7, low), hi = Math.min(mid + 9, ceiling), out = [];
  // a figure that comes back is learned at once when it comes back exactly: its first pitches stay as long as the chord bears them
  const heard = new Map(), rubs = (n, at, l) => held.reduce((a, h) => a + ([1, 11, 13].includes(Math.abs(h.n - n)) && Math.min(h.z, at + l) - Math.max(h.a, at) > Math.max(l * 0.3, 0.12) ? 1 : 0), 0);
  row.forEach((cell, b) => { let still = null; set[cell].forEach(([t, l, s], k, all) => {
    const at = round(b * bar + t), under = chord(at), last = b === row.length - 1 && k === all.length - 1, strong = l >= 0.65 || !k, top = b === high && s === 5, step = s === 5 && !top ? kind === 'tumble' ? 4 : 3 : s, want = up(mid, step + (top && kind !== 'leap' ? 1 : 0)), prev = out.at(-1), from_ = k ? step - (all[k - 1][2] === 5 && b !== high ? 3 : all[k - 1][2]) : null;
    if (kind === 'chant' && s === 0 && still !== null) { out.push({ t: at, l: round(l), v: 0.95, n: still, top }); return; }
    const long = kind === 'chant' && s === 0 ? all.filter(c => c[2] === 0).at(-1)[0] + 0.45 - t : l, cost = n => { const d = k ? n - prev.n : 0; let c = Math.abs(n - want) * 0.5 + Math.min(rubs(n, at, long), 2) * 4 + (under && !under.pcs.has(pc(n)) ? (kind === 'chant' && s === 0 ? 6 : strong ? 2.6 : 0.3) : 0); if (from_ !== null) c += from_ && !d ? 2.2 : !from_ && d ? 1.5 : Math.sign(d) !== Math.sign(from_) ? 1.4 : 0; if (prev && Math.abs(n - prev.n) > (top ? 12 : k ? 9 : 12)) c += top ? 6 : 2; if (prev && [6, 11].includes(Math.abs(n - prev.n))) c += 6; if (last && !open) c += pc(n) === key.tonic ? 0 : under && !under.pcs.has(key.tonic) && under.pcs.has(pc(n)) ? 0 : 5; return c; };
    const again = heard.get(`${cell} ${k}`); let best = null; for (let n = lo; n <= hi; n++) if (key.pcs.has(pc(n)) || under?.pcs.has(pc(n)) && strong) { const c = cost(n) + (again !== undefined && n !== again ? 1.2 : 0); if (!best || c < best.c) best = { n, c }; } if (again === undefined) heard.set(`${cell} ${k}`, best.n); if (kind === 'chant' && s === 0) still = best.n; out.push({ t: at, l: round(l), v: k ? 0.95 : 1.05, n: best.n, top });
  }); });
  // one highest note, in the bar that belongs to this kind of tune
  const peak = out.find(m => m.top) || out.find(m => Math.floor(m.t / bar + 0.004) === high) || out[0], tops = out.filter(m => m !== peak), roof = Math.max(...tops.map(m => m.n)); if (peak.n <= roof) {
    const good = m => n => { const c = chord(m.t); return key.pcs.has(pc(n)) && (!c || c.pcs.has(pc(n))) && !rubs(n, m.t, m.l); }, over = Array.from({ length: Math.max(ceiling + 2 - roof, 0) }, (_, k) => roof + 1 + k).filter(good(peak)).filter(n => { const d = n - (out[out.indexOf(peak) - 1]?.n ?? n); return d <= 12 && d !== 6 && d !== 11; }).sort((x, y) => Math.abs(x - roof - 4) - Math.abs(y - roof - 4))[0]; if (over !== undefined) peak.n = over;
    else for (const m of tops) if (m.n >= peak.n) m.n = Array.from({ length: 9 }, (_, k) => peak.n - 1 - k).find(good(m)) ?? m.n;
  }
  return out.map(({ top, ...m }, i) => ({ ...m, l: round(Math.min(m.l, (out[i + 1]?.t ?? bars * bar) - m.t)) }));
}
export const alikeStarts = (a, b) => { const has = (l, m) => l.some(x => Math.abs(x.t - m.t) < 0.06), both = a.filter(m => has(b, m)).length; return 2 * both / (a.length + b.length); };

/** what can be measured of a tune, for the words under its name */
export function measured(notes, bar, bars) {
  const n = notes.map(m => m.n), top = Math.max(...n), low = Math.min(...n), at = notes.find(m => m.n === top), key = b => notes.filter(m => Math.floor(m.t / bar + 0.004) === b).map(m => (m.t - b * bar).toFixed(2)).join(), first = key(0); return { notes: notes.length, pitches: new Set(n).size, low, top, peak: Math.floor(at.t / bar + 0.004) + 1, again: Array.from({ length: bars }, (_, b) => key(b)).filter(k => k === first).length, wide: top - low };
}
/** the first half of one and the second half of another; they meet at the bar line */
export function joined(a, b, half) { const first = a.filter(m => m.t < half - EPS).map(m => ({ ...m, l: round(Math.min(m.l, half - m.t)) })), second = b.filter(m => m.t >= half - EPS); return [...first, ...second]; }

/** the song with this tune in every hook. A last hook that had the tune in two voices has the new one in two voices, a hook in a higher key has it there */
export function withTune(p, H, notes, title = 'Hook') {
  let q = p, id = H.track; const { bar } = p, long = H.bars * bar; if (!id) { const r = addPart(p, 'melody', { from: H.from, to: H.from + long, way: 0 }); if (!r) return null; q = r.project; id = r.track; q = removeClips(q, index(q).lanes.get(id).map(c => c.id)); }
  const F = facts(p), keyAt = s => parseKey(F.sections.find(f => Math.abs(f.from - s.t) < EPS)?.key || p.key).tonic, tr = index(q).tracks.get(id).tr || 0, loops = new Map(), before = s => H.track ? sounding(p, id, s.t, s.t + s.len).filter(m => m.t >= s.t - EPS) : [];
  const names = (t, len, shift = 0) => chordsOf(p).filter(c => c.at >= t - EPS && c.at < t + len - EPS).map(c => `${round(c.at - t)} ${c.name ? [...c.pcs].map(x => mod(x - shift, 12)).sort((a, b) => a - b).join(' ') : ''}`).join(), same = names(H.from, long);
  for (const s of H.spans) {
    const old = before(s), shift = mod(keyAt(s) - H.key.tonic + 6, 12) - 6, two = old.filter((m, i) => old.some((o, k) => k !== i && Math.abs(o.t - m.t) < 0.03)).length > old.length * 0.5; if (H.track) q = emptied(q, id, s);
    for (let at = 0; at < s.len - EPS; at += long) { const len = Math.min(long, s.len - at), here = names(s.t + at, len, shift), other = here !== same.split(',').slice(0, here.split(',').length).join(), lines = H.track ? linesIn(p, id, s.t + at, s.t + at + len) : [], k = `${two}${other ? ` ${s.t + at}` : ''} ${JSON.stringify(lines)}`, tune = other ? bent(p, notes, s.t + at, len, H.key, shift) : notes; if (loops.has(k)) { [q] = addClip(q, loops.get(k), s.t + at, { len, ...(shift ? { tr: shift } : {}) }); continue; } const all = two ? [...tune, ...tune.map(m => ({ ...m, n: third(m.n, H.key), v: round(m.v * 0.75) }))].sort((a, b) => a.t - b.t || a.n - b.n) : tune, [r, loop, clip] = lay(q, id, all.map(m => ({ ...m, n: m.n - tr })), s.t + at, long, title); q = { ...r, clips: r.clips.map(c => c.id === clip ? { ...c, len, ...(shift ? { tr: shift } : {}) } : c) }; if (lines.length) q = resung(prepare(q), id, s.t + at, s.t + at + len, lines); loops.set(k, q.clips.find(c => c.id === clip)?.p ?? loop); }
  }
  return prepare(beside(prepare(q), p, H, id));
}
// a last hook can change its chords faster than the others, also in its higher key: only the long notes that would be wrong there move, by as little as possible
export function bent(p, notes, from, len, key, shift = 0) {
  const chords = chordsOf(p), others = p.tracks.filter(t => t.kind === 'notes' && !t.mute && t.role !== 'fx' && !['vocal', 'lead'].includes(t.role)).flatMap(t => sounding(p, t.id, from, from + len).map(s => ({ a: s.t - from, z: s.t - from + s.m.l, n: s.n - shift })));
  return notes.map(m => { const c = chords.findLast(x => x.at <= from + m.t + 0.02 && x.name), own = c && new Set([...c.pcs].map(x => mod(x - shift, 12))), rub = n => others.some(h => [1, 11, 13].includes(Math.abs(h.n - n)) && Math.min(h.z, m.t + m.l) - Math.max(h.a, m.t) > 0.12); if (!rub(m.n) && (m.l < 0.6 || !c || own.has(pc(m.n)))) return m; const n = [0, -1, 1, -2, 2, -3, 3, -4, 4].map(d => m.n + d).find(x => (own?.has(pc(x)) || m.l < 0.6 && key.pcs.has(pc(x))) && !rub(x)); return n === undefined ? m : { ...m, n }; });
}
// a second voice was written into the pauses of the old tune: where it now talks over the new one, it is silent
function beside(q, p, H, id) {
  const F = facts(p), backs = F.tracks.filter(t => t.part === 'backing' && t.kind === 'notes' && !t.mute), spans = H.spans.map(s => [s.t, s.t + s.len]), bad = x => checks(x, spans).length; let r = q; for (const t of backs) for (const s of H.spans) {
    const own = sounding(r, t.id, s.t, s.t + s.len).filter(m => m.t >= s.t - EPS); if (!own.length || own.some(m => m.m.w)) continue; const tune = sounding(r, id, s.t, s.t + s.len), over = own.filter(m => tune.some(n => Math.min(n.t + n.m.l, m.t + m.m.l) - Math.max(n.t, m.t) > 0.12 && [1, 2, 10, 11].includes(Math.abs(n.n - m.n) % 12) || Math.abs(n.t - m.t) < 0.05 && n.n === m.n)); if (!over.length) continue; const tr = index(r).tracks.get(t.id).tr || 0, left = own.filter(m => !over.includes(m)); r = emptied(r, t.id, s); if (left.length) [r] = lay(r, t.id, left.map(m => ({ ...m.m, t: round(m.t - s.t), n: m.n - tr })), s.t, s.len, t.name); r = prepare(r);
  } return bad(r) <= bad(q) ? r : q;
}

const PLANS = { lift: ['One high note', 'Says it three times, then climbs to one high note'], open: ['The leap that opens', 'The same leap, wider each time'], reply: ['The answer goes up', 'Two answers fall, the third one rises'], back: ['Back to the start', 'Climbs, then ends with its own beginning'] };
// Blind readers' marks: README, "Five tunes for a hook". The leap is looked for first, or a tune that begins like it takes its place; the one high note is heard first
const SET = ['leap', 'lift', 'reply', 'back', 'lift'], INSTEAD = ['reply', 'back', 'lift', 'open'];
function* ideas(p, H, { seed = 0, plan = null } = {}) {
  const chords = chordsOf(p), chord = t => chords.findLast(c => c.at <= H.from + t + 0.02 && c.name) || null, held = p.tracks.filter(t => t.kind === 'notes' && !t.mute && t.id !== H.track && t.role !== 'fx').flatMap(t => sounding(p, t.id, H.from, H.from + 32).map(s => ({ a: s.t - H.from, z: s.t - H.from + s.m.l, n: s.n }))), own = [...`${p.key}${p.bpm}${chords.slice(0, 8).map(c => c.name)}`].reduce((a, c) => (a * 33 + c.charCodeAt(0)) >>> 0, 7), drums = strikes(p, sounding, facts, H.from);
  const written = (kind, more) => writing({ key: H.key, chord, held, drums, centre: H.centre + 2, low: 60, high: 77, seed: own % 9973 + seed * 101 + more * 37, plan: kind, many: plan ? 400 : 160 }), found = [], base = checks(p).length, start = x => x.notes.filter(m => m.t < 8);
  const unlike = x => found.length ? Math.max(...found.map(o => Math.max(alikeStarts(start(o), start(x)), alikeStarts(o.notes, x.notes)))) : 0, one = function* (kind) {
    if (kind === 'leap') { const [x] = five(p, H, { seed, old: true, only: 'leap' }); if (!x || unlike(x) >= 0.6) return false; found.push(x); return true; }
    for (let more = 0; more < 3; more++) for (const x of (yield* written(kind, more)).slice(0, 200).map(x => ({ x, like: unlike(x) })).filter(o => o.like < 0.6).sort((a, b) => b.x.worth - b.like * 1.2 - a.x.worth + a.like * 1.2).slice(0, 12).map(o => o.x)) {
      const again = found.filter(o => o.plan === kind).length, [title, about] = PLANS[kind], project = withTune(p, H, x.notes, title); yield; if (!project || checks(project).length > base) { yield; continue; } found.push({ id: `${kind}-${seed}-${found.length}`, kind, plan: kind, seed, title: again ? `${title} ${again + 1}` : title, about, notes: x.notes, facts: measured(x.notes, p.bar, H.bars), project }); return true;
    } return false;
  };
  const inOrder = () => plan ? [...found] : [...found.filter(o => o.kind === 'lift').slice(0, 1), ...found.filter((o, i, l) => o !== l.find(x => x.kind === 'lift'))];
  for (const [i, k] of (plan ? Array(5).fill(plan) : SET).entries()) if ((yield* one(k)) && (plan || i)) yield inOrder();
  if (!plan) for (const k of INSTEAD) if (found.length < 5 && (yield* one(k))) yield inOrder(); return inOrder();
}

/** five tunes that cannot be mistaken for one another. more: five of one kind, from there on */
export function five(p, H, how) { const work = writeFive(p, H, how); for (;;) { const r = work.next(); if (r.done) return r.value; } }
/** the same piece by piece, for a page that must not stand still: yields the tunes there are so far, or nothing where one can take a breath; returns them all */
export function* writeFive(p, H, { seed = 0, kind = null, old = false, only = null } = {}) {
  if (!old && p.bar === 4 && H.bars === LONG && !only && (!kind || PLANS[kind])) { const l = yield* ideas(p, H, { seed, plan: kind }); if (l.length === 5 || kind) return l; const start = x => x.notes.filter(m => m.t < 8); for (const x of five(p, H, { seed, old: true })) if (l.length < 5 && !l.some(o => o.kind === x.kind || alikeStarts(start(o), start(x)) >= 0.6 || alikeStarts(o.notes, x.notes) >= 0.6)) l.push(x); return l; }
  const own = [...`${p.key}${p.bpm}${chordsOf(p).slice(0, 8).map(c => c.name)}`].reduce((a, c) => (a * 33 + c.charCodeAt(0)) >>> 0, 7), list = kind ? [1, 2, 3, 4, 5].map(k => [kind, seed + k]) : ORDER.map((k, i) => [k, seed + (own >>> (3 * i)) % 60]);
  const wrong = x => checks(x).length, base = wrong(p), tries = [0, 1, 2, 3, 4].flatMap(other => [0, 2, -2, 4, -4, -6].map(up => [up, other]));
  const had = [], found = []; for (const [k, s] of list) { if (only && k !== only) continue; for (const [up, other] of tries) { const notes = hookTune(p, { ...H, centre: H.centre + up }, k, s + other); if (!notes) break; const said = measured(notes, p.bar, H.bars); const middle = notes.map(m => m.n).sort((a, b) => a - b)[notes.length >> 1]; if (notes.filter(m => m.n === said.top).length > 1 || said.top - middle < 3 || said.pitches < 4) continue; if (said.low < 55 || said.top > 79 || said.wide > 17 || !kind && found.some(o => o.facts.peak === said.peak) || had.some(h => kind ? alikeStarts(h, notes) > 0.98 && h.every((m, i) => m.n === notes[i]?.n) : alikeStarts(h, notes) >= 0.6)) continue; const project = withTune(p, H, notes, KINDS[k].name); if (!project || wrong(project) > base) continue; had.push(notes); found.push({ id: `${k}-${s}`, kind: k, seed: s, title: KINDS[k].name, about: KINDS[k].about, notes, facts: said, project }); yield [...found]; break; } } return found;
}

const num = x => String(+x.toFixed(2));
export function question(p, H, had) {
  const { key, from, bars } = H, chords = chordsOf(p), name = n => noteName(n, key), line = l => [0, 1].map(b => l.filter(m => Math.floor(m.t / p.bar + 0.004) === b).map(m => `${num(m.t - b * p.bar + 1)} ${name(m.n)}`).join(', ') || 'rest').join(' | '), end = chords.findLast(c => c.name && c.at < from + bars * p.bar - 0.01), home = !end || end.pcs.has(key.tonic) ? 'home on the key note at the end' : `the last note a note of ${end.name}, the last chord`;
  return `Write one tune for the hook of a song, to be sung over chords that are there. Key ${p.key}, ${p.bpm} beats per minute, ${num(p.bar)} beats in a bar, ${bars} bars. The first beat is 1.${isCompound(p) ? ' Every beat falls into three: notes begin at .0, .33 or .67 of a beat.' : ''}
Chords: ${Array.from({ length: bars }, (_, b) => `bar ${b + 1} ${chords.filter(c => c.name && c.at < from + (b + 1) * p.bar - 0.01 && c.at + c.len > from + b * p.bar + 0.01).map(c => c.name).join(' ')}`).join(', ')}.
These tunes are there already (first two bars of each). Yours must have another rhythm and another shape:
${had.map(c => `- ${c.title}: ${line(c.notes.filter(m => m.t < 2 * p.bar - 0.01))}`).join('\n')}

One voice, between ${name(H.centre - 8)} and ${name(H.centre + 9)}. A short figure that comes back, one single highest note, at least one real pause in every two bars, ${home}. A tune to sing, not a broken chord. Long notes and first beats take notes of the chord. It must be your own, never a line from an existing song.
Answer with JSON only: {"title": "at most four plain words", "notes": [[bar, beat, "C5", length in beats], ...]}`;
}
/** Claude's answer as a tune, or null when it does not fit */
export function answered(p, H, a, had = []) {
  const long = H.bars * p.bar, l = (Array.isArray(a?.notes) ? a.notes : []).slice(0, 120).flatMap(m => { const [b, t, name, len] = Array.isArray(m) ? m : [], n = typeof name === 'string' ? pitch(name) : null, at = (Number(b) - 1) * p.bar + Number(t) - 1; return n === null || !Number.isFinite(at) || at < -EPS || at > long - 0.1 || !(Number(len) > 0) ? [] : [{ t: round(at), l: round(clamp(Number(len), 0.1, p.bar * 2)), n, v: 1 }]; }).sort((x, y) => x.t - y.t).filter((m, i, all) => !i || m.t - all[i - 1].t > 0.05); if (l.length < 6 || l.length < (a?.notes?.length || 0) * 0.8) return null;
  const notes = l.map((m, i) => ({ ...m, l: round(Math.min(m.l, (l[i + 1]?.t ?? long) - m.t)) })), said = measured(notes, p.bar, H.bars); if (said.low < 52 || said.top > 84 || had.some(c => alikeStarts(c.notes, notes) > 0.95 && c.notes.every((m, i) => m.n === notes[i]?.n))) return null; const title = typeof a.title === 'string' && a.title.trim() ? a.title.trim().replace(/\s+/g, ' ').slice(0, 40) : 'From Claude', project = withTune(p, H, notes, `${title}, by Claude`); return project && checks(project).length <= checks(p).length ? { id: `claude ${had.length}`, by: 'claude', title, about: 'Written by Claude', notes, facts: said, project } : null;
}
