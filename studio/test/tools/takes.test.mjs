// node --test studio/test/tools/takes.test.mjs   Take Diff, the thinking part: what is different between two versions, and how takes are kept
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as M from '../../src/model.js';
import { apply } from '../../src/ops.js';
import * as sounds from '../../src/sounds/index.js';
import { heard, spotFor } from '../../src/takes/diff.js';
import { freeze, squeeze, thaw, unsqueeze } from '../../src/takes/keep.js';

const file = f => JSON.parse(fs.readFileSync(new URL(f, import.meta.url))), frozen = o => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); Object.values(o).forEach(frozen); } return o; };
sounds.load(file('../../src/sounds/library.json')); const one = frozen(M.prepare(file('../../songs/w01.json'))), twelve = frozen(M.prepare(file('../../songs/w12.json')));
const run = (p, ...ops) => { const r = apply(p, ops); assert.deepEqual(r.failed, []); return r.project; }, bar = n => (n - 1) * 4;

test('what is heard differently, and where', () => {
  let q = run(one, { op: 'clear', tracks: 'Drums', bars: '37-40' }), h = heard(q, one); assert.deepEqual(h.spans, [[bar(37), bar(41)]]); assert.ok(h.lost.length + h.clips.size > 0 && h.gone.length > 10 && !h.notes.size && !h.tracks.length); assert.equal(spotFor(q, h), bar(37)); assert.equal(spotFor(q, h, bar(38)), null); assert.equal(spotFor(q, h, 10), bar(37));
  h = heard(one, q); assert.ok(h.notes.size > 5 && !h.gone.length); assert.deepEqual(h.spans, [[bar(37), bar(41)]]);
  q = run(one, { op: 'level', tracks: 'Bass', db: -6 }); h = heard(q, one); assert.deepEqual(h.tracks, ['bass']); assert.equal(h.notes.size, 0); assert.equal(spotFor(q, h), one.sections.find(s => s.hook).t);
  const [cut] = M.splitClips(one, one.clips.slice(0, 40).map(c => c.id), 20); h = heard(cut, one); assert.equal(h.clips.size + h.notes.size + h.gone.length + h.spans.length, 0, 'cutting alone is not heard');
  q = run(one, { op: 'repeat_section', section: 'Chorus 1' }); h = heard(q, one); const s = q.sections.findIndex(k => k.k); assert.deepEqual([...h.sections], [[s, 'new']]); assert.equal(h.spans[0][0], q.sections[s].t); assert.ok([...h.clips.keys()].every(id => { const c = M.index(q).clips.get(id); return c.t > q.sections[s].t - 4.01 && c.t < q.sections[s].t + q.sections[s].len; }), 'what only moved along is not marked');
  q = run(one, { op: 'remove_section', section: 'Verse 2' }); h = heard(q, one); assert.equal(h.sections.size, 0); assert.ok(h.spans.length && h.notes.size === 0); q = run(one, { op: 'move_section', section: 'Bridge', before: 'Verse 1' }); assert.deepEqual([...heard(q, one).sections.values()], ['moved']); assert.equal(heard(run(one, { op: 'tempo', bpm: 120 }), one).whole, true);
});
test('a kept take is the same songs again, and small', () => {
  for (const p of [one, twelve]) {
    const v = [run(p, { op: 'level', tracks: 'all', bars: '9-12', db: 3 }), run(p, { op: 'repeat_section', section: p.sections[2].name }, { op: 'remove_track', track: p.tracks[1].name }, { op: 'tempo', bpm: 100 })];
    for (const q of v) { const d = JSON.parse(JSON.stringify(squeeze(p, q))), r = unsqueeze(p, d); assert.deepEqual(M.pack(r), M.pack(M.checked(q))); assert.ok(r.patterns.filter(k => p.patterns.includes(k)).length > p.patterns.length / 2, 'what did not change is shared'); }
    assert.ok(JSON.stringify(squeeze(p, v[0])).length < JSON.stringify(M.pack(p)).length / 2); const t = { id: 5, title: 'x', came: [p, ...v], projects: [v[0], v[0], v[1]] }, b = thaw(JSON.parse(JSON.stringify(freeze(t)))); assert.equal(b.title, 'x'); b.projects.forEach((q, i) => assert.ok(M.same(q, t.projects[i]))); assert.throws(() => thaw({ v: 1, before: {} }));
  }
});
