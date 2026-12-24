import { phrases, textOf } from './clip/scene.js';

export const LONGEST = 60, tidy = s => s.replace(/\s+/g, ' ').trim().slice(0, LONGEST);
const DATED = /\d{1,2}[:.]\d\d|\d{4}-\d\d|^(tune|take|recording|idea|humm?(ed|ing)?)\b.*\d/i;
/** a title that the page gave, not the person */
export const unnamed = p => !p.title?.trim() || DATED.test(p.title) || /^(new song|my( [\w&' -]{2,24})? song|song|untitled)( \d+)?$/i.test(p.title.trim());
export const nameOf = p => unnamed(p) ? '' : p.title.trim();
/** a line as a name: whole words, no comma at the end */
export function asName(line) { const l = line.replace(/\s+/g, ' ').trim(), short = l.length > 40 ? l.slice(0, 41).replace(/\s+\S*$/, '') : l, name = short.replace(/[^\p{L}\p{N}?!)]+$/u, ''); return name && name[0].toUpperCase() + name.slice(1); }
/** the first words that are sung in the hook, else anywhere; '' when nothing is sung */
export function proposed(p) {
  const hook = p.sections.find(s => s.hook || /hook|chorus/i.test(s.name)), sung = p.tracks.filter(t => t.role === 'vocal' && t.kind === 'notes'), first = (from, to) => sung.flatMap(t => phrases(p, from, to, t.id)).filter(l => l.syl.some(x => x.w)).sort((a, b) => a.syl[0].t - b.syl[0].t)[0], line = (hook && first(hook.t, hook.t + hook.len)) || first(0, p.length); return line ? asName(textOf(line)) : '';
}
