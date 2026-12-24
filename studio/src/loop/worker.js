import { hearLoop } from './ear.js';
import { refit } from './stretch.js';
onmessage = ({ data: { id, job, channels, rate, ...how } }) => { try { const done = job === 'hear' ? hearLoop(channels[0], channels[1] || null, rate, how.name, how.sure) : refit(channels, rate, how); postMessage({ id, done }, job === 'hear' ? [] : done.map(x => x.buffer)); } catch (e) { postMessage({ id, wrong: String(e?.message || e) }); } };
