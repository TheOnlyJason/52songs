// People to try the band on, made up: riffs in many shapes, played loosely, drifting, louder and softer, with mistakes and pauses.
//   for (const e of play(riff, {bpm, loose, drift, ...})) -> {t, n, v, len, beat}      seconds, pitch, level, seconds held, the beat it was meant for
/** seconds that do not depend on the run */
export const dice = seed => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export const bell = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
/** key: pitch classes a listener would name; bar: beats; notes: [beat, pitch or [pitches], length, level?] */
export const RIFFS = {
  minorWalk: { key: 'A minor', len: 8, bar: 4, notes: [[0, 57, 1], [1, 60, 0.5], [1.5, 62, 0.5], [2, 64, 1.5], [3.5, 62, 0.5], [4, 60, 1], [5, 57, 0.5], [5.5, 55, 0.5], [6, 57, 2]] },
  funk: { key: 'E minor', len: 4, bar: 4, notes: [[0, 52, 0.25, 1], [0.75, 52, 0.25], [1.5, 55, 0.5], [2.25, 57, 0.25], [2.75, 55, 0.25], [3, 52, 0.5, 0.9], [3.5, 50, 0.5]] },
  chordsPop: { key: 'C major', len: 16, bar: 4, notes: [0, 4, 8, 12].flatMap((b, i) => { const c = [[48, 64, 67, 72], [43, 62, 67, 71], [45, 60, 64, 69], [41, 60, 65, 69]][i]; return [[b, c, 1.5, 0.9], [b + 1.5, c.slice(1), 1, 0.7], [b + 3, c.slice(1), 1, 0.7]]; }) },
  quarters: { key: 'D minor', len: 8, bar: 4, notes: [[0, 50, 1, 0.9], [1, 57, 1], [2, 53, 1], [3, 57, 1], [4, 48, 1, 0.9], [5, 55, 1], [6, 52, 1], [7, 55, 1]] },
  slowChords: { key: 'F major', len: 16, bar: 4, notes: [[0, [53, 57, 60], 3, 0.8], [3, 65, 1], [4, [50, 57, 62], 3, 0.8], [7, 65, 1], [8, [46, 58, 62], 3, 0.8], [11, 65, 1], [12, [48, 58, 64], 2, 0.8], [14, 60, 1], [15, 62, 1]] },
  sixteenths: { key: 'G minor', len: 4, bar: 4, notes: [55, 58, 62, 58, 55, 58, 62, 65, 53, 57, 60, 57, 53, 57, 60, 62].map((n, i) => [i / 4, n, 0.25, i % 4 ? 0.65 : 0.9]) },
  shuffle: { key: 'E minor', len: 8, bar: 4, notes: [[0, 52, 0.6, 0.9], [2 / 3, 52, 0.3], [1, 55, 0.6], [5 / 3, 57, 0.3], [2, 58, 0.6, 0.9], [8 / 3, 57, 0.3], [3, 55, 1], [4, 52, 0.6, 0.9], [14 / 3, 55, 0.3], [5, 57, 0.6], [17 / 3, 55, 0.3], [6, 52, 1.5]] },
  offbeat: { key: 'A minor', len: 8, bar: 4, notes: [[0, 45, 0.5, 1], [0.5, [60, 64, 69], 0.3], [1.5, [60, 64, 69], 0.3], [2, 45, 0.5, 0.9], [2.5, [60, 64, 69], 0.3], [3.5, [60, 64, 69], 0.3], [4, 41, 0.5, 1], [4.5, [60, 65, 69], 0.3], [5.5, [60, 65, 69], 0.3], [6, 43, 0.5, 0.9], [6.5, [59, 62, 67], 0.3], [7.5, [59, 62, 67], 0.3]] },
  tresillo: { key: 'C minor', len: 4, bar: 4, notes: [[0, 48, 0.75, 1], [0.75, 55, 0.75], [1.5, 60, 0.5], [2, 58, 0.75, 0.9], [2.75, 55, 0.75], [3.5, 51, 0.5]] },
  waltz: { key: 'D major', len: 6, bar: 3, notes: [[0, 50, 1, 1], [1, [62, 66], 1, 0.6], [2, [62, 66], 1, 0.6], [3, 45, 1, 1], [4, [61, 64], 1, 0.6], [5, [61, 64], 1, 0.6]] },
  seven: { key: 'E minor', len: 7, bar: 7, notes: [[0, 52, 1, 1], [1, 55, 0.5], [1.5, 57, 0.5], [2, 59, 1], [3, 57, 0.5], [3.5, 55, 0.5], [4, 52, 1, 0.95], [5, 50, 1], [6, 50, 0.5], [6.5, 51, 0.5]] },
  five: { key: 'A minor', len: 5, bar: 5, notes: [[0, 45, 1.5, 1], [1.5, 52, 0.5], [2, 55, 1], [3, 57, 1, 0.95], [4, 55, 0.5], [4.5, 52, 0.5]] },
  pickup: { key: 'G major', len: 8, bar: 4, start: 7, notes: [[0, 67, 1, 0.95], [1, 64, 0.5], [1.5, 62, 0.5], [2, 59, 1], [3, 62, 1], [4, 64, 1, 0.95], [5, 62, 0.5], [5.5, 59, 0.5], [6, 55, 1], [7, 62, 0.5], [7.5, 64, 0.5]] },
  sparse: { key: 'C# minor', len: 8, bar: 4, notes: [[0, [49, 56], 2, 0.9], [2.5, 64, 0.5], [3, 63, 1], [4, [45, 57], 2, 0.9], [6.5, 61, 0.5], [7, 59, 1]] },
  boogie: { key: 'A minor', len: 4, bar: 4, notes: [[0, 45, 0.5, 0.9], [0.5, 45, 0.5], [1, 52, 0.5], [1.5, 45, 0.5], [2, 55, 0.5, 0.9], [2.5, 45, 0.5], [3, 52, 0.5], [3.5, 50, 0.5]] },
  longLine: { key: 'Eb major', len: 16, bar: 4, notes: [[0, 63, 1.5], [1.5, 65, 0.5], [2, 67, 2], [4, 70, 1], [5, 67, 1], [6, 65, 2], [8, 63, 1], [9, 62, 0.5], [9.5, 63, 0.5], [10, 65, 1.5], [11.5, 67, 0.5], [12, 63, 2], [14, 58, 1], [15, 60, 1]] },
};
export const NAMES = Object.keys(RIFFS), TEMPO = { minorWalk: 92, funk: 104, chordsPop: 118, quarters: 128, slowChords: 74, sixteenths: 86, shuffle: 112, offbeat: 140, tresillo: 96, waltz: 144, seven: 126, five: 110, pickup: 100, sparse: 82, boogie: 132, longLine: 88 };
/**
 * A person playing a riff over and over: a generator of notes in the order of time, that can be told what the band does: next({t, p}) = the band has a beat at t, p seconds apart.
 *   loose: seconds the notes are off (standard deviation) · drift: 'none' | 'wander' | 'faster' | 'slower' · listens: 0 (goes their own way) to 1, how much they go with the band
 *   level(beat) -> times louder, thin(beat) -> 0..1 share of notes left out, slips: share of wrong notes, rest: [[from, to]] beats without playing, vary: share of notes changed on each round
 */
