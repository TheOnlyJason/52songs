import { S, M, STYLES, starter, typed, hooks, sects, linesOf, F, nameOf, nextSteps, hooks as H_ } from './lib.mjs';
// words on the loop first, then "Make it a song" in its three ways: are the lines whole wherever they are sung?
let n = 0, torn = 0; const ex = [];
for (const { id } of STYLES.filter(s => s.id !== 'empty')) for (const turn of [0, 1, 2]) { let p = starter(id, turn); const tr = hooks.hookOf(p)?.track; if (!tr) continue; p = typed(p, tr); const own = new Set(linesOf(p).map(l => l.text)); const st = nextSteps(p).find(s => s.id === 'song'); if (!st) continue;
  for (const way of [0, 1, 2]) { const r = st.make(way), q = M.prepare(r.project), bad = linesOf(q).filter(l => !own.has(l.text)); n++; if (bad.length) { torn++; ex.push(`${id} ${turn}, ${r.name}: ${bad.map(l => `${nameOf(q, l)} bar ${Math.floor(l.from / q.bar + 0.01) + 1} "${l.text}"`).join('; ')}`); } } }
console.log(`${torn} of ${n} built songs sing torn lines`); for (const e of ex.slice(0, 40)) console.log('  ', e);
