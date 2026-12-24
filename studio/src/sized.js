import { facts } from './brain/facts.js';
import { clock } from './theory.js';

const COUNT = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'], many = (n, word) => `${COUNT[n] || n} ${word}${n === 1 ? '' : 's'}`;
/** what is there now, in a few words: "3:08, three choruses" */
export function sized(p) {
  const bars = Math.max(Math.round(p.length / p.bar), 1); if (p.sections.length < 2) return `${bars} bar${bars === 1 ? '' : 's'}, round and round`;
  const hooks = facts(p).sections.filter(s => s.kind === 'hook'), word = hooks.length && hooks.every(s => /drop/i.test(s.name)) ? 'drop' : hooks.length && hooks.every(s => /hook/i.test(s.name)) ? 'hook' : 'chorus';
  return `${clock(p.length, p)}, ${!hooks.length ? many(p.sections.length, 'part') : word === 'chorus' && hooks.length > 1 ? `${COUNT[hooks.length] || hooks.length} choruses` : many(hooks.length, word)}`;
}
