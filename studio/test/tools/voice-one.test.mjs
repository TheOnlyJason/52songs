// node --test studio/test/tools/voice-one.test.mjs     the voice and what was made of it are one: whatever happens to its blocks, nothing of it sounds where the voice does not sing
import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../../src/model.js';
import { apply } from '../../src/ops.js';
import { IDS, YOURS, alongside, derived, face, facing, gathered, leadOf, rowsOf, stale, stampOf, volumeOf, withParts } from '../../src/sing/one.js';

const SRC = 'own:abc', BPM = 120, dice = seed => { let a = seed * 48271 % 2147483647 || 1; return () => (a = a * 16807 % 2147483647) / 2147483647; };
const voice = y => ({ len: 1, layers: [{ y: `*${y}`, m: 's', amp: 1, a: {}, p: 'mono_player' }] }), track = (id, more) => ({ id, name: id, kind: 'audio', role: 'vocal', color: '#888888', voices: [voice(id === 'v' ? 'abc' : `abc_${id.slice(6)}`)], fx: [], ...more });
/** the hook is sung from second 2 to 6 and 20 to 24 of the recording; the left double comes from another take, which lies 3 s later in itself */
const AS = { [IDS.left]: { spans: [[2, 6], [20, 24]], at: 3 }, [IDS.high]: { spans: [[20, 24]], at: 0, last: 1 }, [IDS.echo]: { spans: [[5, 6], [12, 13]], at: 0 } };
const base = () => {
  const ids = ['v', ...Object.keys(AS)], samples = { abc: { dur: 40, src: SRC, players: ['mono_player'] }, ...Object.fromEntries(Object.entries(AS).map(([id, as]) => [`abc_${id.slice(6)}`, { dur: 40, src: `own:${id}`, players: ['mono_player'], of: { src: SRC, dur: 40, notes: [[0, 1, 60]], as: { src: SRC, by: 'raw', vol: 1, ...as } } }])) };
  const p = { week: '01', title: 'T', bpm: BPM, key: 'C major', meter: '4/4 (bar = 4 beats)', bar: 4, length: 160, src: '01', master: [], samples, scale: { mono_player: [], bd: [] }, sections: [{ name: 'Verse', t: 0, len: 32, i: 0 }, { name: 'Chorus', t: 32, len: 32, i: 1, hook: 1 }, { name: 'End', t: 64, len: 96, i: 2 }],
    tracks: [track('drums', { kind: 'drums', role: 'drums', rows: ['Kick'], voices: [{ len: 1, layers: [{ y: 'bd', amp: 1, a: {} }] }] }), track('v', { name: 'My voice' }), ...Object.keys(AS).map(id => track(id, { role: 'backing' }))], patterns: [{ id: 'd', name: 'Beat', track: 'drums', len: 4, notes: [{ t: 0, n: 60, l: 1, i: 0 }] }, ...ids.map(id => ({ id: `p-${id}`, name: id, track: id, len: 80, notes: [{ t: 0, n: 60, l: 80, i: 0 }] }))], clips: [{ id: 'k', p: 'd', t: 0, len: 160 }, { id: 'c', p: 'p-v', t: 8, len: 60 }] };
  return derived(M.prepare(gathered(p, ['v'])));
};
const lane = (p, id) => (M.index(p).lanes.get(id) || []), rows = p => Object.keys(AS).filter(id => M.index(p).tracks.has(id)), near = (a, b, e = 0.004) => Math.abs(a - b) < e;
/** what sounds of a row at a beat: which second of the sung sound, how loud, at which speed */
const sounds = (p, id, b) => { const T = M.index(p).tracks.get(id); if (!T || T.mute || T.vol === 0) return []; const at = AS[id]?.at || 0; return lane(p, id).filter(c => !c.mute && b >= c.t && b < c.t + c.len).map(c => { const up = (c.tr || 0) + (T.tr || 0); return { sec: ((c.off || 0) + b - c.t) * 60 / p.bpm * 2 ** (up / 12) - at, g: (c.g ?? 1) * (id === 'v' ? T.vol ?? 1 : 1) * M.fadeAt(c, b - c.t), up }; }); };
const leads = p => p.tracks.filter(t => t.kind === 'audio' && t.role === 'vocal').map(t => t.id);
function whole(p, what) {
  M.checked(M.pack(p)); for (let b = 0.13; b < 150; b += 0.37) {
    const own = leads(p).flatMap(id => { const s = sounds(p, id, b); return s.map(x => ({ ...x, g: x.g * (id === 'v' ? 1 : (M.index(p).tracks.get(id).vol ?? 1)) })); });
    for (const id of rows(p)) { const as = p.samples[`abc_${id.slice(6)}`]?.of.as; for (const s of sounds(p, id, b)) assert.ok(own.some(o => near(o.sec, s.sec) && near(o.g, s.g, 0.02) && o.up === s.up), `${what}: ${id} sounds alone at beat ${b.toFixed(2)}, second ${s.sec.toFixed(2)} of the voice; the voice: ${JSON.stringify(own)}`); if (!as || as.off || as.last) continue; for (const o of own) if (AS[id].spans.some(([x, y]) => o.sec > x + 0.05 && o.sec < y - 0.05) && o.g > 0) assert.ok(sounds(p, id, b).some(s => near(o.sec, s.sec)), `${what}: ${id} is missing at beat ${b.toFixed(2)}, second ${o.sec.toFixed(2)}`); }
  } assert.equal(derived(p), p, `${what}: worked out twice it stays as it is`);
}
const model = p => { const m = new M.Model({ rule: alongside }); m.load(p); return m; };

