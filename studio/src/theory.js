// Keys, note names, bar:beat positions and grid sizes.

const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const MODES = {
  major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], mixolydian: [0, 2, 4, 5, 7, 9, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11], phrygian: [0, 1, 3, 5, 7, 8, 10], 'harmonic minor': [0, 2, 3, 5, 7, 8, 11],
};
const RELATIVE = { major: 0, dorian: 2, phrygian: 4, lydian: 5, mixolydian: 7, minor: 9, 'harmonic minor': 9 };
const SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const mod = (a, n) => ((a % n) + n) % n;

/** 'Ab major' -> {tonic: 8, pcs: Set of pitch classes, flats: true, name} */
export function parseKey(text) {
  const m = /^\s*([A-G])([#b♯♭]?)\s+(.+?)\s*$/.exec(text || '') || [0, 'C', '', 'major'], mode = MODES[m[3].toLowerCase()] ? m[3].toLowerCase() : 'major';
  const tonic = mod(PC[m[1]] + (/[#♯]/.test(m[2]) ? 1 : m[2] ? -1 : 0), 12), rel = mod(tonic - RELATIVE[mode], 12);
  return { tonic, pcs: new Set(MODES[mode].map(s => (tonic + s) % 12)), flats: m[2] ? !/[#♯]/.test(m[2]) : [5, 10, 3, 8, 1].includes(rel), name: text };
}
export const noteName = (n, key) => { const r = Math.round(n); return (key && key.flats ? FLAT : SHARP)[mod(r, 12)] + (Math.floor(r / 12) - 1); };
export const inKey = (n, key) => key.pcs.has(mod(Math.round(n), 12));
/** inKey, and in minor the note a half step under the key note, too: it leads home, and the major chord on the fifth step needs it */
export const belongs = (n, key) => inKey(n, key) || /\bminor$/i.test(key.name || '') && mod(Math.round(n) - key.tonic, 12) === 11;
export const isBlack = n => [1, 3, 6, 8, 10].includes(mod(Math.round(n), 12));

/** `steps` scale steps up or down: always ends in the key, also from a note outside it (its first step goes to the next note of the key) */
export function stepInKey(n, steps, key) {
  let at = n, left = Math.abs(steps); const dir = Math.sign(steps);
  while (left > 0) { at += dir; if (inKey(at, key)) left--; }
  return at;
}

/** compound metres count the dotted quarter: a beat has three 8ths */
export const isCompound = p => /^\s*(6|9|12)\/8/.test(p.meter || '');
/** grid sizes offered for this song: [{id, label, beats}] */
export function grids(p) {
  const c = isCompound(p);
  return [{ id: 'bar', label: 'Bar', beats: p.bar }, { id: 'beat', label: 'Beat', beats: 1 }, { id: '8', label: '8th', beats: c ? 1 / 3 : 1 / 2 },
    { id: '16', label: '16th', beats: c ? 1 / 6 : 1 / 4 }, ...(c ? [] : [{ id: '3', label: 'Triplet', beats: 1 / 3 }]), { id: '32', label: '32nd', beats: c ? 1 / 12 : 1 / 8 }, { id: 'off', label: 'Off', beats: 0 }];
}
/** a song without this grid (triplets in 6/8, say) gets its 8ths */
export const gridOf = (p, id) => { const g = grids(p); return g.find(x => x.id === id) || g[2]; };
export const gridBeats = (p, id) => gridOf(p, id).beats;
/** the timeline's own choice: the finest grid whose steps are wide enough to aim at (`least` px), whole bars at the most, 16ths at the least */
export const autoBeats = (p, zx, least = 10) => ['16', '8', 'beat', 'bar'].map(id => gridBeats(p, id)).find(b => b * zx >= least) || p.bar;
export const snapTo = (beat, grid) => grid > 0 ? Math.round(beat / grid) * grid : beat;
/** where something of a bar or more lies when it is let go: close to a bar line it means the bar line, unless a grid was chosen. zx: pixels for a beat */
export const snapBar = (beat, bar, zx) => { const line = Math.round(beat / bar) * bar; return Math.abs(beat - line) <= Math.min(Math.max(0.6, 12 / zx), bar / 4) ? line : null; };
export const snapDown = (beat, grid) => grid > 0 ? Math.floor(beat / grid + 1e-6) * grid : beat;

/** song position as people count it: bar 37, beat 3 -> '37.3' */
export function barBeat(beat, p) { const b = Math.max(beat, 0) + 1e-6, bar = Math.floor(b / p.bar); return `${bar + 1}.${Math.floor(b - bar * p.bar) + 1}`; }
export const barOf = (beat, p) => Math.floor(Math.max(beat, 0) / p.bar + 1e-6) + 1;
export const clock = (beat, p) => { const s = Math.max(beat, 0) * 60 / p.bpm + 1e-6; return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`; };
