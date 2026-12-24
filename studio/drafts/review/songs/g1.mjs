// Words with two equal light syllables next to each other: banana, Canada, nada ... on a tune; read back as the words sheet, the video and Claude get them; then one other word of the line changed
import { tree } from './lib.mjs'; import { own } from './b1.mjs';
import { readFileSync } from 'node:fs';
for (const w of ['before', 'tree']) {
  const T = await tree(w), { M, words } = T, sound = await import(`/tmp/claude-0/s/704629355729/scratchpad/review/${w}/studio/src/words/sound.js`); if (sound.load) { try { sound.load(readFileSync(`/tmp/claude-0/s/704629355729/scratchpad/review/${w}/studio/src/words/sounds.txt`, 'utf8')); } catch (e) { console.log('no table', e.message); } }
  const p = own(T, { n: 4, bpm: 100, style: 'pop' }); console.log('==', w);
  for (const [a, b] of [['I want a banana now', 'I want a banana here'], ['back in Canada again', 'back in Canada tonight'], ['nada for me today', 'nada for you today'], ['Copacabana in the night', 'Copacabana in the day'], ['hurrah for the band', 'hurrah for the boys'], ['mahogany table for two', 'mahogany table for three']]) {
    const lines = q => T.score.linesOf(q, 0, Infinity, { track: 'hum', tune: true }), first = lines(p)[0], q = words.lay(p, first, a).project, l = lines(q)[0], syl = x => x.notes.map(e => e.w || '.').join(' ');
    const typed = l.text.replace(a.split(' ').at(-1), b.split(' ').at(-1)).replace(' me ', ' you '), r = words.lay(q, l, typed).project, k = lines(r)[0]; console.log(`typed "${a}" -> the page shows "${l.text}"  [${syl(l)}]\n    last word changed -> "${k.text}"  [${syl(k)}]${k.notes.length !== l.notes.length ? '  other number of notes' : ''}`);
  }
}
