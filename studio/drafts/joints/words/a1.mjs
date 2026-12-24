import { S, M, build, STYLES, apply, linesOf, sounding, F, nextSteps, hooks, show, sects } from './lib.mjs';
console.log((STYLES || []).map(s => s.id).join(' '));
for (const style of ['pop', 'trap', 'ballad', 'lofi', 'rnb', 'house', 'boombap', 'reggaeton']) {
  let p; try { p = M.prepare(build({ style, week: 'o1234567', title: 'Roof' })); } catch (e) { console.log(style, e.message); continue; }
  console.log(`== ${style}: ${p.key} ${p.bpm} ${sects(p)} tracks: ${p.tracks.map(t => `${t.id}/${t.name}/${t.role}`).join(', ')}`);
  const r = apply(p, [{ op: 'arrange', form: 'pop' }]);
  const q = M.prepare(r.project);
  console.log('   ', sects(q));
  const H = hooks.hookOf(q); console.log('    hook track', H.track, H.bars, H.spans.map(s => `${s.name}@${s.t / q.bar + 1}+${s.len / q.bar}`).join(' '));
  const lane = M.index(q).lanes.get(H.track); console.log('   ', lane.map(c => `${c.p}@${c.t / q.bar + 1}+${c.len / q.bar}${c.off ? `off${c.off}` : ''}`).join(' '));
}
