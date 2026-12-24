// node unread.mjs : Claude gives its answer together with the change, as the instructions ask. What the tool found is written into a result that is never handed over
import { songs, mod } from './lib.mjs';
const p0 = new Map(await songs('now')).get('week 01'), doubtful = l => l.filter(t => /\brubs\b|semitone apart|at once|hard to sing/.test(t));   // the filter of chat/index.js for the card
for (const which of ['was', 'now']) {
  const M = await mod(which, 'src/model.js'), { Turn } = await mod(which, 'src/chat/turn.js'), C = await mod(which, 'src/chat/check.js'), p = M.prepare(p0); console.log(`\n===== ${which === 'was' ? 'before today' : 'now'}`);
  for (const [title, ops] of [['one bass note of the hook a semitone wrong (F under E, a whole bar)', [{ op: 'write', track: 'Bass', notes: '36: 1 F2 4' }]], ['one chord of the hook a semitone wrong (F instead of E)', [{ op: 'write', track: 'Synth chords', notes: '35: 1 F3+C4+F4 4' }]], ['new words for a line of the tune', [{ op: 'words', bars: '11-12', text: 'Mon-day, eight a.m., the last of Jan-u-a-ry' }]]]) {
    const go = async answer => { let shown = false; const turn = new Turn(p, { on: w => w === 'finished' ? (shown = true) : undefined }), r = await Promise.race([turn.tools().find(t => t.name === 'change').execute({ title: 'x', ops, ...(answer ? { answer } : {}) }, {}), new Promise(ok => setTimeout(() => ok(null), 400))]); return { shown, r, turn }; };
    const quiet = await go(''), said = await go('Done, have a listen.'); console.log(`\n${title}\n   the tool found: ${quiet.r.split('\n').slice(2).join(' ').slice(0, 260) || '-'}\n   with the answer in the same call: ${said.shown ? 'the question ENDS, Claude never reads that' : 'the answer is held back, Claude reads it'}; on the card for the person: ${doubtful(C.worries(p, said.turn.now)).join('; ') || 'nothing'}`);
  }
}
