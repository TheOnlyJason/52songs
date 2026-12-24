import { features } from './measure.js';
onmessage = ({ data: { id, l, r, rate, how } }) => { let f = null; try { f = features(l, r, rate, how); } catch { /* silent, then */ } postMessage({ id, f }); };
