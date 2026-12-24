import { S, M, build, STYLES, apply, linesOf, sounding, F, nextSteps, hooks, show, sects, nameOf, song } from './lib.mjs';
// words in the 8-bar loop first, then "Make it a song": what is sung where?
const T = ['I left the light on', 'in case you came back home', 'and every single night', 'I hear the same old song', 'so call me when you can', 'I will be right here', 'waiting by the door', 'until the morning comes'];
export function worded(p, track, only = () => true) { let q = p, n = 0; const all = o => linesOf(o, 0, Infinity, { track, tune: true }); for (const l of all(p)) { if (!only(l)) continue; const now = all(q).find(x => Math.abs(x.from - l.from) < 1e-3); if (!now || now.text) continue; q = F.lay(q, now, T[n++ % T.length]).project; } return M.prepare(q); }
const styles = process.argv.slice(2).length ? process.argv.slice(2) : ['pop', 'lofi', 'trap', 'rnb', 'ballad', 'house'];
for (const style of styles) {
  let p = M.prepare(build({ style, week: 'o1234567', title: 'Roof' })); const H = hooks.hookOf(p); p = worded(p, H.track);
  console.log(`\n=== ${style}: loop has ${linesOf(p).map(l => `"${l.text}"`).join(' ')}`);
  const st = nextSteps(p); const r = st.find(s => s.id === 'song'); for (const way of [0]) { const q = M.prepare(r.make(way).project); console.log(`-- ${r.make(way).name}: ${sects(q)}`); for (const l of linesOf(q, 0, Infinity, { track: H.track, tune: true })) console.log(`   ${nameOf(q, l).padEnd(14)} ${l.q.id.padEnd(12)} bar ${(l.from / q.bar + 1).toFixed(2).padStart(6)} ${String(l.syl.length).padStart(3)} notes "${l.text}"`); }
}
