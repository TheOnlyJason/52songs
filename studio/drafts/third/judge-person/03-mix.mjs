// what the mixer of a built song holds, from the project the page saved
import fs from 'fs';
const p = JSON.parse(fs.readFileSync(process.argv[2]));
for (const t of p.tracks) console.log((t.name + ' '.repeat(14)).slice(0, 14), t.role, 'vol', t.vol ?? 1, 'pan', t.pan ?? 0, 'send', t.send ?? 0, 'strip', JSON.stringify(t.strip || null), 'duck', JSON.stringify(t.duck || null), 'rack', (t.rack || []).length, 'lines', JSON.stringify(t.lines || null)?.slice(0, 60), 'fx', (t.fx || []).map(f => f.fx).join(','), 'sound', t.sound || JSON.stringify(t.sounds || {}).slice(0, 100));
console.log('mix', JSON.stringify(p.mix || null), 'genre', p.genre, 'swing', p.swing);
