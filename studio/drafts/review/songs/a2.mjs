// The person writes words on the tune of a style (all 48 loops) and then makes it a song: which wrong notes does the page itself find in it (brain/checks.js)?
import { tree, secs } from './lib.mjs';
const A = await tree('before'), B = await tree('tree'), LINES = ['day light on the win-dow and I am a-wake', 'you are the rea-son that I ne-ver sleep', 'hold on to me now', 'ev-ery night I call your name']; let sum = [0, 0], verbose = process.argv[2];
export function worded(T, p, words = LINES) {
  const { M } = T, F = T.facts.facts(p), t = F.tracks.find(k => ['vocal', 'lead'].includes(k.part) && !k.mute && k.kind === 'notes'); if (!t) return null; let q = p; const r = T.words.verse(M.prepare(q), t.id, [{ from: 0, to: M.lengthOf(q) }], words.join('\n').replace(/-/g, '')); return M.prepare(r.project);
}
for (const s of B.styles.STYLES.filter(s => B.seeds.SEEDS[s.id])) for (const turn of [0, 1, 2]) {
  [A, B].forEach((T, k) => { const p = worded(T, T.styles.build({ style: s.id, turn, week: 'owhole001' })); if (!p) return console.log(s.id, turn, 'no tune'); const q = T.whole(p), l = T.checks.checks(q); sum[k] += l.length; if (verbose) for (const g of l) console.log(k ? 'NOW' : 'was', s.id, turn, '|', g.text.slice(0, 200)); });
}
console.log('found in 48 songs, before and now', sum);