test('one row, one name, one set of controls; opened again all are there', () => {
  const p = base(); whole(p, 'at first'); assert.equal(leadOf(p), 'v'); assert.deepEqual(rowsOf(p).map(t => t.id), ['drums', 'v']); assert.equal(rowsOf(p, true).length, 5); assert.equal(facing(p, 'v').length, 4); assert.equal(face(p, p.tracks[1]).name, 'Your voice'); assert.equal(gathered(p, ['v']), p, 'made again: the same group');
  assert.deepEqual(lane(p, IDS.left).map(c => [c.t, c.len, c.off]), [[12, 8, 10], [48, 8, 46]]); assert.deepEqual(lane(p, IDS.high).map(c => c.t), [48]);
});
test('a group of the person\'s own, two rows of recordings, a song from before: nothing is hidden, and nothing is changed there', () => {
  const own = { ...base(), groups: [{ id: 'g1', name: 'Mine' }] }; own.tracks = own.tracks.map(t => t.id === 'v' ? { ...t, group: 'g1' } : (({ group: _, ...k }) => k)(t)); assert.equal(gathered(own, ['v']), own); const two = base(), q = { ...two, tracks: [...two.tracks, track('w', { group: YOURS })] }; assert.equal(leadOf(q), null);
  const p = base(), old = { ...p, samples: Object.fromEntries(Object.entries(p.samples).map(([k, s]) => [k, s.of ? { ...s, of: { ...s.of, as: undefined } } : s])) }; assert.equal(leadOf(old), null); assert.equal(rowsOf(old).length, 5); assert.equal(alongside(old, M.removeClips(old, ['c'])).clips.length, old.clips.length - 1);
});
const HAND = {
  'moved': q => M.moveClips(q, ['c'], 5), 'deleted': q => M.removeClips(q, ['c']), 'shorter': q => M.setClips(q, ['c'], c => ({ ...c, len: 7 })), 'trimmed at the start': q => M.setClips(q, ['c'], c => ({ ...c, t: 15, off: 7, len: 53 })), 'muted': q => M.setClips(q, ['c'], { mute: true }), 'softer': q => M.setClips(q, ['c'], { g: 0.3 }), 'at level 0': q => M.setClips(q, ['c'], { g: 0 }), 'faded': q => M.fadeClips(M.fadeClips(q, ['c'], 'fi', 8), ['c'], 'fo', 20),
  'pitched': q => M.transposeClips(q, ['c'], 2), 'copied': q => M.duplicateClips(q, ['c'], 70)[0], 'on a row of its own': q => M.rowClips(q, ['c'], null, 'Two')[0], 'the row muted': q => M.setTrack(q, 'v', { mute: true }), 'the row softer': q => M.setTrack(q, 'v', { vol: 0.4 }), 'the row silent': q => M.setTrack(q, 'v', { vol: 0 }), 'the row higher': q => M.setTrack(q, 'v', { tr: 3 }), 'the row removed': q => M.removeTrack(q, 'v'), 'another tempo': q => M.setSong(q, { bpm: 90 }),
};
test('by hand: whatever is done to the block or the row', () => { for (const [name, fn] of Object.entries(HAND)) { const m = model(base()), was = m.project; assert.ok(m.edit(name, fn), name); whole(m.project, name); m.undo(); assert.equal(m.project, was); whole(m.project, `${name}, taken back`); m.redo(); whole(m.project, `${name}, again`); } });
test('a hole, two halves, each half on its own', () => {
  const m = model(base()); m.edit('split', q => M.splitClips(q, ['c'], 14)[0]); whole(m.project, 'two halves'); assert.equal(lane(m.project, IDS.left).reduce((s, c) => s + c.len, 0), 16, 'nothing is lost by a cut'); const [a, b] = lane(m.project, 'v').map(c => c.id);
  for (const id of [a, b]) for (const [name, fn] of Object.entries({ muted: q => M.setClips(q, [id], { mute: true }), moved: q => M.moveClips(q, [id], 71), deleted: q => M.removeClips(q, [id]) })) { m.edit(name, fn); whole(m.project, `one half ${name}`); m.undo(); } m.edit('split', q => M.splitClips(q, [b], 18)[0]); const mid = lane(m.project, 'v')[1].id; m.edit('hole', q => M.removeClips(q, [mid])); whole(m.project, 'a hole'); assert.deepEqual(sounds(m.project, IDS.left, 16), []);
});
test('level 0 and up again, off and on, another take and back: everything comes back', () => {
  const m = model(base()), clips = JSON.stringify(m.project.clips); m.edit('0', q => M.setClips(q, ['c'], { g: 0 })); m.edit('1', q => M.setClips(q, ['c'], ({ g: _, ...c }) => c)); assert.equal(JSON.stringify(m.project.clips), clips); m.edit('take', q => M.setClips(q, ['c'], c => ({ ...c, off: 19, len: 10 }))); whole(m.project, 'another take'); m.edit('back', q => M.setClips(q, ['c'], c => ({ ...c, off: 0, len: 60 }))); assert.equal(JSON.stringify(m.project.clips), clips);
  m.edit('off', q => withParts(q, `abc_left`, { off: 1 })); assert.equal(lane(m.project, IDS.left).length, 0); m.edit('mute', q => M.setTrack(q, 'v', { mute: true })); m.edit('mute', q => M.setTrack(q, 'v', { mute: false })); assert.equal(lane(m.project, IDS.left).length, 0, 'switched off stays off'); whole(m.project, 'one switched off');
});
test('harmonies only where the hook is sung last, also after a copy', () => { const m = model(base()); m.edit('copy', q => M.duplicateClips(q, ['c'], 70)[0]); assert.deepEqual(lane(m.project, IDS.high).map(c => c.t), [118]); whole(m.project, 'copied'); });
test('by words and by Claude: every operation that names the voice', () => {
  for (const name of ['My voice', 'Your voice']) for (const o of [{ op: 'mute', tracks: name, bars: 'all' }, { op: 'mute', tracks: name, bars: '4-5' }, { op: 'mute', tracks: name, bars: 'Chorus' }, { op: 'level', tracks: name, db: 3 }, { op: 'level', tracks: name, db: -6, bars: '4' }, { op: 'level', tracks: name, to: -8 }, { op: 'clear', tracks: name, bars: '4-5' }, { op: 'remove_track', track: name }]) {
    const p = base(), r = apply(p, [o]); assert.ok(r.done.length, `${JSON.stringify(o)}: ${r.failed.map(f => f.error || f.text || JSON.stringify(f))}`); const q = alongside(p, r.project); whole(q, JSON.stringify(o)); if (o.op === 'remove_track') assert.deepEqual(q.tracks.map(t => t.id), ['drums']); if (o.db === 3) { assert.ok(near(volumeOf(q, 'v'), 1.413, 0.01)); assert.equal(q.tracks[1].vol, undefined, 'the whole voice, not only a part of it'); }
  }
});
test('tuned anew: what was made is silent until it is made again', () => {
  const p = base(), notes = [[0, 1, 60, 61]], tuned = more => ({ ...p, samples: { ...p.samples, abc: { ...p.samples.abc, of: { src: SRC, dur: 40, notes, ...more } } } }), q = alongside(p, tuned()); assert.equal(rows(q).reduce((n, id) => n + lane(q, id).length, 0), 0); assert.equal(stale(q).length, 3); assert.equal(derived(q), q);
  assert.equal(stale(alongside(p, tuned({ due: 1 }))).length, 0, 'not while the voice itself is still being sung'); assert.equal(stampOf({ notes: [[0, 1, 60]] }), 'raw'); assert.notEqual(stampOf({ notes: [[0, 1, 60]], k: 1.2 }), 'raw'); const by = stampOf({ notes }), r = rows(q).reduce((s, id) => withParts(s, `abc_${id.slice(6)}`, { by }), q), again = derived(r); assert.equal(JSON.stringify(again.clips), JSON.stringify(p.clips)); assert.equal(stale(again).length, 0);
});
test('an effect in time on the voice holds for all of it; hands on a made block change nothing', () => {
  const p = base(), q = alongside(p, { ...p, times: [{ id: 'g', track: 'v', k: 'gate', t: 40, len: 8 }] }); assert.equal(q.times.length, 4); assert.equal(derived(q), q); assert.equal(alongside(q, { ...q, times: q.times.filter(e => e.id !== 'g') }).times.length, 0); const m = model(p), id = lane(p, IDS.left)[0].id; for (const fn of [r => M.moveClips(r, [id], 4), r => M.removeClips(r, [id]), r => M.rowClips(r, [id], null)[0]]) { const was = m.project; m.edit('x', fn); assert.deepEqual(m.project.clips, was.clips); }
  assert.ok(m.edit('sound', r => M.setTrack(r, IDS.left, { vol: 0.2 }))); assert.ok(m.edit('row away', r => M.removeTrack(r, IDS.left))); whole(m.project, 'one of its rows taken out');
});
test('two hundred changes in a row, by chance', () => {
  for (const seed of [1, 2, 3, 4]) { const r = dice(seed), m = model(base()), log = []; for (let i = 0; i < 50; i++) {
    const own = leads(m.project).flatMap(id => lane(m.project, id)); if (!own.length) { m.undo(); log.push('undo'); continue; } const c = own[Math.floor(r() * own.length)], d = 0.5 + r() * (c.len - 1), l = [q => M.splitClips(q, [c.id], c.t + d)[0], q => M.moveClips(q, [c.id], Math.round(r() * 20 - 10)), q => M.removeClips(q, [c.id]), q => M.setClips(q, [c.id], k => ({ ...k, mute: !k.mute })), q => M.setClips(q, [c.id], { g: r() * 2 }), q => M.fadeClips(q, [c.id], r() < 0.5 ? 'fi' : 'fo', r() * 8), q => M.duplicateClips(q, [c.id], Math.round(20 + r() * 40))[0], q => M.setTrack(q, 'v', { vol: 0.2 + r() }), q => M.rowClips(q, [c.id], null, 'Row')[0], q => M.setSong(q, { bpm: 80 + Math.round(r() * 60) }), null, null], k = Math.floor(r() * l.length); log.push(k); if (l[k]) m.edit('x', l[k]); else if (k === 10) m.undo(); else m.redo(); if (lane(m.project, 'v').length + 0 < 40) whole(m.project, `seed ${seed}, steps ${log.slice(-6)}`);
  } }
});
