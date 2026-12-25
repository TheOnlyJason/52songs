import { index, lengthOf, prepare, removeClips, round, same } from '../model.js';
import { newId } from '../times.js';
import { asPlan } from './again.js';
import { build, transitions } from './build.js';

/** what can lead into a place of a song, whoever asks: a noise makes its row if the song has none */
export const GESTURES = {
  riser: { name: 'Riser', does: 'a noise that rises up to it' }, swell: { name: 'Cymbal backwards', does: 'a cymbal backwards up to it' }, crash: { name: 'Crash', does: 'a crash on its first beat' }, fall: { name: 'Falling noise', does: 'a noise that falls from its first beat' },
  fill: { name: 'Drum fill', does: 'a drum fill before it' }, bigfill: { name: 'Long drum fill', does: 'a whole bar of drum fill before it' }, stop: { name: 'A moment of silence', does: 'the band stops for a beat before it' }, hold: { name: 'Held chord', does: 'the last chord before it is held, the beat stops' },
  echo: { name: 'The last word comes back', does: 'the last note of the tune before it comes back twice, softer' }, stabs: { name: 'Hits together', does: 'the band hits together, then a breath' }, tape: { name: 'The tape slows down', does: 'the tape slows down before it' },
};
export const BIGGER = ['riser', 'stop', 'crash'];
const EPS = 0.01, OWN = 'Transitions';
/** the row for noises, still empty, for a song that has none */
export const withRow = p => p.tracks.some(t => t.name === OWN) ? p : prepare(transitions(p, []));

/** the band of the bars before `at` ends them in this way; everything else stays as it is */
function played(p, at, how) {
  const own = asPlan(p), sections = own.sections.flatMap(s => { const [a, z] = s.take; if (Math.abs(z - at) < EPS) return [{ ...s, end: [how] }]; if (at < a + EPS || at > z - EPS) return [s]; const cut = (from, to, more) => ({ ...s, ...more, bars: Math.round((to - from) / p.bar), take: [from, to] }); return [cut(a, at, { end: [how] }), cut(at, z)]; });
  const q = build(p, { ...own, sections }); return { ...q, sections: p.sections };
}
/** the song with these gestures into the bar line `at` (beats), or null when nothing there can do that. bars: how long a riser is */
export function leadInto(p, at, how, { bars = 2 } = {}) {
  let q = p; const noises = [], bar = p.bar, beats = s => Math.ceil(s * p.bpm / 60), end = lengthOf(p); for (const k of how) {
    if (k === 'riser' && at > EPS) noises.push({ t: Math.max(at - bars * bar, 0), to: at, row: 0 }); else if (k === 'swell' && at >= beats(1.8)) noises.push({ t: at - beats(1.8), to: at, row: 1 });
    else if (k === 'crash' && at < end - EPS) noises.push({ t: at, to: Math.min(at + bar, end), row: 2 }); else if (k === 'fall' && at < end - EPS) noises.push({ t: at, to: Math.min(at + (bar < 3 ? 2 : 1) * bar, end), row: 3 });
    else if (k === 'tape' && at > bar - EPS) q = { ...q, times: [...(q.times || []).filter(e => e.track || e.t >= at || e.t + e.len <= at - 2), { id: newId(), k: 'stop', t: round(at - 2), len: 2 }].sort((a, b) => a.t - b.t) };
    else if (['fill', 'bigfill', 'stop', 'hold', 'echo', 'stabs'].includes(k) && at > bar - EPS) q = prepare(played(q, at, k));
  }
  // the same noise twice at one place would only be louder
  const row = index(q).tracks.get([...q.tracks].find(t => t.name === OWN)?.id), old = row ? (index(q).lanes.get(row.id) || []).filter(c => noises.some(n => Math.abs(c.t - n.t) < EPS && index(q).pats.get(c.p).notes.some(m => (row.voices[m.x || 0].row ?? 0) === n.row) && index(q).pats.get(c.p).notes.length === 1)) : [];
  if (noises.length) q = transitions(old.length ? removeClips(q, old.map(c => c.id)) : q, noises); q = prepare(q); return same(p, q) ? null : q;
}
