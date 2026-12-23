import * as M from '../model.js';
import * as R from './steps.js';
import { gridOf } from './groove.js';

const { index, round } = M, middle = list => { const l = [...list].sort((a, b) => a - b); return l.length % 2 ? l[l.length >> 1] : (l[l.length / 2 - 1] + l[l.length / 2]) / 2; };
export const FEELS = [['grid', 'On the grid', 'Every tap exactly on a step'], ['feel', 'My feel', 'In time, with half of how far ahead or behind you play'], ['free', 'As played', 'Exactly as you tapped it']];
const REACH = 0.2;

/** beat: a place in the loop as it was heard -> {t: where the hit goes, step, off: beats ahead (-) or behind} */
export function placed(p, len, beat, feel, size) {
  const { step: fine } = gridOf(p), step = size || fine, last = Math.round(len / step); let best = null;
  for (let k = Math.floor(beat / step) - 1; k <= Math.ceil(beat / step) + 1; k++) { const at = R.swung(p, round(k * step)), off = beat - at; if (!best || Math.abs(off) < Math.abs(best.off)) best = { k, at, off }; }
  const k = ((best.k % last) + last) % last, at = R.swung(p, round(k * step)), keep = feel === 'free' ? best.off : feel === 'feel' ? Math.min(Math.max(best.off / 2, -REACH * step), REACH * step) : 0;
  return { t: round(k === 0 && keep < 0 ? 0 : Math.min(at + keep, len - 0.02)), step: k, off: best.off };
}
/** one tap into the loop at `beat` of the song. Returns [project, off in beats] */
export function tapInto(p, track, row, beat, level, { feel = 'feel', size, len, region } = {}) {
  let q = p, at = R.blockAt(q, track, beat); if (!at) { [q] = R.newLoop(q, track, beat, len); at = R.blockAt(q, track, beat); }
  const step = size || gridOf(q).step, { t, step: k, off } = placed(q, at.q.len, at.local, feel, step), voices = index(q).tracks.get(track), turn = region && at.local + region[1] - beat;
  // A loop can be longer than the part that is repeated: what falls on the end of that part is heard on its first beat.
  if (region && turn < at.q.len - 1e-3 && k * step >= turn - 1e-3) return [tapInto(q, track, row, region[0], level, { feel: 'grid', size, len })[0], off];
  const last = Math.round(at.q.len / step);
  const old = at.q.notes.filter(n => n.t < at.q.len && M.rowOf(voices, n) === row && Math.round(R.straight(q, n.t) / step) % last === k); if (old.length) q = M.removeNotes(q, at.q.id, new Set(old.map(n => n.i)));
  const v = round(R.normalOf(p, track, row) * level); return [M.addNote(q, at.q.id, { t, row, ...(v === 1 ? {} : { v }) })[0], off];
}
// Under a steady lag of more than half a step nobody can tell from the grid alone which step was meant. So the taps only show that something is wrong; how much comes from tapping to clicks far apart.
export class Lag {
  constructor(seconds = 0) { this.set(seconds); }
  set(seconds) { this.seconds = seconds; this.taps = []; this.told = false; }
  add(offSeconds) { this.taps.push(offSeconds); if (this.taps.length > 24) this.taps.shift(); if (this.told || this.taps.length < 12) return false; const m = middle(this.taps), spread = middle(this.taps.map(x => Math.abs(x - m))); return this.told = Math.abs(m) > 0.035 && spread < 0.02; }
}
/** seconds that taps come after the clicks they belong to -> the correction, or null when they are too few or too uneven */
export function lagOf(late) { if (late.length < 6) return null; const l = late.slice(2), m = middle(l); return middle(l.map(x => Math.abs(x - m))) > 0.045 ? null : Math.abs(m) < 0.025 ? 0 : Math.round(m * 1000) / 1000; }
