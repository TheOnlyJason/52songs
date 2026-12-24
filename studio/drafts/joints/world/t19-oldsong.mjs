// songs made with the older page: are they read by the new one, and do they give the same events?
import fs from 'node:fs';
const N = '/tmp/claude-0/s/704629355729/scratchpad/online/studio', O = '/tmp/claude-0/s/704629355729/scratchpad/joints/world/old/studio';
const [MN, MO, CN, CO, SO, SN] = await Promise.all([`${N}/src/model.js`, `${O}/src/model.js`, `${N}/src/compile.js`, `${O}/src/compile.js`, `${O}/src/rack/styles.js`, `${N}/src/rack/styles.js`].map(f => import(f)));
const strip = o => JSON.stringify(o, (k, v) => typeof v === 'number' ? Math.round(v * 1e6) / 1e6 : v);
const songs = [['w01', JSON.parse(fs.readFileSync(`${O}/songs/w01.json`, 'utf8'))], ['w12', JSON.parse(fs.readFileSync(`${O}/songs/w12.json`, 'utf8'))], ...SO.STYLES.map(s => [`style ${s.id}`, SO.build({ style: s.id, week: 'oabcdef1' })])];
console.log('compile exports', Object.keys(CN).join(' '));
for (const [name, raw] of songs) {
  const saved = JSON.parse(JSON.stringify(MO.pack(MO.prepare(raw)))); let a, b, err = ''; try { a = MO.prepare(MO.checked(structuredClone(saved))); b = MN.prepare(MN.checked(structuredClone(saved))); } catch (e) { console.log(name, 'cannot be read:', e.message); continue; }
  const run = (C, p) => { const c = C.compile(p); return c.events || c; }; let x, y; try { x = run(CO, a); y = run(CN, b); } catch (e) { console.log(name, e.stack.split('\n').slice(0, 3)); continue; } const X = strip(x), Y = strip(y); if (X !== Y) { let i = 0; while (X[i] === Y[i]) i++; err = `DIFFERENT at ${i}: old ${X.slice(i - 80, i + 60)} | new ${Y.slice(i - 80, i + 60)}`; } console.log(name.padEnd(20), Array.isArray(x) ? x.length : Object.keys(x), err || 'same events');
}
