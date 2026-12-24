import { linesOf } from '../score.js';
import { kindAt, sectionId } from '../brain/facts.js';
import { sectionOf } from './fit.js';
import { setWaiting, settle, waiting } from './settle.js';

const plain = s => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
/** a text onto the tunes of an open song: each part onto the next section of its kind, a chorus onto all of them. {project, rows, left: parts without a section} */
export function onto(p, id, parts, from = 0) {
  const sung = p.sections.map((_, i) => linesOf(p, 0, Infinity, { track: id, tune: true }).some(l => sectionOf(p, l) === i)), free = new Set(sung.flatMap((yes, i) => yes && i >= from ? [i] : [])), span = i => ({ from: p.sections[i].t, to: p.sections[i].t + p.sections[i].len }), rows = [], left = [], done = new Map(); let q = p, rest = waiting(p), last = 0;
  for (const part of parts) {
    const text = part.lines.map(plain).join('/'); if (part.kind === 'hook' && done.has(text)) continue; const all = [...free], same = all.filter(i => kindAt(p, i) === part.kind || part.kind === 'other' && plain(p.sections[i].name).startsWith(plain(part.name))), hooks = parts.filter(o => o.kind === 'hook' && o.lines.map(plain).join('/') !== text).length, at = part.kind === 'hook' && !hooks ? same : same.length ? [same[0]] : part.kind === 'hook' ? [] : all.filter(i => kindAt(p, i) !== 'hook').slice(0, 1);
    if (!at.length) { left.push(part); continue; } for (const i of at) free.delete(i); last = at[0]; done.set(text, at); const r = settle(q, id, at.map(span), part.lines, { all: true }); q = r.project; rows.push(...r.rows); rest = [...rest.filter(o => !at.some(i => o.id === sectionId(p, i))), ...r.rows.filter(o => o.lost).map(o => ({ id: sectionId(p, at[0]), text: o.text }))];
  }
  rest.push(...left.flatMap(part => part.lines.map(text => ({ id: sectionId(p, last), text })))); return { project: setWaiting(q, rest), rows: [...rows, ...left.flatMap(p => p.lines.map(text => ({ text, lost: true })))], left };
}
