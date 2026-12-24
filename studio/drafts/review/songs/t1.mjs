import { tree, secs } from './lib.mjs';
const A = await tree('before'), B = await tree('tree');
for (const s of B.styles.STYLES.filter(s => B.seeds.SEEDS[s.id])) for (const turn of [0, 1, 2]) {
  const row = [A, B].map(T => { const p = T.styles.build({ style: s.id, turn, week: 'owhole001' }); const q = T.whole(p); let ok = 'ok'; try { T.M.checked(JSON.parse(JSON.stringify(T.M.pack(q)))); } catch (e) { ok = e.message; } return `${(q.length * 60 / q.bpm).toFixed(0)} s ${q.sections.length} sec ${q.clips.length} clips ${ok} checks ${T.checks.checks(q).length} | ${secs(q)}`; });
  console.log(`${s.id} ${turn}\n  was ${row[0]}\n  now ${row[1]}`);
}
