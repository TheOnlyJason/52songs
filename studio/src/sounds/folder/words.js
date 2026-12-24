import { read } from '../find.js';
import { inWords, tidy } from '../mine.js';

const spaced = s => s.replace(/\.\w{2,4}$/, '').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_\-.]+/g, ' ');
/** a name that says what the file is, with the nearest folder that does when the name alone does not: "Snares/Tight 04.wav" */
export function telling(path) { const parts = path.split('/'), file = parts.pop(); if (read(inWords(file)).kinds.length || /loop|break|\d\s*bpm/i.test(file)) return file; const near = parts.findLast(kindsOf); return near ? `${near} ${file}` : file; }
/** 0: another file; else 1 and one more for every folder above it that is the same */
export function alike(a, b) { const l = s => s.normalize('NFC').toLowerCase().split(/[\\/]+/).filter(Boolean).reverse(), x = l(a), y = l(b); let n = 0; while (n < x.length && n < y.length && x[n] === y[n]) n++; return n; }
const byFolder = new Map();
const kindsOf = d => { if (!byFolder.has(d)) { if (byFolder.size > 5000) byFolder.clear(); byFolder.set(d, read(inWords(d)).kinds.length > 0 || /loop/i.test(d)); } return byFolder.get(d); };
export function namedKind(path) { const name = spaced(telling(path)); if (/\bloops?\b|\bbreaks?\b|\d\s*bpm/i.test(name)) return 'loop'; const { kinds } = read(inWords(telling(path))); return kinds.find(k => k !== '808') || kinds[0] || 'sample'; }
export const fold = w => w.normalize('NFD').replace(/\p{M}/gu, '').replace(/ß/g, 'ss');
export const titleOf = path => tidy(path.split('/').at(-1));
export const wordsIn = (folder, path) => [...new Set(`${folder} ${spaced(path.replace(/\//g, ' '))}`.toLowerCase().normalize('NFC').split(/[^\p{L}\p{N}]+/u).flatMap(w => [w, fold(w)]).filter(w => w.length > 1 || /\d/.test(w)))].slice(0, 32);
/** the same file has the same id on every visit; its path stays on the device, because a favourite is written down by its id */
export function idOf(folder, path) { let a = 0xdeadbeef, b = 0x41c6ce57; for (const c of `${folder}/${path}`) { const x = c.codePointAt(0); a = Math.imul(a ^ x, 2654435761); b = Math.imul(b ^ x, 1597334677); } a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909); return `file-${(b >>> 0).toString(36)}${(a >>> 0).toString(36)}`; }
