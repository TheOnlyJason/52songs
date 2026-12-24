import * as V from '../tune/voice.js';

const LOOK = 0.2; let was = new Float32Array(0);
onmessage = ({ data: { x, rate, end } }) => {   // the last fifth of a second again with every piece: a pitch needs some periods around it
  const keep = Math.round(LOOK * rate), all = new Float32Array(Math.min(was.length + x.length, keep + x.length)), old = was.subarray(Math.max(was.length + x.length - all.length, 0)); all.set(old); all.set(x, old.length); was = all.slice(Math.max(all.length - keep, 0));
  const { f, hop } = V.track(all, rate), from = Math.max(Math.floor((old.length / rate - 0.03) / hop), 0), upto = Math.min(f.length, Math.ceil((all.length / rate - 0.02) / hop)), out = []; for (let i = from; i < upto; i += 3) out.push([end - (all.length / rate - (i + 0.5) * hop), f[i]]); postMessage(out);
};
