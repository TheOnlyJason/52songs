// node --test studio/test/tools/players-keeps.test.mjs   the feel through everything that rebuilds a song
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.document = { hidden: false, addEventListener() {} }; globalThis.window = globalThis;
const M = await import('../../src/model.js'), { compile } = await import('../../src/compile.js'), F = await import('../../src/players/feel.js'), { build } = await import('../../src/rack/styles.js'), { build: arranged } = await import('../../src/arrange/build.js'), { plan } = await import('../../src/arrange/forms.js'), { hunks, mixed } = await import('../../src/takes/diff.js'), { apply } = await import('../../src/ops.js'), { sounding } = await import('../../src/score.js');
const J = JSON.stringify, STYLES = ['pop', 'rnb', 'boombap', 'folk', 'trap', 'house'], beat = s => M.prepare(build({ style: s, week: 'oabcdefg' })), song = s => { const p = beat(s); return M.prepare(arranged(p, plan(p))); };
const heard = p => compile(p).notes.map(n => [n.track, n.on, +(n.t - n.on).toFixed(5), n.note.n, n.layers.map(la => [la.def, +la.a.amp.toFixed(5)])]);
const written = p => p.tracks.map(t => [t.id, sounding(p, t.id).map(s => [M.round(s.t), s.n, M.round(s.m.l), s.m.v ?? 1])]);

test('a song built of a loop keeps the feel, and its notes are those of the machine', () => {
  for (const s of STYLES) { const p = song(s), bare = F.without(beat(s)), q = M.prepare(arranged(bare, plan(bare))); assert.deepEqual(p.feel, beat(s).feel); assert.equal(J(written(p)), J(written(q)), s); const l = heard(p).filter(n => Math.abs(n[2]) > 1e-4).length; assert.ok(l > heard(p).length * 0.3, `${s}: ${l} of ${heard(p).length} beside the line`); }
});
test('opened again it has the same notes and plays the same', () => { for (const s of STYLES) { const p = song(s), q = M.prepare(JSON.parse(J(p))); M.checked(q); assert.ok(M.same(p, q)); assert.equal(J(written(p)), J(written(q))); assert.equal(J(heard(p)), J(heard(q)), s); } });
test('quiet sections are played with accents, too', () => {
  for (const s of ['pop', 'folk']) { const p = beat(s), q = { ...p, patterns: p.patterns.map(k => ({ ...k, notes: k.notes.map(n => ({ ...n, v: M.round((n.v ?? 1) * 0.7) })) })) }, force = x => { const play = F.player(x), t = x.tracks.find(k => k.id === 'drums'), l = x.patterns.find(k => k.track === 'drums'); return l.notes.map(n => play(t, l, n, n.t)?.dB ?? 0); }, a = force(p), b = force(q); assert.ok(a.some(d => Math.abs(d) > 1), s); assert.ok(a.every((d, i) => Math.abs(d - b[i]) < 0.01), s); }
});
test('Take Diff sees no feel in the notes, and loses it with none of its pieces', () => {
  for (const s of ['pop', 'trap']) { const p = song(s), t = p.tracks.find(k => k.role === 'lead').id, q = M.setTrack(M.setTrack(p, t, { vol: 0.5 }), 'bass', { tr: 12 }), l = hunks(p, q); assert.equal(l.length, 2, J(l.map(h => h.text))); for (const off of [new Set([l[0].id]), new Set([l[1].id]), new Set(l.map(h => h.id))]) { const r = mixed(p, q, off); assert.deepEqual(r.feel, p.feel); M.checked(r); } assert.equal(J(heard(mixed(p, q, new Set(l.map(h => h.id))))), J(heard(p))); }
});
test('Claude writes a loop anew: the feel stays, the others play as before', () => {
  const p = song('pop'), r = apply(p, [{ op: 'write', track: 'Bass', notes: '1: 1 F2 1, 2 F2 1, 3 C3 1, 4 C3 1' }]); assert.deepEqual(r.failed, []); assert.deepEqual(r.project.feel, p.feel); const others = x => heard(x).filter(n => n[0] !== 'bass'); assert.equal(J(others(r.project)), J(others(p))); const own = heard(r.project).filter(n => n[0] === 'bass' && n[1] < 4); assert.equal(own.length, 4); assert.ok(own.some(n => Math.abs(n[2]) > 1e-4));
});
test('a drum on a channel of its own is played by the same hand, also when it is taken out twice', async () => {
  const { rowOut } = await import('../../src/mixer/apart.js'), drums = (p, ids) => compile(p).notes.filter(n => ids.includes(n.track)).map(n => J([n.on, n.t, n.layers.map(l => [l.def, l.buf, l.a])])).sort();
  for (const s of STYLES) { const p = song(s), rows = p.tracks.find(t => t.id === 'drums').rows; let q = p; const ids = ['drums']; for (const r of rows.keys()) { let id; [q, id] = rowOut(q, 'drums', r); ids.push(id); } M.checked(M.prepare(q)); assert.deepEqual(drums(q, ids), drums(p, ['drums']), s); let id; [q, id] = rowOut(q, ids[1], 0); assert.deepEqual(drums(q, [...ids, id]), drums(p, ['drums']), s); }
});
test('a recorded hit is computed no longer than its recording lasts, and never cut short', () => {
  for (const s of ['pop', 'rnb', 'folk', 'house']) { const p = beat(s), l = compile(p).notes.flatMap(n => n.layers.filter(la => /^studio_sampler/.test(la.def)).map(la => [la, n.n])); let hits = 0; for (const [la] of l) { const [name] = la.buf.split('@'), z = p.samples[name].zones.find(z => la.buf === `${name}@${z.start}`); if (z.loop) continue; const lasts = (z.end - z.start) / 2 ** ((la.a.note - z.root) / 12), held = (la.a.attack || 0) + (la.a.decay || 0) + la.a.sustain; assert.ok(held < lasts + 0.05, `${s} ${la.buf} ${held} ${lasts}`); if (held > lasts) hits++; } assert.ok(hits > 10, `${s} ${hits}`); }
});
