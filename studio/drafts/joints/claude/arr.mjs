import { M, ops, digest, turn, sounds } from './base.mjs'; import * as X from './songs.mjs';
// a loop of one's own, with a sung voice over bars 5-8 and a dropped loop in bars 1-4; Claude makes a song of it
const pop = X.style('pop'); let [p, vt] = X.withVoice(pop, { t: 16, dur: 8 }); let lt; [p, lt] = X.withLoop(p, { t: 0 }); 
const say = (label, q) => console.log(label, ['My voice', 'Dusty keys'].map(n => { const t = q.tracks.find(t => t.name === n); if (!t) return `${n}: GONE`; const x = M.index(q), c = (x.lanes.get(t.id) || []); return `${n}: ${c.length} blocks at bars ${c.map(k => k.t / q.bar + 1).join(',')}`; }).join(' | '));
say('before', p);
for (const o of [{ op: 'arrange', form: 'pop' }, { op: 'arrange', form: 'pop', from: '1-4' }, { op: 'arrange', form: 'pop', from: '5-8' }, { op: 'arrange', sections: [{ name: 'Intro', bars: 4 }, { name: 'Verse', bars: 8 }, { name: 'Hook', bars: 8 }], from: '1-4' }]) { const T = new turn.Turn(p, { on() {} }), r = await T.tools().find(t => t.name === 'change').execute({ title: 'A song', ops: [o] }, {}); console.log('\n', JSON.stringify(o), '\n', r.slice(0, 700)); say(' after', T.now); }
