import { M, C, J, AT, AC, ST } from './lib.mjs'; import { dice, dressed } from './everything.mjs';
for (const s of [0, 1]) { const r = dice(s), p0 = ST.build({ style: 'trap', turn: 0, bpm: 142, key: 'C minor', meter: '4/4', title: 'T', week: 'otrap0001' }), [p, did] = dressed(r, 3, M.prepare(p0)), t = AC.best(p); console.log(s, did.join(), 'best', J(t), 'length', p.length, 'sections', J(p.sections), 'clips', p.clips.length, p.tracks.map(t => t.mute)); }
console.log(J(AC.best(ST.build({ style: 'trap', turn: 0, bpm: 142, key: 'C minor', meter: '4/4', title: 'T', week: 'otrap0001' }))));
