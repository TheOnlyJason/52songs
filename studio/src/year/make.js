import { build } from '../rack/styles.js';
import { get, needs } from '../sounds/library.js';

/** the sounds of a week as `build` wants them: those of the library that no style uses */
const soundsOf = plan => Object.fromEntries([...plan.kit.map(r => r[1]), ...plan.seeds.parts.map(p => p.voice), ...['lead', 'echo'].map(k => plan.seeds.turns[0][k])].filter(Boolean).flatMap(id => { const s = get(id); return s ? [[id, { voice: s.voice, ...needs(s) }]] : []; }));
/** a week of songs.json as a song. The library has to be loaded */
export const songOf = (plan, { title, genre, week } = {}) => ({ ...build({ style: plan.style, own: { ...plan, sounds: soundsOf(plan) }, meter: plan.meter, title, week }), ...(genre ? { genre } : {}) });
