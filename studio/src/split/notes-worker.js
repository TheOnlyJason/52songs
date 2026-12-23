// Turns one recorded voice into notes (notes.js) without holding up the page.
import { RANGES, follow, notes } from './notes.js';
onmessage = ({ data: { left, right, range } }) => { try { postMessage(notes(follow(i => (left[i] + right[i]) / 2, left.length, RANGES[range]))); } catch (e) { postMessage({ error: String(e?.message || e) }); } };
