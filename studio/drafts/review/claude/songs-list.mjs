import { songs, mod } from './lib.mjs';
const l = await songs('now'), M = await mod('now', 'src/model.js');
for (const [n, p] of l) console.log(n, '|', p.key, p.bpm, 'BPM bar', p.bar, '|', p.tracks.map(t => `${t.name}:${t.role}`).join(', '), '|', p.sections.map(s => `${s.name} ${Math.round(s.len / p.bar)}`).join(', '));
