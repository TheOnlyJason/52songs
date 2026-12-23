// Where played notes go: the grid, its strength, the ends of a loop.  node --test
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
globalThis.matchMedia ||= () => ({ matches: false }); const store = new Map(); globalThis.localStorage ||= { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
const M = await import('../../src/model.js'), { Hands, pulled } = await import('../../src/record/hands.js'), { setSwing, swung } = await import('../../src/rack/steps.js');
const songs = ['01', '12'].map(w => { return M.prepare(JSON.parse(fs.readFileSync(new URL(`../../songs/w${w}.json`, import.meta.url)))); });
const near = (a, b, m) => assert.ok(Math.abs(a - b) < 1e-3, `${m || ''} ${a} for ${b}`);

test('strength: none leaves a note where it was played, all puts it on the grid, half goes half the way', () => { for (const p of songs) { const s = setSwing(p, 0); near(pulled(s, 1.08, 0.25, 0), 1.08); near(pulled(s, 1.08, 0.25, 1), 1); near(pulled(s, 1.08, 0.25, 0.5), 1.04); near(pulled(s, 1.2, 0.25, 1), 1.25); near(pulled(s, 1.08, 0, 1), 1.08); near(pulled(s, 0.95, 1 / 3, 1), 1); } });
test('a song with swing pulls the second 16ths to where its own are', () => { const p = setSwing(songs[0], 0.6), want = swung(p, 0.25); assert.ok(want > 0.26); near(pulled(p, 0.27, 0.25, 1), want); near(pulled(p, 0.98, 0.25, 1), 1); });
test('the ends of a loop: a note a little before the end is its first beat, a little before the start is the start, nothing outlasts it', () => {
  for (const p of songs) { const track = p.tracks.find(t => t.kind !== 'drums' && t.kind !== 'audio'), [r, id] = M.addPattern(p, track.id, 4), h = Object.assign(Object.create(Hands.prototype), { opts: { grid: 0.25, pull: 1 } }), lay = (raw, len = 0.5) => { const [s, i] = h.lay(r, id, { raw, len, what: { n: 60 }, v: 0.8 }); return M.index(s).pats.get(id).notes.find(n => n.i === i); };
    near(lay(3.95).t, 0); near(lay(-0.1).t, 0); near(lay(3.7, 9).l, 0.25); near(lay(1.02).l, 0.5); near(lay(1.02).v, 0.8); assert.ok(lay(2, 0.001).l >= 0.1); }
});
test('the same pitch at the same moment replaces, another one makes a chord', () => { const p = songs[1], track = p.tracks.find(t => t.kind !== 'drums' && t.kind !== 'audio'), [r, id] = M.addPattern(p, track.id, 4), h = Object.assign(Object.create(Hands.prototype), { opts: { grid: 0.25, pull: 1 } }); let [s] = h.lay(r, id, { raw: 1, len: 1, what: { n: 60 }, v: 1 }); [s] = h.lay(s, id, { raw: 1.03, len: 0.5, what: { n: 60 }, v: 0.5 }); assert.equal(M.index(s).pats.get(id).notes.length, 1); near(M.index(s).pats.get(id).notes[0].v, 0.5); [s] = h.lay(s, id, { raw: 1.03, len: 0.5, what: { n: 64 }, v: 0.5 }); assert.equal(M.index(s).pats.get(id).notes.length, 2); });
