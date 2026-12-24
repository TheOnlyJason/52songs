import { w01, w12, M, again, diffKeys, ST, LIB } from './lib.mjs';
for (const p of [w01, w12]) console.log(p.title, M.same(p, again(p)), diffKeys(p, again(p)).slice(0,5));
const t = ST.build({ style: 'trap', turn: 0, bpm: 142, key: 'C minor', meter: '4/4', title: 'T', week: 'otrap001' });
console.log(t.tracks.map(t => [t.id, t.role, t.kind, t.fx.length, Object.keys(t).join()].join(' ')), t.master, t.patterns.map(q => `${q.id}:${q.track}:${q.part||''}`).join(' '));
console.log(LIB.library().length);
