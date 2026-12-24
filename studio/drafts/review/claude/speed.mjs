// node speed.mjs [files] : CPU milliseconds for one search of the Sound Finder (it runs on the page itself after every pause in typing), without and with a sample folder
import { mod, json } from './lib.mjs';
const N = process.argv[2] === undefined ? 2000 : +process.argv[2], wishes = ['warm pad', 'big wide supersaw festival lead', 'something that sounds like 3am in a taxi', 'sad lonely night pad', 'huge cinematic retro night drive', 'dreamy vintage keys for a sad love song at night'];
const med = l => l.sort((a, b) => a - b)[l.length >> 1], cpu = f => { const a = process.cpuUsage(); f(); const b = process.cpuUsage(a); return (b.user + b.system) / 1000; };
for (const w of ['was', 'now']) {
  const S = await mod(w, 'src/sounds/index.js'), L = await mod(w, 'src/sounds/library.js'), W = await mod(w, 'src/sounds/folder/words.js'), { find } = await mod(w, 'src/sounds/find.js'), M = await mod(w, 'src/model.js'); S.load(json(w, 'src/sounds/library.json')); const one = M.prepare(json(w, 'songs/w01.json')), lib = S.library();
  L.keepFiles(Array.from({ length: N }, (_, i) => { const l = lib[i % lib.length], path = `Pack ${i % 40}/${['Kicks', 'Snares', 'Pads', 'Leads', 'Loops'][i % 5]}/${['Deep', 'Big', 'Real', 'Dark'][i % 4]} ${l.name} ${i}.wav`; return { ...l, id: W.idOf('Pack', path), own: undefined, name: path.split('/').at(-1).slice(0, -4), kind: W.namedKind(path), tags: W.wordsIn('Pack', path), f: l.f, file: { folder: 'Pack', path } }; }));
  const go = t => find(t, { project: one, local: true, limit: 1000 }); go('soft kick');
  console.log(`${w === 'was' ? 'before' : 'now   '} (${N} files):`, wishes.map(t => { go(t); return `"${t.slice(0, 44)}" ${Math.round(med([1, 2, 3].map(() => cpu(() => go(t)))))} ms`; }).join(' | '));
}
