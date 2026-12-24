import { STYLES, M, built, typed, hooks, linesOf, scene, stretch, clipOf } from './lib.mjs';
// the title stands in the first line of the hook: where does the clip begin?
const T = ['Monday morning on the roof', 'nobody knows my name', 'you said you would be here by eight', 'and I believed it again'];
for (const [id, turn] of [['lofi', 0], ['lofi', 1], ['rnb', 0], ['pop', 0], ['trap', 0], ['boombap', 0], ['ballad', 0], ['drill', 0], ['afro', 0]]) { let p = built(id, 0, turn); const H = hooks.hookOf(p), s = p.sections.find(x => x.t === H.spans[0].t); p = typed(p, H.track, s, T); const c = stretch.sing(p, { from: s.t, to: s.t + s.len }), sc = scene.sceneOf(c, {}), w = linesOf(p, s.t, s.t + s.len);
  console.log(`${id} ${turn} turned ${c.turned} twice ${c.twice}`); console.log('   Words:', w.map(l => l.text).join(' / ')); console.log('   Clip :', sc.lines.map(l => scene.textOf(l)).join(' / ')); }
