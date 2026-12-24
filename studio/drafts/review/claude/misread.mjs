// node misread.mjs : words of an ordinary sentence that the new word list takes for a description of the sound ("a little", "section", "bars", "club"), in the Sound Finder, before and now
import { mod, json } from './lib.mjs';
const S = {}, one = {}; for (const w of ['was', 'now']) { S[w] = await mod(w, 'src/sounds/index.js'); S[w].load(json(w, 'src/sounds/library.json')); one[w] = (await mod(w, 'src/model.js')).prepare(json(w, 'songs/w01.json')); }
for (const [t, o] of [['a little longer', { track: 'drums', row: 0 }], ['a drum for the next section', {}], ['a cymbal for this section', {}], ['a bass for bars 9 to 16', {}], ['club bass', {}]]) {
  console.log(`\n"${t}"${o.track ? ' (the kick is selected)' : ''}`);
  for (const w of ['was', 'now']) console.log(`   ${w === 'was' ? 'before' : 'now   '}: ${S[w].find(t, { project: one[w], limit: 4, ...o }).map(x => `${x.sound.name} [${x.sound.tags.join(' ')}] ${x.sound.f.len.toFixed(2)} s`).join(' | ')}`);
}
const kinds = ['kick', 'snare', 'clap', '808', 'bass', 'pad', 'lead', 'pluck', 'bell', 'strings', 'piano', 'keys', 'hat', 'tom', 'guitar', 'organ'], adj = ['longer', 'darker', 'brighter', 'deeper', 'warmer', 'wider', 'shorter', 'punchier'], other = { was: 0, now: 0 }; let n = 0;
for (const k of kinds) for (const a of adj) { n++; for (const w of ['was', 'now']) { const [plain, little] = [`${a} ${k}`, `a little ${a} ${k}`].map(t => S[w].find(t, { project: one[w], limit: 1 })[0]?.sound); if (plain?.id !== little?.id) other[w]++; } }
console.log(`\n"a little" in front changes the first sound in ${other.was} of ${n} wishes before, in ${other.now} of ${n} now`);
