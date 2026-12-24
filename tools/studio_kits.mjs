import fs from 'node:fs';
import { STYLES } from '../studio/src/rack/styles.js';
import { SEEDS } from '../studio/src/rack/seeds.js';
import { SCALE, SAMPLES } from '../studio/src/rack/voices.js';
import { BEATS } from '../studio/src/fresh/beats.js';
import { PLAYERS } from '../studio/src/fresh/players.js';
import { get, load, needs } from '../studio/src/sounds/library.js';

const at = f => new URL(`../studio/src/${f}`, import.meta.url); load(JSON.parse(fs.readFileSync(at('sounds/library.json'))));
const names = x => typeof x === 'string' ? [x] : x && typeof x === 'object' ? Object.values(x).flatMap(names) : [];
const JAM = ['live-pop-ride'];   // the band of Live Jam (jam/kit.js) has what the styles have, and this
const ids = [...new Set([...JAM, ...STYLES.flatMap(s => [...s.kit.map(r => r[1]), ...s.parts.map(p => p.voice)]), ...Object.values(SEEDS).flatMap(s => [...s.parts.map(p => p.voice), ...s.turns.flatMap(t => Object.values(t))]), ...[BEATS, PLAYERS].flatMap(names)].filter(id => typeof id === 'string' && get(id)))].sort(), kits = {}, defs = new Set(Object.keys(SCALE)), samples = new Set(Object.keys(SAMPLES));
for (const id of ids) { const s = get(id); if (!s) throw new Error(`the library has no sound "${id}"`); const n = needs(s); kits[id] = { voice: s.voice, ...n }; Object.keys(n.scale).forEach(k => defs.add(k)); Object.keys(n.samples).forEach(k => { if (!n.samples[k].src) samples.add(k); }); }
fs.writeFileSync(at('rack/kits.js'), `export const KITS = ${JSON.stringify(kits, null, 1).replace(/\n {2,}/g, ' ')};\n`);
fs.writeFileSync(at('rack/needs.json'), `${JSON.stringify({ defs: [...defs].sort(), samples: [...samples].sort() })}\n`); console.log(`${ids.length} sounds of the library in the starters`);
