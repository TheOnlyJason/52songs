import { w01, w12, M, R, D, ST, B, C, J, track, again, O, X, SC, W, AB, AF, AC, AT } from './lib.mjs';
const N = await import('/tmp/claude-0/s/704629355729/scratchpad/online/studio/src/ghost/next.js');
const styles = ST.STYLES.map(s => s.id).filter(s => s !== 'empty');
for (const style of styles) for (const turn of [0]) for (const form of AF.FORMS.map(f => f.id)) {
  const st = ST.styleOf(style), t0 = ST.build({ style, turn, bpm: st.bpm, key: st.key, meter: '4/4', title: 'T', week: `o${style}000000`.slice(0, 10) });
  const take = AC.best(t0); let p; try { p = M.prepare(AB.build(t0, AF.plan(t0, { take: [take.from, take.to], form }))); } catch (e) { console.log(style, form, e.message); continue; }
  console.log(style, form, '|', N.nextSteps(p).map(s => s.id).join(' '));
}
// a finished song made one's own
for (const w of [w01, w12]) { const own = M.prepare({ ...w, week: `omine00${w.week}` }); console.log('own copy of', w.title, N.nextSteps(own).map(s => `${s.id}: ${s.text}`).join(' | ')); }
