// what M.same() does not see: each of these is one edit a person can make; is the song "changed", is it saved for a finished song, would a take open?
import { w01, w12, M, R, D, F, K, L, G, ST, B, C, J, track, again, diffKeys, heardText, O, X, SC, W } from './lib.mjs';
const OP = await import('/tmp/claude-0/s/704629355729/scratchpad/online/studio/src/mixer/op.js'); O.register('colour', OP.colour, 'colour {tracks, to}');
const same = (name, p, q) => console.log(`${M.same(p, q) ? 'NOT SEEN' : 'seen    '}  ${name}${q === p ? '  (same object!)' : ''}   changes(): ${J(M.changes(p, q)).slice(0, 160)}`);
const drums = w01.tracks.find(t => t.kind === 'drums').id;
same('colour of an instrument (rack, mixer, Claude)', w01, M.setTrack(w01, 'bass', { color: '#5aa9e6' }));
same('a drum row gets a name', w01, R.renameRow(w01, drums, 1, 'My snare'));
{ const r = O.apply(w01, [{ op: 'rename', track: 'Drums: Snare', to: 'My snare' }]); same(`Claude: ${r.done[0]?.text}`, w01, r.project); }
{ const r = O.apply(w01, [{ op: 'rename', song: true, to: 'Midnight run' }]); same(`Claude: ${r.done[0]?.text || r.failed[0].why}`, w01, r.project); }
{ const r = O.apply(w01, [{ op: 'colour', tracks: 'Bass', to: 'red' }]); same(`Claude: ${r.done[0]?.text || r.failed[0].why}`, w01, r.project); }
same('moved drum rows', w01, R.moveRow(w01, drums, 1, 0));
same('new empty drum row', w01, R.addRow(w01, drums, { name: 'Shaker', voice: w01.tracks.find(t=>t.id===drums).voices[2] })[0]);
same('instrument moved up', w01, R.moveTrack(w01, 'bass', -1));
same('swing', w01, R.setSwing(w01, 0.5));
{ const v = w01.tracks.find(t => t.role === 'vocal').id, l = SC.linesOf(w01, 0, Infinity, { track: v, tune: true })[4]; const r = W.lay(w01, l, 'some thing new for you'); same(`new words "${l.text}" -> "some thing new for you"`, w01, r.project); const q = M.setTrack(r.project, 'bass', { vol: 0.8 }); same('  the same, and the bass softer', w01, q); }
{ const q = w01.patterns.find(q => q.track === drums && q.notes.length > 8); same('sides of hits', w01, M.sideNotes(w01, q.id, q.notes.slice(0, 4).map(n => n.i), 0.5)); }
