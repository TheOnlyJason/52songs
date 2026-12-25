// The sound files that the written tunes of the styles need, as JSON: tools/studio_build.py leaves them out of its packs, because on a first visit one of them would bring half a megabyte of others along
import { STYLES, build } from '../studio/src/rack/styles.js';
import { SEEDS } from '../studio/src/rack/seeds.js';

const used = new Set(); for (const s of STYLES) for (let turn = 0; turn < (SEEDS[s.id]?.turns.length || 0); turn++) for (const [name, x] of Object.entries(build({ style: s.id, turn }).samples)) used.add(x.src || `vendor/samples/${name}.txt`);
console.log(JSON.stringify([...used]));
