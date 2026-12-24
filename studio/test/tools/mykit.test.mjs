import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../../src/model.js';
import * as R from '../../src/rack/steps.js';
import { build } from '../../src/rack/styles.js';
import { noteLayers } from '../../src/compile.js';
import { kitFrom, kitInto } from '../../src/rack/mykit.js';

const song = (style, bpm) => M.prepare(build({ style, turn: 0, bpm, week: 'otestaa' })), drums = p => p.tracks.find(t => t.kind === 'drums'), heard = (p, t, row) => t.voices.filter(v => v.row === row).map((v) => noteLayers(p, t, { t: 0, n: 60, l: v.len, x: t.voices.indexOf(v), i: 0 }).layers.map(l => ({ def: l.def, buf: l.buf, a: Object.fromEntries(Object.entries(l.a).map(([k, x]) => [k, +x.toFixed(3)])) })));
const alike = (x, y, what) => { if (typeof x === 'number') return assert.ok(Math.abs(x - y) < 2e-3 + Math.abs(y) * 1e-3, `${what}: ${x} ${y}`); if (x === null || typeof x !== 'object') return assert.equal(x, y, what); assert.deepEqual(Object.keys(x).sort(), Object.keys(y).sort(), what); for (const k in x) alike(x[k], y[k], `${what} ${k}`); };
test('a kit goes to another song at another tempo and sounds the same there, with what was set on its drums', () => {
  for (const style of ['trap', 'house', 'lofi', 'dnb', 'folk']) { let a = song(style, 140); a = R.setRow(a, drums(a).id, 0, { vol: 0.7, up: 3, long: -0.5 }); const kit = JSON.parse(JSON.stringify(kitFrom(a, drums(a).id))), b = song('ballad', 80), [q, id] = kitInto(b, kit), t = M.index(q).tracks.get(id); M.checked(JSON.parse(JSON.stringify(M.pack(q)))); assert.deepEqual(t.rows, drums(a).rows); assert.deepEqual(R.rowSettings(t, 0), R.rowSettings(drums(a), 0)); t.rows.forEach((_, r) => alike(heard(q, t, r), heard(a, drums(a), r), `${style} ${t.rows[r]}`)); assert.equal(q.patterns.length, b.patterns.length, 'sounds only, no notes'); }
});
test('its sounds for the drums that are there: the beat stays, kick for kick', () => {
  const a = song('trap', 140), b = song('house', 124), kit = kitFrom(a, drums(a).id), [q, id] = kitInto(b, kit, { track: drums(b).id }), t = M.index(q).tracks.get(id), was = drums(b); assert.deepEqual(q.patterns, b.patterns); assert.deepEqual(t.rows.slice(0, was.rows.length), was.rows); assert.equal(new Set(t.rows).size, t.rows.length); M.checked(JSON.parse(JSON.stringify(M.pack(q))));
  const k = was.rows.indexOf('Kick'); assert.deepEqual(heard(q, t, k)[0], heard(a, drums(a), drums(a).rows.indexOf('Kick'))[0]); assert.equal(t.voices.slice(0, was.voices.length).every((v, i) => v.row === was.voices[i].row), true);
});
test('a sample of the same name that is another recording gets a name of its own', () => {
  const a = song('house', 120), kit = kitFrom(a, drums(a).id), [name] = Object.keys(kit.samples), other = { ...a, samples: { ...a.samples, [name]: { ...a.samples[name], src: 'own:abc' } } }, [q, id] = kitInto(other, kit), t = M.index(q).tracks.get(id); assert.equal(q.samples[name].src, 'own:abc'); assert.ok(t.voices.some(v => v.layers.some(l => l.y === `*${name}_2`)));
});
