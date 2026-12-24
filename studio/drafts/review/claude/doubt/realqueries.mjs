// every text Claude itself really gave to find_sounds in the recorded answers
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
const root = '/tmp/claude-0/s/704629355729/scratchpad/review/tree/studio/drafts/real', found = new Set();
const walk = d => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (f.endsWith('.json')) { const see = x => { if (Array.isArray(x)) x.forEach(see); else if (x && typeof x === 'object') { if ((x.name === 'find_sounds' || x.tool === 'find_sounds')) found.add(`${p.slice(root.length + 1)} :: ${JSON.stringify(x.input ?? x.args ?? x)}`); Object.values(x).forEach(see); } }; try { see(JSON.parse(readFileSync(p))); } catch (e) { console.log(p, e.message); } } } };
walk(root); for (const f of found) console.log(f);
