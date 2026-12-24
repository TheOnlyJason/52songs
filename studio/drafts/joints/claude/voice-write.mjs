import { M, ops, compile, score } from './base.mjs'; import * as X from './songs.mjs';
const pop = X.whole('pop'), [p, id] = X.withVoice(pop, { t: pop.sections[3].t, dur: 12 }); const bar = pop.sections[3].t / p.bar + 1;
const heard = q => compile.compile(q).notes.filter(n => n.track === id).map(n => ({ at: +(n.t / q.bar + 1).toFixed(3), beats: n.note?.l, a: n.layers?.[0]?.a, amp: n.layers?.[0]?.amp }));
console.log('before', JSON.stringify(heard(p)));
let r = ops.apply(p, [{ op: 'transpose', tracks: 'My voice', by: 2 }]); console.log(r.failed[0].why);
r = ops.apply(p, [{ op: 'write', track: 'My voice', notes: `${bar}: 1 D4 4` }]); console.log(r.done[0]?.text ?? r.failed[0].why); console.log('after ', JSON.stringify(heard(r.project)));
console.log('look says', score.toText(p, id, [[pop.sections[3].t, pop.sections[3].t + 16]]));
r = ops.apply(p, [{ op: 'write', track: 'all', notes: `${bar}: 1 D4 4` }]); console.log(r.done[0]?.text ?? r.failed[0].why);
