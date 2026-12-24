import { STYLES, built, typed, hooks, clipOf, words, sects } from './lib.mjs';
let none = 0, half = 0, n = 0;
for (const { id } of STYLES.filter(s => s.id !== 'empty')) { let p = built(id); const H = hooks.hookOf(p), first = p.sections.find(s => s.t === H.spans[0].t); p = typed(p, H.track, first); const k = clipOf(p), here = words(p, first.t, first.t + first.len); n++;
  const c = k.words; if (!c) none++; console.log(`${id.padEnd(10)} written in ${first.name}: "${here.slice(0, 60)}..." -> the clip takes ${k.span.name}, bars ${k.span.from / p.bar + 1}-${k.span.to / p.bar}; words in it: ${c ? `"${c}"` : 'NONE'}; look ${k.sc.look}; post: ${k.post.split('\n')[0]}`); }
console.log(`${none} of ${n} clips have no words`);