export function person(riff, { bpm, loose = 0.015, drift = 'none', listens = 0.1, seed = 1, seconds = 40, level = () => 1, thin = () => 0, slips = 0, rest = [], vary = 0, shift = 0 } = {}) {
  const r = dice(seed), R = typeof riff === 'string' ? RIFFS[riff] : riff, p0 = 60 / (bpm || TEMPO[riff] || 100), list = [...R.notes].sort((a, b) => a[0] - b[0]); let beat = R.start || 0, i = list.findIndex(n => n[0] >= beat - 1e-6), round = 0, now = 0.5, at = beat, p = p0, away = 0; const beats = [];
  const go = to => { while (at < to - 1e-9) { const step = Math.min(to - at, Math.floor(at + 1e-9) + 1 - at); if (Math.abs(at - Math.round(at)) < 1e-6) { beats.push([Math.round(at), now]); if (drift === 'wander') p = Math.min(Math.max(p * (1 + 0.004 * bell(r)), p0 * 0.92), p0 * 1.08); else if (drift === 'faster') p *= 1 - 0.0016; else if (drift === 'slower') p *= 1 + 0.0016; now += away * listens * 0.5; p *= 1 + away / p * listens * 0.12; away = 0; } now += step * p; at += step; } };
  return { beats, p: () => p, key: R.key, bar: R.bar, len: R.len, p0,
    /** the next notes: all that come before `until`; band(t) -> seconds by which the band's beat is later than this person's at time t, or null */
    until(end, band) {
      const out = []; for (;;) {
        const n = list[i], target = round * R.len + n[0]; if (this.next === undefined) { go(target); this.next = now; } if (this.next >= end || this.next > seconds) break;
        const b = target, wrong = r() < slips, change = r() < vary && round > 0; if (!rest.some(([x, y]) => b >= x && b < y) && r() >= thin(b)) { const chord = Array.isArray(n[1]) ? n[1] : [n[1]], base = this.next + loose * bell(r); chord.forEach((m, k) => out.push({ t: base + k * 0.004 * r(), n: m + shift + (wrong && !k ? (r() < 0.5 ? 1 : -1) : 0) + (change && !k ? (r() < 0.5 ? 12 : 0) : 0), v: Math.min(Math.max((n[3] || 0.75) * level(b) * (1 + 0.1 * bell(r)), 0.05), 1.2), len: n[2] * p * 0.9, beat: b, wrong: wrong && !k })); }
        if (band) { const d = band(this.next); if (d !== null && Math.abs(d) < p * 0.4) away = d; } this.next = undefined; if (++i >= list.length) { i = 0; round++; }
      }
      return out.sort((a, b) => a.t - b.t);
    },
    /** the time this person means by a beat (whole beats that have come) */
    time(b) { const k = beats.findIndex(x => x[0] === b); return k < 0 ? null : beats[k][1]; } };
}

