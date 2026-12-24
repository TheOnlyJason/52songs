// The same as e2 for the 52 songs of The Year and for 48 freshly made songs: words written line by line on the first hook of a built song; a line that stands at another place in a later hook, and a line that is empty between others
import { tree, secs } from './lib.mjs';
const WORDS = ['one light is on the water now', 'I hear the city call my name', 'and all the rest can wait', 'we are going home tonight', 'hold the line for me', 'nobody knows this place'];
for (const w of ['before', 'tree']) {
  const T = await tree(w), { M } = T, year = T.read('src/year/songs.json'), list = [...Object.keys(year).filter(k => year[k].style !== 'empty').map(k => [`year ${k}`, () => T.year.songOf(year[k], { title: 'x', week: 'owhole001' })]), ...T.styles.STYLES.filter(s => T.seeds.SEEDS[s.id]).flatMap(s => [11, 12, 13].map(seed => [`fresh ${s.id} ${seed}`, () => T.styles.build({ style: s.id, own: T.fresh.fresh(T.styles.styleOf(s.id), seed), week: 'owhole001' })]))];
  let songs = 0; const n = { hooks: 0, wrongPlace: 0, hole: 0 }, show = new Set(), odd = new Set();
  for (const [name, make] of list) {
    let q; try { q = T.whole(M.prepare(make())); } catch (e) { console.log(name, e.message); continue; } const t = T.facts.facts(q).tracks.find(k => ['vocal', 'lead'].includes(k.part) && !k.mute && k.kind === 'notes'); if (!t) continue; songs++;
    const hooks = q.sections.filter(k => k.hook), at = (p, h) => T.score.linesOf(p, 0, Infinity, { track: t.id, tune: true }).filter(l => { const mid = (l.from + l.to) / 2; return mid >= h.t && mid < h.t + h.len; }), first = at(q, hooks[0]); if (first.length < 2) continue;
    first.forEach((_, i) => { const l = at(q, hooks[0])[i]; if (l) q = T.words.lay(q, l, WORDS[i % WORDS.length]).project; }); const own = at(q, hooks[0]).map(l => l.text);
    for (const h of hooks.slice(1)) { n.hooks++; const text = at(q, h).map(x => x.text); const bad = text.some((x, i) => x && x !== own[i % own.length]), hole = text.some((x, i) => !x && text.slice(0, i).some(Boolean) && text.slice(i + 1).some(Boolean)); n.wrongPlace += bad; n.hole += hole; if (bad) { odd.add(name); show.add(`${name}: ${own.join(' / ')}\n     ${h.name}: ${text.map(x => x || '(empty)').join(' / ')}`); } }
  }
  console.log(`== ${w}: ${songs} songs`, n, 'songs with a line at another place:', odd.size, `\n${[...show].slice(0, 6).join('\n')}`);
}
