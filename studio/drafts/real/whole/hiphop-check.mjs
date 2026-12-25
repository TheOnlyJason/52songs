// node hiphop-check.mjs hooks.json : playable, and the summit not first in bar 7
import { readFileSync } from 'node:fs'; import { faults, read } from '../why/bank-check.mjs';
for (const h of JSON.parse(readFileSync(process.argv[2]))) { let l; try { const { notes } = read(h), top = Math.max(...notes.map(m => m.n)), bar = Math.floor(notes.find(m => m.n === top).t / 4 + 1e-6) + 1; l = [...faults(h), ...(bar === 7 ? ['the highest note comes in bar 7 for the first time'] : [])]; } catch (e) { l = [e.message]; } console.log(`${h.nr} "${h.title}": ${l.join('; ') || 'nothing to mend'}`); }
