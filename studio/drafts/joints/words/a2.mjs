import { S, M, build, apply, linesOf, sounding, F, nextSteps, hooks, show, sects, nameOf } from './lib.mjs';
const T = ['I left the light on', 'in case you came back home', 'and every single night', 'I hear the same old song', 'so call me when you can', 'I will be right here', 'waiting by the door', 'until the morning comes', 'one more for the road', 'two more for the show'];
for (const style of process.argv.slice(2).length ? process.argv.slice(2) : ['pop', 'lofi', 'trap', 'rnb']) {
  let p = M.prepare(build({ style, week: 'o1234567', title: 'Roof' }));
  p = M.prepare(apply(p, [{ op: 'arrange', form: 'pop' }]).project);
  console.log(`\n== ${style} ${sects(p)}`);
  const H = hooks.hookOf(p), S1 = H.spans[0]; let q = p, n = 0;
  const lines = linesOf(p, S1.t, S1.t + S1.len, { track: H.track, tune: true }).filter(l => l.from >= S1.t - 0.01);
  for (const l of lines) { const now = linesOf(q, 0, Infinity, { track: H.track, tune: true }).find(x => Math.abs(x.from - l.from) < 1e-3); if (!now || now.text) continue; const r = F.lay(q, now, T[n++ % T.length]); console.log(`  typed "${T[(n - 1) % T.length]}" -> ${r.at.map(a => nameOf(p, a)).join(', ')}  twins all: ${r.twins.all.length}`); q = r.project; }
  q = M.prepare(q);
  for (const l of linesOf(q, 0, Infinity, { track: H.track, tune: true })) console.log(`   ${nameOf(q, l).padEnd(14)} ${l.q.id.padEnd(12)} bar ${(l.from / q.bar + 1).toFixed(2).padStart(6)} ${String(l.syl.length).padStart(3)} notes  "${l.text}"`);
}
