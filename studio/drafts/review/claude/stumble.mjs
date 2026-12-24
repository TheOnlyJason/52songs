// node stumble.mjs [now|was] : what the tool "change" tells Claude after changes of the drums in which nothing stumbles
import { songs, mod } from './lib.mjs';
const which = process.argv[2] || 'now', l = new Map(await songs(which)), { Turn } = await mod(which, 'src/chat/turn.js'), { sounding } = await mod(which, 'src/score.js');
const near = p => { let k = 0; for (const t of p.tracks) if (t.kind === 'drums') { const h = sounding(p, t.id); for (let i = 1; i < h.length; i++) { const d = (h[i].t - h[i - 1].t) * 60 / p.bpm; if (d > 0.025 && d < 0.045 && h[i].row !== h[i - 1].row) k++; } } return k; };
async function run(song, title, ops) {
  const p = l.get(song); let shown = null; const turn = new Turn(p, { on: (w, d) => { if (w === 'finished') { shown = d.text; return true; } } }), change = turn.tools().find(t => t.name === 'change');
  const said = await Promise.race([change.execute({ title, ops, answer: 'Done. The drums are as you wished.' }, {}), new Promise(ok => setTimeout(() => ok(null), 400))]);
  console.log(`\n${song}, ${p.bpm} BPM: ${title}\n   pairs of different drums 25-45 ms apart: ${near(p)} before, ${near(turn.now)} after\n   ${shown ? `the answer is shown at once: "${shown}"` : `THE ANSWER IS HELD BACK. The tool says:\n${said.split('\n').map(x => `      ${x.slice(0, 260)}`).join('\n')}`}`);
}
await run('year 36', 'Drums a bit laid back', [{ op: 'groove', tracks: 'Drums', push: 15 }]);
await run('style boombap', 'Drums like a drunk drummer', [{ op: 'groove', tracks: 'Drums', loosen: 18 }]);
await run('year 36', 'The beat of Hook 1 in Verse 2', [{ op: 'copy', tracks: 'Drums', bars: 'Hook 1', to: 'Verse 2' }]);
const roll = (row, bar) => `${bar}: ${row} at 3 3.13 3.25 3.38 3.5 3.63 3.75 3.88 4 4.13 4.25 4.38 4.5 4.63 4.75 4.88`;
const w = l.get('week 01'), d = w.tracks.find(t => t.kind === 'drums'); console.log('\nrows of week 01:', d.rows.join(', '), '| dnb:', l.get('style dnb').tracks.find(t => t.kind === 'drums').rows.join(', '));
await run('week 01', 'A snare roll into Chorus 1', [{ op: 'write', track: 'Drums', notes: roll('Snare', 34), add: true }]);
await run('style dnb', 'A snare roll into Chorus 1', [{ op: 'write', track: 'Drums', notes: roll('Snare', 28), add: true }]);
