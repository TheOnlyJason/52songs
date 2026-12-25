import { phrases, textOf } from './clip/scene.js';
import { STYLES } from './rack/styles.js';

export const LONGEST = 60, tidy = s => s.replace(/\s+/g, ' ').trim().slice(0, LONGEST);
const DATED = /^(tune|beat|sound|recording|idea)\b.*\d{1,2}[:.]\d\d/i, PLAIN = new RegExp(`^(new song|my song|my week \\d+|song|untitled|my (${STYLES.map(s => s.name.replace(/[^\w ]/g, '\\$&')).join('|')}) song)( \\d+)?$`, 'i'), base = title => (title || '').trim().replace(/( \(copy\)( \d+)?)+$/, '').replace(/^(like )+/i, '');
/** a title that the page gave */
export const given = p => { const t = base(p.title); return !t || DATED.test(t) || PLAIN.test(t); };
/** what says nothing to others, whoever wrote it */
export const unnamed = p => given(p) || /^(take|recording|idea) \d+$/i.test(p.title.trim());
export const nameOf = p => unnamed(p) ? '' : p.title.trim();
// words that no title ends on: a line can be cut where the tune takes a breath. "in", "of", "are" are none of them: "what dreams are made of"
const CUT = /[^\p{L}\p{N}?!)]+(?:the|an?|and|or|but|if|than|because|my|your|our|their|\p{L}+['’](?:m|re|ll|ve))[^\p{L}\p{N}?!)]*$/iu;
export function asName(line) { const l = line.replace(/\s+/g, ' ').trim(); let name = (l.length > 40 ? l.slice(0, 41).replace(/\s+\S*$/, '') : l).replace(/[^\p{L}\p{N}?!)]+$/u, ''); while (CUT.test(name)) name = name.replace(CUT, ''); return name && name[0].toUpperCase() + name.slice(1); }
/** A song of one's own has its words on its melody, not on a voice */
export const lineOfHook = p => proposed(p, true);
export function proposed(p, inHook = false) {
  const hook = p.sections.find(s => s.hook || /hook|chorus/i.test(s.name)), words = new Set(p.patterns.filter(q => q.notes.some(n => n.w)).map(q => q.track)), lead = t => t.role === 'vocal' ? 0 : t.role === 'lead' ? 1 : 2, all = p.tracks.filter(t => t.kind === 'notes' && words.has(t.id)), best = Math.min(...all.map(lead)), sung = all.filter(t => lead(t) === best), first = (from, to) => sung.flatMap(t => phrases(p, from, to, t.id)).filter(l => l.syl.some(x => x.w)).sort((a, b) => a.syl[0].t - b.syl[0].t)[0], line = (hook && first(hook.t, hook.t + hook.len)) || (inHook ? null : first(0, p.length)); return line ? asName(textOf(line)) : '';
}
