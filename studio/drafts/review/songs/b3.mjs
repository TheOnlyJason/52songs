// The Arranger itself (panel), with a chosen take of 3, 5, 6 ... bars, in every form of the list: hooks that end inside the tune
import { tree } from './lib.mjs'; import { written, loops } from './b2.mjs';
const T2 = {}; for (const w of ['before', 'tree']) { T2[w] = await tree(w); T2[w].L = await loops(T2[w], w); } const count = { before: 0, tree: 0 }, all = { before: 0, tree: 0 };
for (const [bar, meter] of [[4], [3], [2, '6/8 (bar = 2 beats)'], [4, '12/8 (bar = 4 beats)']]) for (const bpm of [70, 100, 140]) for (const n of [2, 3, 5, 6, 7, 8, 12]) for (const form of [undefined, 'pop', 'hiphop', 'club', 'festival', 'ballad', 'loop', 'clip']) {
  const out = ['before', 'tree'].map(w => { const T = T2[w], p = written(T.L, n, bar, bpm, meter), pl = T.forms.plan(p, { take: [0, n * bar], ...(form ? { form } : {}) }), hooks = pl.sections.filter(s => s.kind === 'hook' && !['Last line', 'Once more'].includes(s.name)), odd = hooks.filter(s => s.bars % n); all[w]++; if (odd.length) count[w]++; T.M.checked(T.build.build(p, pl)); return [pl, odd]; });
  const [a, b] = out; if (b[1].length > a[1].length && !process.argv[2]) console.log(`${meter || bar + '/4'} ${bpm} BPM, take of ${n} bars, ${form || '(suits)'}: hooks before ${a[0].sections.filter(s => s.kind === 'hook').map(s => s.bars).join(' ')} | now ${b[0].sections.filter(s => s.kind === 'hook').map(s => s.bars).join(' ')}`);
}
console.log('plans in which a hook ends inside the tune', count, 'of', all);
