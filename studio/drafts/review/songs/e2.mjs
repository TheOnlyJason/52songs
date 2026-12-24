// A song is built first, then words are written on the lines of its first hook, as the page of the words does it (words/fit.js, lay): what do the other hooks sing?
import { tree, secs } from './lib.mjs';
const WORDS = ['one light is on the wa-ter now', 'I hear the ci-ty call my name', 'and all the rest can wait', 'we are go-ing home to-night', 'hold the line for me', 'no-bo-dy knows this place'];
for (const w of ['before', 'tree']) {
  const T = await tree(w), { M } = T; let songs = 0; const n = { hooks: 0, right: 0, order: 0, open: 0, doubled: 0 }, show = [];
  for (const s of T.styles.STYLES.filter(s => T.seeds.SEEDS[s.id])) for (const turn of [0, 1, 2]) {
    let q = T.whole(M.prepare(T.styles.build({ style: s.id, turn, week: 'owhole001' }))); const F = T.facts.facts(q), t = F.tracks.find(k => ['vocal', 'lead'].includes(k.part) && !k.mute && k.kind === 'notes'); if (!t) continue; songs++;
    const hooks = q.sections.filter(k => k.hook), at = (p, h) => T.score.linesOf(p, 0, Infinity, { track: t.id, tune: true }).filter(l => { const mid = (l.from + l.to) / 2; return mid >= h.t && mid < h.t + h.len; }), first = at(q, hooks[0]); if (!first.length) continue;
    first.forEach((_, i) => { const l = at(q, hooks[0])[i]; if (l) q = T.words.lay(q, l, WORDS[i % WORDS.length].replace(/-/g, '')).project; });
    const own = at(q, hooks[0]).map(l => l.text); const other = hooks.slice(1).map(h => { const l = at(q, h), text = l.map(x => x.text); n.hooks++; const full = text.filter(Boolean), good = text.every((x, i) => !x || x === own[i % own.length]); if (full.length && good && full.length >= Math.min(own.length, text.length)) n.right++; if (!good) n.order++; if (text.some(x => !x) && full.length) n.open++; return `${h.name}: ${text.map(x => x || '(empty)').join(' / ')}`; });
    if (show.length < 8 && other.some(o => /empty/.test(o) && !/^[^:]+: (\(empty\)( \/ )?)+$/.test(o))) show.push(`${s.id} ${turn}: ${own.join(' / ')}\n     ${other.join('\n     ')}`);
  }
  console.log(`== ${w}: ${songs} songs`, n, `\n${show.join('\n')}`);
}
