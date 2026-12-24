// Words on the tune of a style, then a whole song: are the lines in every hook the lines that were written?
import { tree, secs } from './lib.mjs'; import { worded } from './a2w.mjs';
const T2 = {}; for (const w of ['before', 'tree']) T2[w] = await tree(w); const verbose = process.argv[2];
for (const w of ['before', 'tree']) {
  const T = T2[w]; let songs = 0, odd = 0; const n = { torn: 0, missing: 0, once: 0 };
  for (const s of T.styles.STYLES.filter(s => T.seeds.SEEDS[s.id])) for (const turn of [0, 1, 2]) {
    const p = worded(T, T.styles.build({ style: s.id, turn, week: 'owhole001' })); if (!p) continue; songs++; const own = T.score.linesOf(p).map(l => l.text), known = new Set(own), q = T.whole(p), l = T.score.linesOf(q), say = [];
    for (const x of l) if (!known.has(x.text)) { n.torn++; const sec = q.sections.findLast(k => k.t <= x.from + 0.05); say.push(`"${x.text}" in ${sec.name}`); }
    for (const h of q.sections.filter(k => k.hook)) { const there = l.filter(x => x.from >= h.t - q.bar && x.from < h.t + h.len - 0.05).map(x => x.text), miss = own.filter(t => !there.includes(t)); if (h.len >= 8 * q.bar - 0.01 && miss.length) { n.missing++; say.push(`${h.name} lacks ${miss.map(t => `"${t}"`).join(' and ')}`); } }
    if (say.length) { odd++; if (verbose || w === 'tree') console.log(w, s.id, turn, `(${own.join(' / ')})\n    `, say.slice(0, 5).join('; ')); }
  }
  console.log(w, songs, 'songs,', odd, 'with something odd', n);
}
