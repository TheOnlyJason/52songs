import fs from 'node:fs';
import { STYLES } from '../studio/src/rack/styles.js';
import { SCALE, SAMPLES } from '../studio/src/rack/voices.js';
import { get, load, needs } from '../studio/src/sounds/library.js';

const at = f => new URL(`../studio/src/${f}`, import.meta.url); load(JSON.parse(fs.readFileSync(at('sounds/library.json'))));
const ids = [...new Set(STYLES.flatMap(s => s.kit.map(r => r[1])).filter(id => id.includes('-')))].sort(), kits = {}, defs = new Set(Object.keys(SCALE)), samples = new Set(Object.keys(SAMPLES));
for (const id of ids) { const s = get(id); if (!s) throw new Error(`the library has no sound "${id}"`); const n = needs(s); kits[id] = { voice: s.voice, ...n }; Object.keys(n.scale).forEach(k => defs.add(k)); Object.keys(n.samples).forEach(k => samples.add(k)); }
fs.writeFileSync(at('rack/kits.js'), `export const KITS = ${JSON.stringify(kits, null, 1).replace(/\n {2,}/g, ' ')};\n`);
fs.writeFileSync(at('rack/needs.json'), `${JSON.stringify({ defs: [...defs].sort(), samples: [...samples].sort() })}\n`); console.log(`${ids.length} sounds of the library in the starters`);
