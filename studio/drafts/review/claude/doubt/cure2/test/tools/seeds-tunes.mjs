// The bare tunes, for readers who are asked one thing: does this remind you of a song you know? node test/tools/seeds-tunes.mjs FOLDER PILES SEED [styles]
import { mkdirSync, writeFileSync } from 'node:fs';
import { SEEDS, partsOf } from '../../src/rack/seeds.js';
import { styleOf } from '../../src/rack/styles.js';

// Old tunes everybody knows, one in every pile: who does not find it cannot be believed about the others
const KNOWN = [['Frère Jacques', 'F major', 'F4:1 G4:1 A4:1 F4:1 | F4:1 G4:1 A4:1 F4:1 | A4:1 Bb4:1 C5:2 | A4:1 Bb4:1 C5:2'], ['Ode to Joy', 'D major', 'F#4:1 F#4:1 G4:1 A4:1 | A4:1 G4:1 F#4:1 E4:1 | D4:1 D4:1 E4:1 F#4:1 | F#4:1.5 E4:.5 E4:2'], ['Greensleeves', 'A minor', '-:3 A4:1 | C5:2 D5:1 E5:1.5 | F5:.5 E5:1 D5:2 | B4:1 G4:1.5 A4:.5 B4:1'], ['Auld Lang Syne', 'F major', '-:3 C4:1 | F4:1.5 F4:.5 F4:1 A4:1 | G4:1.5 F4:.5 G4:1 A4:1 | F4:1.5 F4:.5 A4:1 C5:1 | D5:3 -:1']];
const dice = s => () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648, mixed = (l, roll) => l.map(x => [roll(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]), plain = t => t.replace(/['!]/g, '').replace(/-:/g, 'rest:');
const [folder, piles = '4', seed = '1', ...only] = process.argv.slice(2); if (!folder) { console.error('node test/tools/seeds-tunes.mjs FOLDER PILES SEED [styles]'); process.exit(1); }
const roll = dice(+seed), all = mixed(Object.keys(SEEDS).filter(id => !only.length || only.includes(id)).flatMap(id => SEEDS[id].turns.map((_, turn) => [id, turn])), roll); mkdirSync(folder, { recursive: true });
for (let k = 0; k < +piles; k++) {
  const own = all.filter((_, i) => i % +piles === k).map(([id, turn]) => { const { key, bpm } = styleOf(id), p = partsOf(SEEDS[id], turn, key).find(x => x.role === 'lead'); return [`${id} ${turn}`, `${key}, ${bpm} BPM`, [['A', p.line], ['A, last time', p.last], ['B', p.verse], ['B, second time', p.verse2], ['C', p.pre], ['D', p.bridge]]]; });
  const list = mixed([...own, [`KNOWN ${KNOWN[k % KNOWN.length][0]}`, `${KNOWN[k % KNOWN.length][1]}, 100 BPM`, [['A', KNOWN[k % KNOWN.length][2]]]]], roll);
  writeFileSync(`${folder}/pile${k + 1}.md`, list.map(([, head, parts], i) => `## Tune ${i + 1} (${head})\n${parts.map(([n, t]) => `${n}: ${plain(t)}`).join('\n')}\n`).join('\n')); console.log(`pile${k + 1}: ${list.map(([n], i) => `${i + 1}=${n}`).join(', ')}`);
}
