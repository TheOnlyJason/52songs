import { readFileSync, writeFileSync } from 'fs';
const I = await import('/tmp/claude-0/s/704629355729/scratchpad/third/record/js/improve.mjs');
const a = JSON.parse(readFileSync('proj/trap-A.json', 'utf8')), put = (n, p) => writeFileSync(`proj/trap-${n}.json`, JSON.stringify(p));
put('strip', { ...a, tracks: a.tracks.map(t => ({ ...t, pan: 0.01 })) });
put('wide', { ...I.wide(a, { spread: 0, mix: 0.75 }) });
put('room1', { ...a, scale: { ...a.scale, fx_studio_reverb: [] }, tracks: a.tracks.map((t, i) => i === 2 ? { ...t, send: 0.1 } : t) });
put('ride', I.ride(a));
put('phone', I.phone(a));
