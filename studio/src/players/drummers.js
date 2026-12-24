// Where each hit sits and how loud it is, for the four 16ths of a beat: [ms behind the line], [dB against a usual hit].
// Condensed from 397 performances of the Groove MIDI Dataset (Gillick et al., Magenta, CC BY 4.0) by tools/studio_feel.py; lateness and accents are about half of what was measured, because here the notes carry a part of them already.
export const DRUMMERS = {
  rock: { kick: [[0, 3, -1, -1], [0, -1.4, -0.6, -1.7]], snare: [[2, 5, -1, 2], [0, -2.5, -0.8, -2]], hat: [[2, 4, 1, -3], [0, -4.4, -2.2, -4]], open: [[0, 5, -1, -1], [0, -2.5, -0.6, -1.6]], ride: [[3, 6, 1, -4], [0, -3, -2, -3.2]] },
  pop: { kick: [[0, 1, -1, 2], [0, -1.2, -0.6, -1.2]], snare: [[4, 7, 1, 6], [0, -2.5, -1, -2]], hat: [[2, 3, -1, 2], [0, -4, -1.8, -4]], open: [[2, 1, -2, 1], [0, -2, -0.4, -2]], ride: [[0, -2, -1, 2], [0, -2.4, -2, -2.4]] },
  hiphop: { kick: [[0, 1, 0, 5], [0, -2, -0.5, -2.2]], snare: [[7, 13, 3, 11], [0, -2.6, -0.8, -2.4]], hat: [[4, 4, 3, 2], [0, -4.6, -1.8, -4.6]], open: [[5, 3, 4, 2], [0, -3, 0, -3]], ride: [[4, 4, 6, 3], [0, -4, -2, -4]] },
  soul: { kick: [[0, 7, -1, 8], [0, -2, -0.6, -2.6]], snare: [[6, 14, 1, 12], [0, -3, -1.6, -2.6]], hat: [[4, 10, 3, 9], [0, -4.2, -1.6, -3.6]], open: [[1, 4, -1, 7], [0, -2.4, -0.3, -2.8]], ride: [[3, 12, 1, 12], [0, -1.8, -2.4, -2.8]] },
  funk: { kick: [[0, 3, -2, 3], [0, -2.2, -0.6, -2.2]], snare: [[3, 7, 0, 7], [0, -3, -0.8, -2.6]], hat: [[4, 3, 2, 3], [0, -3.4, -2.2, -4]], open: [[3, 5, -1, 2], [0, -2.4, 0, -2.4]], ride: [[3, 2, 2, 0], [0, -4, -1.6, -4]] },
  latin: { kick: [[0, -4, -2, -3], [0, -2.4, -1.2, -2]], snare: [[-1, 1, -3, -3], [0, -1.6, -0.4, -1]], hat: [[-1, 1, -3, 2], [0, -3.6, -0.2, -1.4]], open: [[-2, -2, -5, 1], [0, -3, -0.4, -2.6]], ride: [[1, 2, -2, -4], [0, -1.8, -0.5, -0.9]] },
  afro: { kick: [[0, 0, 0, 4], [0, -2.4, -1.2, -1.8]], snare: [[2, 5, -1, 4], [0, -1.4, -0.2, -2]], hat: [[4, 0, 2, 4], [0, -2.2, -1.2, -1]], open: [[2, -2, 2, 1], [0, -3, 0, -1]], ride: [[3, 2, 1, 5], [0, -2, -0.2, -1.2]] },
  dance: { kick: [[0, 0, 0, 0], [0, -1, -0.5, -1]], snare: [[1, 1, 0, 0], [0, -2, -0.3, -1.8]], hat: [[2, 2, 0, 3], [-0.5, -2.6, 0, -2.2]], open: [[2, 2, -1, 1], [0, -1.5, -0.4, -2]], ride: [[1, 1, 0, -2], [0, -1.6, -0.4, -1.8]] },
};

export const STOPS = [
  { id: 'machine', name: 'Machine', about: 'every note exactly on the line, every hit the same' },
  { id: 'tight', name: 'Tight', about: 'like a careful producer: hits differ a little, the kick stays exact', loose: 0.32, late: 0.4, level: 0.7 },
  { id: 'live', name: 'Live', about: 'like a good band in one room', loose: 1, late: 1, level: 1 },
  { id: 'loose', name: 'Loose', about: 'like a late session, laid back and uneven', loose: 1.75, late: 1.5, level: 1.4 },
];

// style: [whose tables, the stop a new song has, does the kick drum stand still]
export const STYLES = {
  empty: ['pop', 1, 1], trap: ['hiphop', 1, 1], pop: ['pop', 2], lofi: ['hiphop', 2], house: ['dance', 1, 1], rnb: ['soul', 2], boombap: ['hiphop', 2], drill: ['hiphop', 1, 1], afro: ['afro', 2], reggaeton: ['latin', 1, 1],
  poppunk: ['rock', 2], ballad: ['pop', 2], synthwave: ['dance', 1, 1], dnb: ['dance', 1, 1], disco: ['funk', 2], amapiano: ['afro', 1, 1], folk: ['pop', 2],
};

// For each player: loose = usual distance from the place in ms, at Live; level = the same in dB; tune = in semitones, for drums; dull = how much a softer hit loses at the top; as = whose table
export const HANDS = {
  kick: { as: 'kick', loose: 5.5, level: 0.7, tune: 0.03 }, snare: { as: 'snare', loose: 6.2, level: 0.8, tune: 0.07, dull: 3 }, clap: { as: 'snare', late: 2, loose: 6.2, level: 0.8, tune: 0.07, dull: 3 }, ghost: { as: 'snare', loose: 7.5, level: 1.7, tune: 0.12, dull: 4 }, hat: { as: 'hat', loose: 6, level: 1.2, tune: 0.08, dull: 3 },
  open: { as: 'open', loose: 6, level: 0.9, tune: 0.06, dull: 2 }, ride: { as: 'ride', loose: 6, level: 1.2, tune: 0.05, dull: 3 }, shaker: { as: 'hat', late: 1, loose: 6, level: 1.3, tune: 0.12, dull: 3 }, perc: { as: 'open', late: 1, loose: 6.5, level: 1.4, tune: 0.1, dull: 3 }, tom: { as: 'snare', loose: 5.5, level: 1.1, tune: 0.06, dull: 3 }, crash: { as: 'kick', loose: 5.5, level: 0.8, tune: 0.05 },
  bass: { as: 'kick', late: 2, loose: 5.5, level: 0.7, dull: 1 }, chords: { late: 2, loose: 5.5, level: 0.8, each: 0.5, strum: 9, dull: 1 }, lead: { late: 6, loose: 6, level: 0.9, dull: 1 },
};
