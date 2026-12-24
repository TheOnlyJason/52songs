import { S, M, build, STYLES, apply, linesOf, sounding, F, nextSteps, hooks, show, sects, nameOf } from './lib.mjs';
// how many lines of the later hooks have exactly the notes of a line of the first hook, but lie in another loop, and so get none of its words
let tot = 0, miss = 0;
for (const { id: style } of STYLES.filter(s => s.id !== 'empty')) {
  let p = M.prepare(build({ style, week: 'o1234567', title: 'Roof' }));
  p = M.prepare(nextSteps(p).find(s => s.id === 'song').make(0).project);
  const H = hooks.hookOf(p), S1 = H.spans[0]; let q = p;
  const all = o => linesOf(o, 0, Infinity, { track: H.track, tune: true }), L = all(p).filter(l => l.from >= S1.t - 0.01 && l.from < S1.t + S1.len);
  L.forEach((l, k) => { const now = all(q).find(x => Math.abs(x.from - l.from) < 1e-3); if (now.text) return; q = F.lay(q, now, Array.from({ length: l.syl.length }, (_, i) => 'la').join(' ')).project; });
  q = M.prepare(q); const print = l => l.notes.map(e => `${(e.t - l.from).toFixed(2)}/${Math.max(...e.all.map(h => h.n))}`).join(' '), rhythm = l => l.notes.map(e => `${(e.t - l.from).toFixed(2)}`).join(' ');
  const base = new Map(L.map(l => [print(l), l])), baseR = new Map(L.map(l => [rhythm(l), l])), out = [];
  for (const l of all(q)) { const s = q.sections[F.sectionOf(q, l)]; if (!s.hook || s.t === S1.t) continue; tot++; if (!l.text) { miss++; const was = all(p).find(x => Math.abs(x.from - l.from) < 1e-3); out.push(`${s.name} bar ${Math.floor(l.from / q.bar + 0.01) + 1}: ${base.has(print(was)) ? 'SAME NOTES' : baseR.has(rhythm(was)) ? 'same rhythm' : 'other tune'}`); } }
  console.log(`${style.padEnd(10)} ${sects(p).split(' ').filter(x => x.includes('*')).join(' ')}  -> ${out.length ? out.join('; ') : 'all hooks have words'}`);
}
console.log(`${miss} of ${tot} lines of the later hooks stay without words`);