/** a riff nobody wrote: for checking what was tuned on the ones above */
export function anyRiff(seed) {
  const r = dice(seed * 7919), pick = l => l[Math.floor(r() * l.length)], len = pick([4, 4, 8, 8, 8]), feel = pick(['eighths', 'eighths', 'sync', 'quarters', 'sixteenths', 'shuffle']), minor = r() < 0.6, tonic = Math.floor(r() * 12), scale = (minor ? [0, 3, 5, 7, 10, 12, 15] : [0, 2, 4, 7, 9, 12, 14]), notes = [];
  const chance = { eighths: { 0: 0.85, 0.5: 0.6 }, sync: { 0: 0.6, 0.5: 0.55, 0.75: 0.4, 0.25: 0.1 }, quarters: { 0: 0.9, 0.5: 0.15 }, sixteenths: { 0: 0.95, 0.5: 0.8, 0.25: 0.5, 0.75: 0.6 }, shuffle: { 0: 0.9, [2 / 3]: 0.65 } }[feel]; let k = 0;
  for (let b = 0; b < len; b++) for (const q of Object.keys(chance).map(Number).sort((a, c) => a - c)) if ((b === 0 && q === 0) || r() < chance[q]) { k = b === 0 && q === 0 ? 0 : Math.min(Math.max(k + pick([-1, -1, 1, 1, 0, 2, -2]), 0), 6); notes.push([b + q, 48 + tonic + scale[k], 0.4, q ? 0.62 + 0.1 * r() : b % 2 ? 0.75 : 0.88]); }
  notes.forEach((n, i) => { n[2] = Math.min((notes[i + 1]?.[0] ?? len) - n[0], 1.5); }); return { key: `${['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'][tonic]} ${minor ? 'minor' : 'major'}`, len, bar: 4, notes, feel, bpm: Math.round((feel === 'sixteenths' ? 66 : 76) + r() * (feel === 'sixteenths' ? 40 : 70)) };
}
