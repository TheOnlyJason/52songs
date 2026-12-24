// A length that was asked for (the panel's length buttons, "make it two minutes" to Claude): how far off is the song?
import { tree } from './lib.mjs';
const A = await tree('before'), B = await tree('tree'), off = [[], []], worse = [];
for (const s of B.styles.STYLES.filter(s => B.seeds.SEEDS[s.id])) for (const turn of [0, 1, 2]) for (const seconds of [60, 90, 120, 150, 180, 240]) {
  const r = [A, B].map((T, k) => { const p = T.M.prepare(T.styles.build({ style: s.id, turn, week: 'owhole001' })), b = T.cast.best(p), pl = T.forms.plan(p, { take: [b.from, b.to], seconds }), is = T.forms.secondsOf(p, pl); off[k].push(is / seconds - 1); return [is, pl.sections.map(x => `${x.name} ${x.bars}`).join(', ')]; });
  const d = r.map(x => Math.abs(x[0] / seconds - 1)); if (d[1] > d[0] + 0.12) worse.push(`${s.id} ${turn}, ${seconds} s asked: was ${r[0][0].toFixed(0)}, now ${r[1][0].toFixed(0)}\n    ${r[0][1]}\n    ${r[1][1]}`);
}
console.log('mean distance from what was asked', off.map(l => (l.reduce((a, x) => a + Math.abs(x), 0) / l.length * 100).toFixed(1) + ' %')); console.log(worse.length, 'plans further off by more than 12 %'); console.log(worse.slice(0, 14).join('\n'));
