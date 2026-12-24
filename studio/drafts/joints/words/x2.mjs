import { S, M, STYLES, built, starter, typed, hooks, linesOf, nameOf, words, song } from './lib.mjs';
const sec = await import(`${S}/src/takes/sections.js`); let bad = 0, n = 0; const ex = [];
for (const { id } of STYLES.filter(s => s.id !== 'empty')) { const p = built(id), H = hooks.hookOf(p), s = p.sections.find(x => x.t === H.spans[0].t), i = p.sections.indexOf(s), a = typed(p, H.track, s), { project } = sec.adopt(p, i, a, i), q = M.prepare(project); n++; const want = words(a, s.t, s.t + s.len), got = words(q, s.t, s.t + s.len); if (want !== got) { bad++; ex.push(`${id}: "${want}" -> "${got}"`); } }
console.log(`${bad} of ${n} differ`, ex.slice(0, 3));
