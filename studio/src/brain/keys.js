// Keys as musicians write them, and the key that the notes of a song are in. Pure functions.
import { parseKey } from '../theory.js';

const mod = (a, n) => ((a % n) + n) % n, LETTERS = 'CDEFGAB', NATURAL = [0, 2, 4, 5, 7, 9, 11], FLATS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'], SHARPS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
/** how many letters above the tonic a note is written that lies so many semitones above it: a fourth is raised, everything else is lowered */
const STEPS = [0, 1, 1, 2, 2, 3, 3, 4, 5, 5, 6, 6];
const written = (letter, pc) => { const a = mod(pc - NATURAL[letter] + 6, 12) - 6; return Math.abs(a) > 1 ? null : LETTERS[letter] + (a < 0 ? 'b' : a > 0 ? '#' : ''); };
const tonic = key => { const m = /^\s*([A-G])/.exec(key.name || ''); return m ? LETTERS.indexOf(m[1]) : 0; }, plain = (pc, key) => (key.flats ? FLATS : SHARPS)[pc];
/** the name of a pitch class in a key (parseKey): Cb and not B in Gb major, E# in F# major; notes outside the key get their simple name */
export function spell(pc, key) {
  pc = mod(Math.round(pc), 12); const s = mod(pc - key.tonic, 12), n = written((tonic(key) + STEPS[s]) % 7, pc); if (!n) return plain(pc, key);
  return key.pcs.has(pc) || !/^([CF]b|[EB]#)$/.test(n) ? n : plain(pc, key);
}
/** a note of a chord, written as the interval it is above the root: the third of A7 is C#, also in F major */
export function spellIn(pc, root, name, key) {
  const s = mod(pc - root, 12), n = written((LETTERS.indexOf(name[0]) + [0, 1, 1, 2, 2, 3, 4, 4, 4, 5, 6, 6][s]) % 7, mod(pc, 12)); return n && (key.pcs.has(mod(pc, 12)) ? n === spell(pc, key) || !/^([CF]b|[EB]#)$/.test(n) : !/^([CF]b|[EB]#)$/.test(n)) ? n : spell(pc, key);
}
/** the seven notes of a key from its tonic up, as they are written */
export const scaleOf = key => [...key.pcs].sort((a, b) => mod(a - key.tonic, 12) - mod(b - key.tonic, 12)).map(pc => spell(pc, key));
/** 'gb  Major', 'F#m', 'a min', 'C dorian' -> 'Gb major', 'F# minor', ...; null when it is no key */
export function readKey(text) {
  const m = /^\s*([A-Ga-g])\s*([#♯b♭]|sharp|flat)?\s*([A-Za-z ]*?)\s*$/.exec(text || ''); if (!m) return null; const w = m[3] === 'M' ? 'major' : m[3].toLowerCase().replace(/\s+/g, ' ');
  const mode = { '': 'major', maj: 'major', major: 'major', dur: 'major', m: 'minor', min: 'minor', minor: 'minor', moll: 'minor', 'natural minor': 'minor', aeolian: 'minor', ionian: 'major', dorian: 'dorian', mixolydian: 'mixolydian', lydian: 'lydian', phrygian: 'phrygian', 'harmonic minor': 'harmonic minor' }[w]; if (!mode) return null;
  return `${m[1].toUpperCase()}${/^([#♯]|sharp)$/.test(m[2] || '') ? '#' : m[2] ? 'b' : ''} ${mode}`;
}

// how much each step of the scale counts in music in a major and in a minor key
const MAJOR = [5, 1.8, 3.5, 1.8, 4.5, 4, 1.8, 4.6, 1.8, 3.5, 1.4, 3.8], MINOR = [5, 1.8, 3.5, 4.5, 1.8, 4, 1.8, 4.6, 3.6, 1.6, 3.4, 2.4], NAMES = { major: ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'], minor: ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'] };
const like = (h, w, k) => { let mh = 0, mw = 0; for (let i = 0; i < 12; i++) { mh += h[i] / 12; mw += w[i] / 12; } let a = 0, b = 0, c = 0; for (let i = 0; i < 12; i++) { const x = h[(i + k) % 12] - mh, y = w[i] - mw; a += x * y; b += x * x; c += y * y; } return b ? a / Math.sqrt(b * c) : 0; };
/**
 * The key that these notes are in. tones: how long each of the 12 pitch classes sounds; roots: how long chords stand on each; last: the root the song ends on, first: the one it begins with.
 * -> {name, tonic, mode, sure 0..1, all: [{name, tonic, mode, score}] best first} or null when there is too little to tell
 */
export function hearKey(tones, roots = null, last = null, first = null) {
  const sum = tones.reduce((a, x) => a + x, 0); if (sum < 1 || tones.filter(x => x > sum * 0.02).length < 3) return null; const all = [], rs = roots ? Math.max(roots.reduce((a, x) => a + x, 0), 1e-6) : 1;
  for (const [mode, w] of [['major', MAJOR], ['minor', MINOR]]) for (let k = 0; k < 12; k++) { const third = mode === 'major' ? 4 : 3; all.push({ name: `${NAMES[mode][k]} ${mode}`, tonic: k, mode, score: like(tones, w, k) + (roots ? 0.5 * roots[k] / rs + 0.15 * roots[(k + 7) % 12] / rs + 0.1 * roots[(k + 5) % 12] / rs : 0) + (last === k ? 0.12 : 0) + (first === k ? 0.08 : 0) - (tones[(k + third) % 12] < tones[(k + 7 - third) % 12] ? 0.06 : 0) }); }
  all.sort((a, b) => b.score - a.score); const many = tones.filter(x => x > sum * 0.02).length, clear = Math.min(Math.max((all[0].score - all[1].score) * 4, 0), 1);
  return { ...all[0], sure: clear * (many > 4 ? 1 : many > 3 ? 0.5 : 0.2), all };   // three or four different notes fit many keys
}
/** G# major is written Ab major: where a key would need double sharps, its other name */
export function simpleKey(name) { const k = parseKey(name), l = scaleOf(k); if (new Set(l.map(n => n[0])).size === 7) return name; const m = /^\S+\s*(.*)$/.exec(name), other = [...FLATS, ...SHARPS].filter(n => mod(NATURAL[LETTERS.indexOf(n[0])] + (n[1] === '#' ? 1 : n[1] === 'b' ? -1 : 0), 12) === k.tonic).map(n => `${n} ${m[1]}`).find(n => new Set(scaleOf(parseKey(n)).map(x => x[0])).size === 7); return other || name; }
/** how much of the sound lies in a key, 0..1 */
export const inside = (tones, key) => { let a = 0, s = 0; for (let i = 0; i < 12; i++) { s += tones[i]; if (key.pcs.has(i)) a += tones[i]; } return s ? a / s : 1; };
export { parseKey };
