import { songs, mod } from './lib.mjs';
const l = await songs('now'), C = await mod('now', 'src/chat/check.js');
let tot = {};
for (const [n, p] of l) {
  const t0 = performance.now();
  const r = { odd: C.oddNotes(p, p.sections).map(o => `${o.kind}: ${o.text}`), rubs: C.rubs(p).map(C.rubText), uneven: C.uneven(p).map(C.unevenText), repeats: C.repeats(p, p.sections.filter(s => !s.hook)).map(C.repeatText), gaps: C.gaps(p, p.sections) };
  console.log(`\n=== ${n} (${Math.round(performance.now() - t0)} ms)`); for (const k in r) { tot[k] = (tot[k] || 0) + r[k].length; console.log(`  ${k}: ${r[k].length}`); for (const x of r[k].slice(0, +process.argv[2] || 6)) console.log(`     - ${x}`); }
}
console.log(tot);
