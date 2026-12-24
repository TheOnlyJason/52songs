// the same built song with its instruments two and three times over (other pitches, so that nothing is shared): 9, 18 and 27 instruments
import { readFileSync, writeFileSync } from 'fs';
const p = JSON.parse(readFileSync('proj/pop-A.json', 'utf8')), t0 = JSON.parse(readFileSync('proj/trap-A.json', 'utf8'));
for (const [name, q] of [['pop', p], ['trap', t0]]) for (const n of [1, 2, 3, 4]) {
  const tracks = [], patterns = [], clips = []; for (let k = 0; k < n; k++) { const s = k ? `_${k}` : ''; tracks.push(...q.tracks.map(t => ({ ...t, id: t.id + s, name: t.name + (k ? ` ${k + 1}` : ''), vol: (t.vol ?? 1) / n, ...(t.duck ? { duck: { ...t.duck, by: t.duck.by + s } } : {}) }))); patterns.push(...q.patterns.map(x => ({ ...x, id: x.id + s, track: x.track + s }))); clips.push(...q.clips.map(c => ({ ...c, id: c.id + s, p: c.p + s }))); }
  writeFileSync(`proj/${name}-x${n}.json`, JSON.stringify({ ...q, tracks, patterns, clips }));
}
