// A built song rearranged: as it is (has to be the same song), Shorter, Longer, Hook first, Clip; and built a second time from its own hook
import { tree, secs } from './lib.mjs'; import { heard, diff } from './c1.mjs';
for (const w of ['before', 'tree']) {
  const T = await tree(w), { M } = T, out = { songs: 0, notSame: 0, errors: 0, midTune: 0 }, lens = {};
  for (const s of T.styles.STYLES.filter(s => T.seeds.SEEDS[s.id])) for (const turn of [0, 1, 2]) {
    const q = T.whole(M.prepare(T.styles.build({ style: s.id, turn, week: 'owhole001' }))); out.songs++; try {
      const again = M.prepare(T.build.build(q, T.again.asPlan(q))), [g, c] = diff(heard(T, q), heard(T, again)); if (g.length + c.length) { out.notSame++; if (out.notSame < 4) console.log(w, s.id, turn, 'as it is: other notes', g.length, c.length, g[0]?.slice(0, 160)); }
      for (const id of ['short', 'long', 'first', 'clip']) { const r = M.checked(JSON.parse(JSON.stringify(M.pack(T.build.build(q, T.again.reshape(q, id)))))); (lens[id] ||= []).push(r.length * 60 / r.bpm / (q.length * 60 / q.bpm)); }
      const b = T.cast.best(q), two = T.build.build(q, T.forms.plan(q, { take: [b.from, b.to] })); M.checked(JSON.parse(JSON.stringify(M.pack(two)))); (lens.twice ||= []).push(two.length / q.length); const h = two.sections.filter(s => s.hook); if (h.some(s => Math.round(s.len / two.bar) % 4)) out.midTune++;
    } catch (e) { out.errors++; if (out.errors < 4) console.log(w, s.id, turn, e.stack.slice(0, 300)); }
  }
  console.log(w, out, Object.fromEntries(Object.entries(lens).map(([k, l]) => [k, (l.reduce((a, x) => a + x, 0) / l.length).toFixed(2)])));
}
