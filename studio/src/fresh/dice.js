export { dice } from '../rack/groove.js';
export const pick = (roll, l) => l[Math.floor(roll() * l.length)];
/** a number for a name, so that every part of a song has its own dice: a new writer of tunes then leaves the beats as they were */
export const seedFor = (seed, name) => { let h = seed >>> 0; for (const c of name) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193) >>> 0; return h; };
