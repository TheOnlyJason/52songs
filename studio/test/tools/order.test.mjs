// node --test studio/test/tools/order.test.mjs   the rows of a song at the moment it is made
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.document = { hidden: false, addEventListener() {} }; globalThis.window = globalThis;
const { build } = await import('../../src/rack/styles.js'), { inOrder } = await import('../../src/order.js'), M = await import('../../src/model.js'), { wholeSong } = await import('../../src/ghost/next.js'), ids = p => p.tracks.map(t => t.id), first = (p, id) => { const x = M.index(p); return Math.min(...(x.lanes.get(id) || []).filter(c => !c.mute && x.pats.get(c.p).notes.length).map(c => c.t)); };
test('a song whose rows are in order is not made anew', () => { const q = inOrder(build({ style: 'pop' })); assert.equal(inOrder(q), q); });
test('who comes in first stands first, their own tune before all, noises last', () => {
  const p = build({ style: 'rnb' }), late = { ...p, clips: p.clips.map(c => M.index(p).pats.get(c.p).track === 'drums' ? { ...c, t: c.t + 16 } : c) }, row = ids(inOrder(late)); assert.ok(row.indexOf('drums') > row.indexOf('bass'), row.join()); const mine = { ...late, patterns: late.patterns.map(q => q.track === 'lead' ? { ...q, by: 'me' } : q) }; assert.equal(ids(inOrder(mine))[0], 'lead'); assert.equal(inOrder(inOrder(mine)).tracks.map(t => t.id).join(), ids(inOrder(mine)).join());
  const noise = { ...mine, tracks: [{ ...mine.tracks[0], id: 'fx', name: 'Transitions', kind: 'notes', role: 'fx' }, ...mine.tracks] }; assert.equal(ids(inOrder(noise)).at(-1), 'fx');
});
test('ten whole songs of one style: not always the drums in front, every row in its turn', () => {
  const fronts = new Set(); for (const style of ['trap', 'pop', 'lofi', 'house', 'rnb', 'boombap', 'drill', 'afro', 'reggaeton', 'poppunk']) { const p = build({ style, week: 'oabcdefg' }), s = wholeSong(p); assert.ok(s, style); const q = s.make(0).project, l = q.tracks.filter(t => t.role !== 'fx' && !t.aside && Number.isFinite(first(q, t.id))).map(t => Math.floor(first(q, t.id) / q.bar + 1e-3)); fronts.add(q.tracks[0].id); assert.equal(q.tracks.length >= p.tracks.length, true); if (process.env.SHOW) console.log(style, q.tracks.map(t => t.name).join(' | '), l.join()); assert.equal(M.checked(JSON.parse(JSON.stringify(M.pack(q)))).tracks[0].id, q.tracks[0].id); } assert.ok(fronts.size > 1, [...fronts].join());
});
