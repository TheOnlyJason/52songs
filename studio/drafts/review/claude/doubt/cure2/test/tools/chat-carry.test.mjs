import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as M from '../../src/model.js';
import { apply, places } from '../../src/ops.js';
import { Turn } from '../../src/chat/turn.js';
import { toText } from '../../src/score.js';

const song = f => M.prepare(JSON.parse(fs.readFileSync(new URL(`../../songs/w${f}.json`, import.meta.url)))), bare = l => l.map(s => s.replace(/^[^:]*: /, ''));
const heard = (p, i) => p.tracks.map(t => toText(p, t.id, [[p.sections[i].t, p.sections[i].t + p.sections[i].len]]).flatMap(s => { const m = /^([\d,-]+): (.*)$/s.exec(s); return m ? m[1].split(',').flatMap(r => { const [a, b = a] = r.split('-').map(Number); return Array.from({ length: b - a + 1 }, (_, k) => `${a + k - Math.round(p.sections[i].t / p.bar)}: ${m[2]}`); }) : [s]; }).sort().join('\n'));
const id = s => `${s.i}/${s.k || 0}`;

test('what was made for a place lands in that place after sections were copied, moved or removed', () => {
  let r = 7; const some = n => { r = (r * 1103515245 + 12345) % 2147483648; return Math.floor(r / 65536) % n; }; let landed = 0, lost = 0;
  for (let k = 0; k < 60; k++) {
    const p = song(k % 2 ? '01' : '12'), i = some(p.sections.length), s = p.sections[i], a = Math.round(s.t / p.bar) + 1, z = Math.round((s.t + s.len) / p.bar), drums = p.tracks.find(t => t.kind === 'drums').name, bass = p.tracks.find(t => t.role === 'bass').name, range = `${a}-${z}`, turn = new Turn(p, {});
    const made = turn.change({ title: 'x', ops: [{ op: 'write', track: bass, notes: `${range}: 1 E2 1, 3 G2 .5` }, { op: 'level', tracks: drums, bars: s.name, db: -3 }, { op: 'mute', tracks: bass, bars: String(z) }] }); if (/Not done/.test(made)) continue; const want = heard(turn.now, i);
    let q = p; for (let n = 0; n <= some(3); n++) { const j = some(q.sections.length), what = some(5); if (what === 0) q = M.repeatSection(q, j); else if (what === 1) q = M.moveSection(q, j, some(2) ? 1 : -1); else if (what === 2 && q.sections.length > 2) q = M.removeSection(q, j); else if (what === 3) q = M.setSong(q, { bpm: 90 + some(60) }); else q = M.setTrack(q, q.tracks[some(q.tracks.length)].id, { vol: 0.7 }); }
    const there = q.sections.findIndex(x => id(x) === id(s)), l = turn.settle(q); if (there < 0) { assert.equal(l, null); lost++; continue; } assert.ok(l, `${k}: ${s.name} is still there, but the change was lost`); landed++;
    const got = heard(l[0].project, there), own = heard(q, there), odd = got.findIndex((x, n) => x !== ([bass, drums].includes(p.tracks[n].name) ? want : own)[n]); assert.ok(odd < 0, `${k}: ${s.name}, ${p.tracks[odd]?.name}: ${got[odd]?.slice(0, 300)} | ${want[odd]?.slice(0, 300)}`); for (let j = 0; j < q.sections.length; j++) if (j !== there) assert.deepEqual(heard(l[0].project, j), heard(q, j), `${k}: ${q.sections[j].name} was not meant`);
  }
  assert.ok(landed > 30, `${landed} landed, ${lost} had lost their place`);
});
test('an operation on all choruses means those that were there', () => {
  const p = song('01'), turn = new Turn(p, {}); turn.change({ title: 'x', ops: [{ op: 'level', tracks: 'Bass', bars: 'choruses', db: 2 }] }); const i = p.sections.findIndex(s => s.name === 'Verse 1'), q = M.repeatSection(p, i), [v] = turn.settle(q); assert.equal(places(p, 'choruses').length, 3); assert.ok(v.project !== q); assert.match(v.lines[0], /2 dB louder/);
});
