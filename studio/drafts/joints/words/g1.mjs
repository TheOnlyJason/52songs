import { S, M, STYLES, built, starter, typed, hooks, words, sects, linesOf, sounding, score, F, nameOf } from './lib.mjs';
// type the first round of the first hook, line after line, and note where each line went
const T = ['I left the light on', 'in case you came back home', 'and every single night', 'I hear the same old song'];
for (const st of process.argv.slice(2)) { let p = built(st); const H = hooks.hookOf(p), id = H.track, s = p.sections.find(s => s.t === H.spans[0].t); console.log(`\n== ${st} ${sects(p)}`); console.log('   before:', M.index(p).lanes.get(id).map(c => `${c.p}@${c.t / p.bar + 1}+${c.len / p.bar}${c.off ? `off${c.off / p.bar}` : ''}`).join(' '));
  const all = o => linesOf(o, 0, Infinity, { track: id, tune: true }), first = all(p).filter(l => l.from >= s.t - 0.1 && l.from < s.t + 8 * p.bar - 0.1);
  first.forEach((l, k) => { const now = all(p).find(x => Math.abs(x.from - l.from) < 1e-3), r = F.lay(p, now, T[k % 4]); console.log(`   line ${k + 1} "${T[k % 4]}" went to: ${r.at.map(a => `${nameOf(p, a)} bar ${Math.floor(a.from / p.bar + 0.01) + 1}`).join(', ')}`); p = M.prepare(r.project); });
  console.log('   after:', M.index(p).lanes.get(id).map(c => `${c.p}@${c.t / p.bar + 1}+${c.len / p.bar}${c.off ? `off${c.off / p.bar}` : ''}`).join(' '));
  for (const l of all(p).filter(l => p.sections[F.sectionOf(p, l)].hook)) console.log(`     ${nameOf(p, l).padEnd(12)} bar ${(l.from / p.bar + 1).toFixed(1).padStart(5)} "${l.text}"`); }
