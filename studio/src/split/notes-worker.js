import { listen } from './listen.js';
onmessage = ({ data: { left, right, rate, kind } }) => { try { postMessage(listen(left, right, rate, kind)); } catch (e) { postMessage({ error: String(e?.message || e) }); } };
