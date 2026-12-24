import * as M from '../model.js';
import { chordAt, chordName } from '../brain/harmony.js';

const mod = (a, n) => ((a % n) + n) % n, MANY = 12, LOWEST = 48;
const KINDS = { '': [0, 4, 7], m: [0, 3, 7], 5: [0, 7], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], 7: [0, 4, 7, 10], sus2: [0, 2, 7], sus4: [0, 5, 7], add9: [0, 2, 4, 7], madd9: [0, 2, 3, 7], 6: [0, 4, 7, 9], m6: [0, 3, 7, 9], maj9: [0, 2, 4, 7, 11], m9: [0, 2, 3, 7, 10], 9: [0, 2, 4, 7, 10], dim: [0, 3, 6], m7b5: [0, 3, 6, 10], '7sus4': [0, 5, 7, 10] };

/** the notes that make a chord of n, turned so that the hand hardly moves from the chord before */
function turned(n, pcs, before) {
  let all = [[n]]; for (const pc of pcs.filter(k => k !== mod(n, 12))) { const up = n + mod(pc - n, 12); all = all.flatMap(l => [[...l, up], [...l, up - 12]]); }
  const far = l => before.length ? l.reduce((s, x) => s + Math.min(...before.map(b => Math.abs(b - x))), 0) / l.length + before.reduce((s, b) => s + Math.min(...l.map(x => Math.abs(b - x))), 0) / before.length : l.filter(x => x < n).length;
  const cost = l => { const s = [...l].sort((a, b) => a - b); return far(s) + s.slice(1).reduce((c, x, i) => c + (x - s[i] < 2 ? 1.2 : 0) + (s[i] < LOWEST ? 2 : 0), 0) + Math.max(s.at(-1) - s[0] - 14, 0); };
  return all.map(l => [cost(l), l]).reduce((a, b) => b[0] < a[0] ? b : a)[1].sort((a, b) => a - b);
}
/** a dozen chords with note `i` of loop `id` in them that go with the harmony at `beat` of the song, best first: [{name, notes}], pitches as they are heard (`shift` above those in the loop) */
export function shapes(p, id, i, key, shift, beat) {
  const q = M.index(p).pats.get(id), note = q.notes.find(m => m.i === i), n = Math.round(note.n + shift), here = chordAt(p, beat), H = here?.root === null || !here ? null : here.pcs, earlier = q.notes.filter(m => m.t < note.t - 0.02), last = Math.max(...earlier.map(m => m.t)), before = earlier.filter(m => last - m.t < 0.02).map(m => Math.round(m.n + shift)), out = [];
  for (let root = 0; root < 12; root++) for (const [kind, steps] of Object.entries(KINDS)) {
    const pcs = steps.map(s => mod(root + s, 12)); if (!pcs.includes(mod(n, 12)) || !pcs.every(k => key.pcs.has(k) || H?.has(k) || k === mod(n, 12))) continue; const same = H ? pcs.filter(k => H.has(k)).length : 0;
    out.push({ root, kind, pcs, fit: (H ? 2 * same / H.size - 0.5 * (pcs.length - same) + (here.root === root ? 0.6 : 0) : 0) - 0.12 * Math.abs(pcs.length - 3.5) - (kind === '5' ? 0.5 : 0) - (/dim|b5/.test(kind) ? 0.4 : 0) });
  }
  return out.sort((a, b) => b.fit - a.fit).slice(0, MANY).map(c => ({ name: chordName({ root: c.root, kind: c.kind, bass: c.root, pcs: new Set(c.pcs) }, key), notes: turned(n, c.pcs, before) }));
}
/** note `i` becomes this chord; -> [notes of the loop, numbers of the chord] */
export function chordOn(notes, i, chord, shift) {
  const at = notes.find(m => m.i === i), { s: _, w: __, ...like } = at; let next = notes.reduce((m, n) => Math.max(m, n.i), -1); const made = chord.filter(x => x !== Math.round(at.n + shift) && !notes.some(m => Math.abs(m.t - at.t) < 0.02 && Math.round(m.n + shift) === x)).map(x => ({ ...like, i: ++next, n: M.round(x - shift) })); return [[...notes, ...made], [i, ...made.map(m => m.i)]];
}
