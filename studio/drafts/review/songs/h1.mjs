import { tree, secs } from './lib.mjs';
const T = await tree('tree'), { M } = T, p = M.prepare(T.styles.build({ style: 'empty', bpm: 100, key: 'C major', title: 'x', week: 'owhole001' }));
console.log(p.length / p.bar, 'bars', secs(p)); for (const c of p.clips) { const q = M.index(p).pats.get(c.p), t = M.index(p).tracks.get(q.track); console.log(t.name, t.kind, t.role, 'pattern', q.id, q.name, q.len / p.bar, 'bars, notes', q.notes.length, '| block', c.t / p.bar, c.len / p.bar); } console.log(p.tracks.map(t => t.name));
