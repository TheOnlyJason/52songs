import { phrases, textOf } from './clip/scene.js';
import { STYLES } from './rack/styles.js';

export const LONGEST = 60, tidy = s => s.replace(/\s+/g, ' ').trim().slice(0, LONGEST);
const DATED = /^(tune|beat|sound|recording|idea)\b.*\d{1,2}[:.]\d\d/i, PLAIN = new RegExp(`^(new song|my song|song|untitled|my (${STYLES.map(s => s.name.replace(/[^\w ]/g, '\\$&')).join('|')}) song)( \\d+)?$`, 'i'), base = title => (title || '').trim().replace(/( \(copy\)( \d+)?)+$/, '').replace(/^(like )+/i, '');
/** a title that the page gave */
export const given = p => { const t = base(p.title); return !t || DATED.test(t) || PLAIN.test(t); };
/** what says nothing to others, whoever wrote it */
export const unnamed = p => given(p) || /^(take|recording|idea) \d+$/i.test(p.title.trim());
export const nameOf = p => unnamed(p) ? '' : p.title.trim();
/** a line as a name: whole words, no comma at the end */
export function asName(line) { const l = line.replace(/\s+/g, ' ').trim(), short = l.length > 40 ? l.slice(0, 41).replace(/\s+\S*$/, '') : l, name = short.replace(/[^\p{L}\p{N}?!)]+$/u, ''); return name && name[0].toUpperCase() + name.slice(1); }
/** the first words that are sung in the hook, else anywhere; '' when nothing is sung */
export function proposed(p) {
  const hook = p.sections.find(s => s.hook || /hook|chorus/i.test(s.name)), sung = p.tracks.filter(t => t.role === 'vocal' && t.kind === 'notes'), first = (from, to) => sung.flatMap(t => phrases(p, from, to, t.id)).filter(l => l.syl.some(x => x.w)).sort((a, b) => a.syl[0].t - b.syl[0].t)[0], line = (hook && first(hook.t, hook.t + hook.len)) || first(0, p.length); return line ? asName(textOf(line)) : '';
}
