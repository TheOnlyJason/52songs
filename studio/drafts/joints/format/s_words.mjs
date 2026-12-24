import { w01, w12, M, R, D, ST, B, C, J, track, again, diffKeys, heardText, O, X, SC, W } from './lib.mjs';
const lines = (p, t) => SC.linesOf(p, 0, Infinity, { track: t, tune: true }), trap = ST.build({ style: 'trap', turn: 0, bpm: 142, key: 'C minor', meter: '4/4', title: 'T', week: 'otrap001' });
const show = (p, id) => M.index(p).pats.get(id).notes.map(n => `${n.t}:${n.n}/${n.l}${n.w ? `(${n.w})` : ''}${n.br ? ' BR' : ''}${n.sp ? ` SP${n.sp}` : ''}`).join('  ');
let p = trap; const l0 = lines(p, 'lead')[0]; console.log('line', l0.notes.length, 'notes, loop', l0.q.id, l0.q.len);
const many = 'I was walking by the river when the evening came around and found me singing'; let r = W.lay(p, l0, many); p = r.project; const id = M.index(p).clips.get(l0.c.id).p; console.log('after words:', show(p, id));
// the person copies the last notes of the line with Ctrl D (duplicate notes) to a free place, or copies and pastes them
const q = M.index(p).pats.get(id), pick = q.notes.filter(n => n.sp).slice(0, 3); console.log('picked', pick.map(n => `${n.t}:${n.n}`).join(' '));
// 1: words typed on a block that plays with another instrument for now, and back
{ const v = 'lead', c = l0.c.id, to = p.tracks.find(t => t.kind === 'notes' && t.id !== v && t.role === 'backing')?.id; let a = M.retrackClips(trap, c, to), la = lines(a, to).find(l => l.c.id === c); let b = W.lay(a, la, 'brand new words are here').project; console.log('S41 on the other instrument:', lines(b, to).find(l => l.c.id === c)?.text); const back = M.retrackClips(b, c, v); console.log('   back on its own:', J(lines(back, v).find(l => l.c.id === c)?.text)); }
