import { heardFrom } from '../doctor/stretch.js';
import { judge } from './judge.js';

const heard = {};
const does = { sound({ side, p, s, parts }) { heard[side] = heardFrom(p, s, parts); return true; }, judge: d => judge({ ...d, a: heard.a, b: heard.b, verse: heard.verse || null }) };
onmessage = async ({ data }) => { try { postMessage({ n: data.n, ok: await does[data.do](data) }); } catch (e) { postMessage({ n: data.n, bad: e.stack || String(e) }); } };
