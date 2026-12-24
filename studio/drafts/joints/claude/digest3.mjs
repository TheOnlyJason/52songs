import { M, ops, digest, prompt, score, compile } from './base.mjs'; import * as X from './songs.mjs';
const pop = X.whole('pop'); const p = X.need(pop, [{ op: 'effect', tracks: 'mix', named: 'old radio' }, { op: 'effect', tracks: 'mix', fx: 'final', amount: 60 }, { op: 'fade', tracks: 'mix', from: 70, to: 80, start: 100, end: 0, stay: true }]);
const t = q => prompt.situation(q, { words: 'x', aim: digest.aim(q, {}) }).text.split('\n'), a = t(pop), b = t(p); a.forEach((l, i) => { if (l !== b[i]) console.log(`- ${l.slice(0, 300)}\n+ ${b[i]?.slice(0, 300)}`); }); console.log(a.length, b.length);
const facts = await import('/tmp/claude-0/s/704629355729/scratchpad/online/studio/src/brain/facts.js'); console.log(Object.keys(facts.facts(p)));
