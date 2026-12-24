// built songs with every channel staged, from settings the format has already (no other drums, no hands): what does it cost to play?
import { writeFileSync } from 'fs';
const I = await import('/tmp/claude-0/s/704629355729/scratchpad/third/record/js/improve.mjs');
const R = '/tmp/claude-0/s/704629355729/scratchpad/third/record';
const { readFileSync } = await import('fs'); const place = JSON.parse(readFileSync(`${R}/an/place.json`));
for (const s of ['pop', 'trap', 'house', 'poppunk']) {
  const a = I.load(`${R}/proj/${s}0-done.json`); let p = I.levels(a, Object.fromEntries(Object.entries(place[`${s}0`] || {}).map(([k, v]) => [k, Math.min(v * 0.7, 5)])));
  p = I.floors(p, { cut: -3 }); p = I.phone(p); p = I.wide(p, { spread: 0.5, mix: 0.75 }); p = I.room(p, { size: 0.42, dark: 0.35, drums: 0.16, lead: 0.12, music: 0.12 }); p = I.ride(p, { verse: -3, drums: -2, build: -4, tone: 0.78 });
  writeFileSync(`proj/${s}-A.json`, JSON.stringify(a)); writeFileSync(`proj/${s}-B.json`, JSON.stringify(p)); console.log(s, 'ok');
}
