// What Ghostwriter knows before it writes: the open loop bar by bar, where the next bars begin, which chords sound there, what the others play. Pure.
// All pitches here are the ones heard (block and instrument pitch included); all times are beats of the loop.
import { index, round, rowOf } from '../model.js';
import { chordsOf, readChord } from '../brain/harmony.js';
import { sounding } from '../score.js';
import { isCompound, parseKey } from '../theory.js';

export const EPS = 1e-3, mod = (a, n) => ((a % n) + n) % n, pc = n => mod(Math.round(n), 12), clamp = (x, a, b) => Math.min(Math.max(x, a), b);
/** the same numbers for the same place: an idea that is shown again is the same idea */
export function dice(seed) { let a = (seed * 2654435761 + 0x9e3779b9) >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const middle = l => { const s = [...l].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : 0; };

/** do notes ring on over the next ones, as on a music box? */
export const rings = (notes, kind) => kind !== 'chords' && notes.filter((m, i) => notes[i + 1] && m.t + m.l > notes[i + 1].t + 0.15).length > notes.length * 0.25;
/** what a loop is made of: 'drums', 'bass', 'chords' (several notes at once), 'arp' (a broken chord in steady notes), 'melody' */
function kindOf(track, notes, key) {
  if (track.kind === 'drums') return 'drums'; if (track.role === 'bass') return 'bass'; if (!notes.length) return /^(chords|pad)$/.test(track.role) ? 'chords' : 'melody';
  const starts = new Set(notes.map(n => Math.round(n.t * 16))); if (notes.length / starts.size >= 1.6) return 'chords'; if (track.role === 'vocal') return 'melody'; if (middle(notes.map(n => n.n)) < 47) return 'bass';
  let leaps = 0; for (let i = 1; i < notes.length; i++) if (Math.abs(notes[i].n - notes[i - 1].n) > 2) leaps++; return notes.length >= 6 && leaps / (notes.length - 1) > 0.7 && !/^(lead|backing)$/.test(track.role) ? 'arp' : 'melody';
}

/**
 * {q, track, clip, shift, base, bar, phase, key, notes, kind, used: how many bars have something, at: where the next bars begin (before 0 in an empty loop that starts inside a bar), free: whole bars that are empty behind it inside the loop, bars: [[notes, times from the bar's start], ...]}
 * Bars are the song's bars: a loop that begins in the middle of one has a first bar that is not whole.
 */
export function read(p, { pattern, clip, at }) {
  const x = index(p), q = x.pats.get(pattern), track = q && x.tracks.get(q.track); if (!q || track.kind === 'audio') return null; const c = x.clips.get(clip), own = c?.p === q.id ? c : x.uses.get(q.id)[0] || null, drums = track.kind === 'drums';
  const shift = drums ? 0 : (own?.tr || 0) + (track.tr || 0), base = own ? own.t - (own.off || 0) : 0, { bar } = p, phase = mod(base + EPS, bar) - EPS, key = parseKey(p.key);
  const notes = q.notes.filter(n => n.t < q.len - EPS).map(n => ({ t: n.t, n: n.n + shift, l: n.l, v: n.v ?? 1, x: n.x || 0, b: n.b || 0, i: n.i, ...(drums ? { row: rowOf(track, n) } : {}) })).sort((a, b) => a.t - b.t || a.n - b.n), kind = kindOf(track, notes, key);
  const line = k => round(k * bar - phase), barAt = t => Math.floor((t + phase) / bar + 0.004), last = notes.length ? Math.max(...notes.map(n => barAt(drums || rings(notes, kind) ? n.t : Math.max(n.t, n.t + n.l - 0.35)))) : -1;   // a note that only just touches the next bar does not fill it
  const next = at === undefined ? last + 1 : Math.max(Math.round((at + phase) / bar), 0), start = line(next), before = notes.filter(n => n.t < start - EPS), bars = Array.from({ length: next }, (_, k) => before.filter(n => barAt(n.t) === k).map(n => ({ ...n, t: round(n.t - line(k)) })));
  let first = bars.findIndex(b => b.length); if (first < 0) first = next; return { p, q, track, clip: own, shift, base, bar, phase, key, notes: before, kind, drums, at: start, next, first, used: next - first, bars, line, barAt, free: Math.max(Math.floor((q.len - start) / bar + 0.004), 0), compound: isCompound(p) };
}

/** which positions of a bar carry weight: 1 the first beat, 0.8 the middle, 0.6 the other beats, 0.3 half beats, 0.1 the rest */
export function weight(c, t) { const near = (a, b) => Math.abs(a / b - Math.round(a / b)) * b < 0.04, u = mod(t + 0.02, c.bar) - 0.02; return near(u, c.bar) ? 1 : near(u, c.bar / 2) && (c.bar === 4 || c.bar === 2) ? 0.8 : near(u, 1) ? 0.6 : near(u, c.compound ? 1 / 3 : 0.5) ? 0.3 : 0.1; }

const NONE = { name: null, root: null, pcs: new Set(), bass: null, sure: 0 };
/** the chords between two beats of the song as these instruments play them. Only this stretch is worked out: it has to be there at once */
function heardChords(p, tracks, from, to) {
  if (!tracks.length || to <= from) return []; const own = new Set(tracks.map(t => t.id)), x = index(p), clips = p.clips.filter(c => own.has(x.pats.get(c.p).track) && c.t < to - EPS && c.t + c.len > from + EPS).map(c => ({ ...c, t: round(c.t - from), len: round(Math.min(c.len, to - c.t)) })); if (!clips.length) return []; const key = parseKey(p.key);
  const { brain, ...rest } = p, use = new Set(clips.map(c => c.p)); return chordsOf({ ...rest, tracks, clips, patterns: p.patterns.filter(q => use.has(q.id)), length: to - from }).map(c => ({ ...c, at: c.at + from })).reduce((l, c) => { const o = l.at(-1), start = Math.abs(c.at / p.bar - Math.round(c.at / p.bar)) < EPS; if (o?.name && c.name && !start && (c.len < Math.min(p.bar / 2, 2) || ![...c.pcs].every(q => key.pcs.has(q)))) l[l.length - 1] = { ...o, len: c.at + c.len - o.at }; else l.push(c); return l; }, []);   // a chord that only passes inside a bar is no new harmony
}
/**
 * Chord by beat of the loop, for what is there and for the next `len` beats: from the other instruments where they play, from the loop itself where they do not.
 * given(t): only what the others or the person say. past: one chord per bar that is there; next: one per new bar, null where nobody says anything yet.
 */
export function harmony(c, len) {
  const { p, base, at, bar, track } = c, from = Math.max(base + c.line(Math.max(c.next - 8, 0)), 0), end = base + at + len, others = p.tracks.filter(t => t.id !== track.id && t.kind === 'notes' && !t.mute && t.role !== 'vocal'), theirs = heardChords(p, others, Math.floor(from), Math.ceil(end));
  const mine = c.drums ? [] : heardChords({ ...p, clips: [{ id: '~', p: c.q.id, t: Math.max(base, 0), off: Math.max(-base, 0), len: Math.max(c.at - Math.max(-base, 0), 0.1), tr: c.clip?.tr || 0 }] }, [{ ...track, mute: false, role: track.role === 'vocal' ? 'lead' : track.role }], Math.floor(from), Math.ceil(base + at)), fixed = p.brain?.chords || {};
  const find = (l, t) => { for (let i = l.length - 1; i >= 0; i--) if (l[i].at <= t + 0.02) return l[i].at + l[i].len > t + 0.02 && l[i].name !== null ? l[i] : null; return null; };
  const given = t => { const s = base + t, named = fixed[Math.floor(s / bar + 0.004) + 1], r = named && readChord(typeof named === 'string' ? named : named.name); return r ? { ...r, sure: 1 } : find(theirs, s); }, get = t => given(t) || (t < at - EPS ? find(mine, base + t) : null);
  const past = c.bars.map((_, k) => get(Math.max(c.line(k), 0)) || get(c.line(k) + bar / 2)), next = Array.from({ length: Math.round(len / bar) }, (_, k) => get(at + k * bar) || get(at + (k + 0.5) * bar)); return { get, given, past, next, theirs: theirs.length > 0 };
}
export const triad = (key, degree) => { const s = [...key.pcs].map(n => mod(n - key.tonic, 12)).sort((a, b) => a - b), at = k => mod(key.tonic + s[mod(k, 7)], 12), root = at(degree - 1), pcs = [root, at(degree + 1), at(degree + 3)]; return { root, pcs: new Set(pcs), bass: root, degree, sure: 0.5, name: '' }; };
export const degreeOf = (key, root) => { const s = [...key.pcs].map(n => mod(n - key.tonic, 12)).sort((a, b) => a - b), d = s.indexOf(mod(root - key.tonic, 12)); return d < 0 ? null : d + 1; };
export const isMinor = key => key.pcs.has(mod(key.tonic + 3, 12));

const GO = { major: { 1: [6, 4, 5], 2: [5, 4], 3: [6, 4], 4: [5, 1, 2], 5: [6, 1, 4], 6: [4, 2, 5], 7: [1] }, minor: { 1: [6, 4, 7], 2: [5], 3: [7, 6, 4], 4: [7, 5, 1], 5: [1, 6], 6: [7, 3, 4], 7: [1, 3, 6] } };
/** chords for new bars where nobody says anything: the row that was heard goes round again (way 0), or goes on in the key (1, 2). close: 'full' ends at home, 'half' on the way there */
export function planned(c, past, n, way, close, end) {
  const { key } = c, table = GO[isMinor(key) ? 'minor' : 'major'], known = past.filter(Boolean), out = []; const L = past.length >= 4 ? 4 : past.length >= 2 ? 2 : 1, round_ = i => past[past.length - L + (i % L)] || known.at(-1) || triad(key, 1);
  if (way === 0) { for (let i = 0; i < n; i++) out.push(round_(i)); } else { let d = degreeOf(key, (known.at(-1) || triad(key, 1)).root) || 1; for (let i = 0; i < n; i++) { const row = table[d]; d = row[(way - 1 + (i > 1 ? 1 : 0)) % row.length]; out.push(triad(key, d)); } }
  if (close && n > 1 && (way || end)) { out[n - 1] = triad(key, close === 'full' ? 1 : 5); if (degreeOf(key, out[n - 2].root) === out[n - 1].degree) out[n - 2] = triad(key, 4); } return out;
}

/** what the other instruments hold at a beat of the song: pitches, for telling clashes */
export function around(c, len) {
  const from = c.base + c.at, l = []; for (const t of c.p.tracks) if (t.kind === 'notes' && t.id !== c.track.id && !t.mute) for (const s of sounding(c.p, t.id, Math.max(from - c.bar * 2, 0), from + len)) l.push({ a: s.t - c.base, z: s.t - c.base + Math.min(s.m.l, s.c.t + s.c.len - s.t), n: s.n, role: t.role });
  return (a, z) => l.filter(s => s.a < z - 0.12 && s.z > a + 0.12);
}

/** beats that are free behind the open block, for every place that would grow with the loop: up to the next block of the same instrument */
export function roomBehind(p, pattern) {
  const x = index(p), q = x.pats.get(pattern); let room = Infinity; for (const c of x.uses.get(pattern) || []) if (Math.abs((c.off || 0) + c.len - q.len) < EPS) for (const k of x.lanes.get(q.track)) if (k.id !== c.id && !k.mute && k.t + k.len > c.t + c.len + EPS) room = Math.min(room, Math.max(k.t - c.t - c.len, 0)); return room;
}
export { round };
