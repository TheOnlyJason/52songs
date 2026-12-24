// node studio/test/tools/chords-measure.mjs FILE          every chord of weeks 1 and 12, the 16 styles and eight weeks of the year, with the notes under it, into FILE
// node studio/test/tools/chords-measure.mjs OLD NEW [md]  what has another name in NEW
import { readFileSync, writeFileSync } from 'node:fs';
import { build as whole } from '../../src/arrange/build.js';
import { best } from '../../src/arrange/cast.js';
import { plan } from '../../src/arrange/forms.js';
import { chordsOf } from '../../src/brain/harmony.js';
import { parseKey, spell } from '../../src/brain/keys.js';
import { checked, prepare } from '../../src/model.js';
import { sounding } from '../../src/score.js';
import { load } from '../../src/sounds/library.js';
import { songOf } from '../../src/year/make.js';
import { songs } from './ripple-measure.mjs';

const WEEKS = [2, 4, 9, 13, 24, 33, 40, 49], round = x => Math.round(x * 100) / 100;
export function many() { load(JSON.parse(readFileSync(new URL('../../src/sounds/library.json', import.meta.url)))); const cards = JSON.parse(readFileSync(new URL('../../src/year/songs.json', import.meta.url))); return [...songs(), ...WEEKS.map(w => { const p = songOf(cards[w], { title: `Week ${w}`, week: `ochords${String(w).padStart(2, '0')}` }), b = best(p); return [`Year ${w}`, prepare(checked(whole(p, plan(p, { take: [b.from, b.to] }))))]; })]; }
const read = p => { const key = parseKey(p.key), under = c => p.tracks.filter(t => t.kind === 'notes' && !t.mute && !['drums', 'perc', 'fx'].includes(t.role)).map(t => { const l = [...new Set(sounding(p, t.id, c.at, c.at + c.len).filter(m => m.t < c.at + c.len - 0.05 && m.t + m.m.l > c.at + 0.05).sort((a, b) => a.t - b.t).map(m => spell(((m.n % 12) + 12) % 12, key)))]; return l.length ? `${t.name}: ${l.join(' ')}` : ''; }).filter(Boolean).join('; '); return chordsOf(p).map(c => ({ at: round(c.at), bar: Math.floor(c.at / p.bar + 0.001) + 1, beat: round(c.at % p.bar + 1), len: round(c.len), name: c.name, sure: round(c.sure), under: under(c) })); };
const [a, b] = process.argv.slice(2);
if (process.argv[1].endsWith('chords-measure.mjs')) {
  if (a && !b) { const out = Object.fromEntries(many().map(([n, p]) => [n, { key: p.key, bar: p.bar, chords: read(p) }])); writeFileSync(a, JSON.stringify(out)); console.log(Object.entries(out).map(([n, s]) => `${n} ${s.chords.length}`).join(', ')); }
  else if (b) {
    const x = JSON.parse(readFileSync(a)), y = JSON.parse(readFileSync(b)); let all = 0, other = 0; for (const [n, s] of Object.entries(x)) {
      const over = t => l => l.find(c => t >= c.at - 0.01 && t < c.at + c.len - 0.01), end = Math.max(...s.chords.map(c => c.at + c.len)), seen = new Map(); for (let t = 0; t < end; t++) { all++; const o = over(t)(s.chords), m = over(t)(y[n].chords); if ((o?.name || '') === (m?.name || '')) continue; other++; const k = `${o?.name || 'none'} -> ${m?.name || 'none'}: ${m?.under || o?.under}`; seen.set(k, [...(seen.get(k) || []), `${Math.floor(t / s.bar) + 1}.${t % s.bar + 1}`]); }
      if (seen.size) console.log(`${n}, ${s.key}\n${[...seen].map(([k, l]) => `  ${k}  [beats ${l.slice(0, 6).join(' ')}${l.length > 6 ? `, ${l.length} in all` : ''}]`).join('\n')}`); } console.log(`${other} of ${all} beats have another name`); }
}
