import * as V from './voice.js';
import { at, end, mapOf } from './plan.js';

let channels = null, rate = 0, tr = null, spots = null;
const mono = () => channels.length > 1 ? Float32Array.from(channels[0], (v, i) => (v + channels[1][i]) / 2) : channels[0];
onmessage = ({ data }) => {
  const { id, job } = data, tell = (from, to) => { let last = 0; return x => { if (x - last > 0.02) { last = x; postMessage({ id, progress: from + (to - from) * x }); } }; };
  try {
    if (job === 'load') { ({ channels, rate } = data); const x = mono(); tr = data.tr || V.track(x, rate, { onProgress: tell(0, 1) }); spots = null; postMessage({ id, done: { tr, notes: V.notes(tr) } }); }
    else {
      const dur = channels[0].length / rate; spots ||= V.marks(mono(), rate, tr); const out = V.sing(channels, rate, tr, { shift: V.shifts(tr, data.notes), map: mapOf(data.notes, dur, data.k), spots, onProgress: tell(0, 1) });
      const l = data.clean ? V.hush(out, rate, data.notes.map(n => [at(n), end(n)])) : out; postMessage({ id, done: { channels: l } }, l.map(x => x.buffer));
    }
  } catch (e) { postMessage({ id, wrong: e.message }); }
};
