import { prepare, setNotes } from '../model.js';
import { linesOf } from '../score.js';
import { verse } from '../words/fit.js';

const EPS = 1e-3, CARRIED = ['b', 'w', 'br', 'sp', 's', 'p', 'h'];
/** what a person can set on a note besides its place, pitch, length and level: its word, where a line begins, its slide, its side, its way through the effects, how hard it is played */
export const carried = m => Object.fromEntries(CARRIED.filter(k => m[k]).map(k => [k, m[k]]));
export const wordless = ({ w, br, sp, ...m }) => m;

/** the lines sung by `id` between two beats: [{text, title}]. Of a line that begins before or ends behind them only what lies between: the rest keeps its notes */
export function linesIn(p, id, from, to) {
  return linesOf(p, from, to, { track: id }).map(l => { const here = i => l.syl[i].t >= from - EPS && l.syl[i].t < to - EPS; return { title: l.title, text: l.words.map(w => w.syl.filter(here).map(i => l.syl[i].w).join('-')).filter(Boolean).join(' ') }; }).filter(l => l.text);
}
/** a new tune between two beats takes over these lines */
export function resung(p, id, from, to, lines) {
  if (!lines.length) return p; let q = prepare(verse(p, id, [{ from, to }], lines.map(l => l.text).join('\n')).project); const k = lines.findIndex(l => l.title), at = k < 0 ? null : linesOf(q, from, to, { track: id })[k]; if (!at) return q;
  const first = at.notes[0].all[0].m.i; return prepare(setNotes(q, at.q.id, at.q.notes.map(m => m.i === first ? { ...m, br: 2 } : m)));
}
