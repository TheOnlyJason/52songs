import { linesOf } from '../score.js';
import { sectionId } from '../brain/facts.js';
import { sectionOf } from './fit.js';

const plain = s => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim(), bySection = (p, l) => { const out = new Map(); for (const x of l) { const i = sectionOf(p, x); if (!out.has(i)) out.set(i, []); out.get(i).push(x); } return out; };
/** for the tests of every tool: which sung lines are gone, in sections that are still there: [{section, text}] */
export function wordsLost(before, after) {
  const now = bySection(after, linesOf(after)), out = []; for (const [i, l] of bySection(before, linesOf(before))) { const k = after.sections.findIndex((_, n) => sectionId(after, n) === sectionId(before, i)); if (k < 0) continue; const have = (now.get(k) || []).map(x => plain(x.text)); for (const x of l) { const at = have.indexOf(plain(x.text)); if (at >= 0) have.splice(at, 1); else out.push({ section: before.sections[i].name, text: x.text }); } } return out;
}
export const wordsKept = (before, after) => !wordsLost(before, after).length;
/** where section i of `before` is in `after`: {i, by: beats it has moved}, or null */
export function whereNow(before, after, i) { const id = sectionId(before, i), k = after.sections.findIndex((_, n) => sectionId(after, n) === id); return k < 0 ? null : { i: k, by: after.sections[k].t - before.sections[i].t }; }
