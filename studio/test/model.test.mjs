// node --test studio/test/   edits, undo, saving, and what the compiler makes of them
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as M from '../src/model.js';
import { compile } from '../src/compile.js';
import { Session, timeline } from '../src/session.js';
import * as T from '../src/theory.js';

const dir = new URL('../songs/', import.meta.url), songs = Object.fromEntries(fs.readdirSync(dir).filter(f => /^w\d+\.json$/.test(f)).map(f => [f.slice(1, 3), JSON.parse(fs.readFileSync(new URL(f, dir)))]));
const freeze = o => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); Object.values(o).forEach(freeze); } return o; };
const load = w => freeze(M.prepare(songs[w]));
const near = (a, b, eps = 1e-3) => assert.ok(Math.abs(a - b) <= eps, `${a} is not ${b}`);
const heard = (p, opts) => compile(p, opts).notes.map(n => `${n.t.toFixed(3)} ${n.track} ${n.n} ${n.layers.map(l => `${l.def}:${(l.a.note ?? l.a.rate ?? 0).toFixed?.(2)}:${l.a.amp.toFixed(4)}:${(l.a.sustain ?? 0).toFixed(3)}:${(l.a.release ?? 0).toFixed(3)}`)}`).sort();

for (const w of Object.keys(songs)) {
  const p = load(w), X = M.index(p);
  test(`week ${w}: every block, loop, sound and effect it names exists`, () => {
    for (const c of p.clips) { const q = X.pats.get(c.p), t = X.tracks.get(q.track); for (const n of q.notes) { assert.ok(t.voices[n.x || 0]); assert.ok(n.t >= 0 && n.t < q.len + 1e-6, `${q.id} note at ${n.t} of ${q.len}`); const u = (c.bus || [-1])[n.b || 0]; assert.ok(u === -1 || t.fx[u], `${c.id} slot ${n.b}`); } }
    assert.equal(new Set(p.clips.map(c => c.id)).size, p.clips.length); assert.equal(new Set(p.patterns.map(q => q.id)).size, p.patterns.length);
  });
  test(`week ${w}: storage form is lossless`, () => {
    const back = M.prepare(M.unpack(JSON.parse(JSON.stringify(M.pack(p))))); assert.deepEqual(heard(back), heard(p)); assert.deepEqual(M.changes(p, back), []);
    assert.ok(JSON.stringify(M.pack(p)).length < 200_000);
  });
  test(`week ${w}: moving a block moves its notes and nothing else`, () => {
    for (const c of [p.clips[3], p.clips[Math.floor(p.clips.length / 2)]]) {
      const q = M.moveClips(p, c.id, 2 * p.bar), a = compile(p).notes, b = compile(q).notes;
      const pick = (ns, own) => ns.filter(n => (n.clip === c.id) === own).map(n => [n.t, n.n, n.track]);
      assert.deepEqual(pick(a, false), pick(b, false)); assert.deepEqual(pick(a, true).map(([t, ...r]) => [+(t + 2 * p.bar).toFixed(4), ...r]), pick(b, true).map(([t, ...r]) => [+t.toFixed(4), ...r]));
      assert.equal(M.changes(p, q).length, 1); assert.match(M.changes(p, q)[0], /moved from bar/);
    }
  });
  test(`week ${w}: pitch of a block shifts every note and sample by that much`, () => {
    for (const c of [p.clips.find(c => X.tracks.get(X.pats.get(c.p).track).kind === 'notes'), p.clips.find(c => X.tracks.get(X.pats.get(c.p).track).kind === 'drums')]) {
      const q = M.transposeClips(p, c.id, 3), a = compile(p).notes.filter(n => n.clip === c.id), b = compile(q).notes.filter(n => n.clip === c.id); assert.equal(a.length, b.length);
      a.forEach((n, i) => n.layers.forEach((l, j) => { const m = b[i].layers[j]; if (l.a.note !== undefined) near(m.a.note - l.a.note, 3); else if (l.buf) near(Math.log2((m.a.rate ?? 1) / (l.a.rate ?? 1)) * 12, 3); near(l.a.amp, m.a.amp); }));
      assert.deepEqual(heard(M.transposeClips(q, c.id, -3)), heard(p)); assert.deepEqual(M.changes(p, M.transposeClips(q, c.id, -3)), []);
    }
  });
  test(`week ${w}: splitting and trimming keep what is heard`, () => {
    const c = p.clips.filter(c => c.len > X.pats.get(c.p).len + 0.5)[0] || p.clips.find(c => c.len >= 4), [q, made] = M.splitClips(p, c.id, c.t + c.len / 2 + 0.01); assert.equal(made.length, 1);
    assert.deepEqual(heard(q), heard(p)); const r = M.resizeClip(p, c.id, 'l', c.t + 1), lost = compile(p).notes.filter(n => n.clip === c.id && n.t < c.t + 1 - 1e-4).length;
    assert.equal(compile(r).notes.length, compile(p).notes.length - lost); assert.deepEqual(heard(M.resizeClip(r, c.id, 'l', c.t)), heard(p));
  });
  test(`week ${w}: own copy of a loop: edits reach only that block`, () => {
    const c = p.clips.find(c => X.uses.get(c.p).length > 2 && X.tracks.get(X.pats.get(c.p).track).kind === 'notes'), q = M.uniqueClips(p, c.id), own = M.patternOf(q, c.id); assert.notEqual(own.id, c.p); assert.deepEqual(heard(q), heard(p));
    const r = M.moveNotes(q, own.id, own.notes.map(n => n.i), 0, 2), a = compile(p).notes, b = compile(r).notes;
    assert.deepEqual(a.filter(n => n.clip !== c.id).map(n => n.n), b.filter(n => n.clip !== c.id).map(n => n.n)); assert.ok(b.filter(n => n.clip === c.id).every((n, i) => n.n === a.filter(m => m.clip === c.id)[i].n + 2));
  });
  test(`week ${w}: notes: add, move, resize, remove; loop length`, () => {
    const c = p.clips.find(c => X.tracks.get(X.pats.get(c.p).track).kind === 'notes'), id = c.p, [q, i] = M.addNote(p, id, { t: 0.5, n: 67, l: 1.5 }), n = M.index(q).pats.get(id).notes.find(n => n.i === i);
    assert.equal(n.n, 67); near(n.l, 1.5); const s = compile(q).notes.filter(x => x.note === n); assert.equal(s.length, X.uses.get(id).filter(c => c.len > 0.5).length || 1); near((s[0].end - s[0].t), 1.5, 0.6);
    const long = compile(M.resizeNotes(q, id, i, 1)).notes.find(x => x.note.i === i && x.clip === c.id); near(long.end - s.find(x => x.clip === c.id).end, 1, 0.02);
    assert.deepEqual(heard(M.removeNotes(q, id, i)), heard(p)); const far = M.moveNotes(q, id, i, 999, 0); assert.ok(M.index(far).pats.get(id).notes.find(n => n.i === i).t < X.pats.get(id).len);
    assert.equal(M.moveNotes(p, id, X.pats.get(id).notes.map(n => n.i), -99, 0).patterns.find(q => q.id === id).notes[0].t, 0);
    const half = M.setPatternLength(p, id, X.pats.get(id).len / 2); assert.ok(compile(half).notes.length < compile(p).notes.length); assert.deepEqual(heard(M.setPatternLength(half, id, X.pats.get(id).len)), heard(p));
  });
  test(`week ${w}: drum hits: a new hit sounds like the others of its row, through the same effects`, () => {
    const t = p.tracks.find(t => t.kind === 'drums'), all = compile(p).notes.filter(n => n.track === t.id);
    for (let row = 0; row < t.rows.length; row++) {
      const like = all.find(n => M.rowOf(t, n.note) === row); if (!like) continue;
      for (const c of [X.lanes.get(t.id)[0], X.lanes.get(t.id)[2] || X.lanes.get(t.id)[1]]) {
        const [q, i] = M.addNote(p, c.p, { t: 0.123, row }), hit = compile(q).notes.find(n => n.clip === c.id && n.note.i === i); assert.ok(hit, `${t.rows[row]}`);
        assert.ok(all.some(n => M.rowOf(t, n.note) === row && JSON.stringify(n.layers.map(l => l.def)) === JSON.stringify(hit.layers.map(l => l.def)) && String(n.unit).split('@')[0] === String(hit.unit).split('@')[0]), `${t.rows[row]} plays like a known hit`);
        const others = n => !(n.clip && n.note.i === i && M.index(q).clips.get(n.clip)?.p === c.p); assert.deepEqual(compile(q).notes.filter(others).map(n => [n.t, n.track, n.unit, n.n]), compile(p).notes.map(n => [n.t, n.track, n.unit, n.n]));
      }
    }
    const c = X.lanes.get(t.id)[0], n = X.pats.get(c.p).notes[0], down = M.rowNotes(p, c.p, n.i, 1); if (t.rows.length > 1 && M.rowOf(t, n) + 1 < t.rows.length) assert.equal(M.rowOf(t, M.index(down).pats.get(c.p).notes.find(m => m.i === n.i)), M.rowOf(t, n) + 1);
  });
  test(`week ${w}: another instrument plays a loop at the same pitches and times`, () => {
    const [a, b] = p.tracks.filter(t => t.kind === 'notes'), c = X.lanes.get(a.id)[0], q = M.retrackClips(p, c.id, b.id), was = compile(p).notes.filter(n => n.clip === c.id), now = compile(q).notes.filter(n => n.clip === c.id);
    assert.deepEqual(now.map(n => [n.t, n.n]), was.map(n => [n.t, n.n])); assert.ok(now.every(n => n.track === b.id)); assert.equal(M.retrackClips(p, c.id, p.tracks.find(t => t.kind === 'drums').id), p);
  });
  test(`week ${w}: sections can be repeated, removed and moved`, () => {
    const i = p.sections.findIndex(s => s.hook), s = p.sections[i], q = M.repeatSection(p, i); assert.equal(q.sections.length, p.sections.length + 1); assert.equal(q.length, p.length + s.len);
    const at = (r, t0, len) => compile(r).notes.filter(n => n.t >= t0 - 1e-4 && n.t < t0 + len - 1e-4).map(n => `${(n.t - t0).toFixed(3)} ${n.track} ${n.n} ${String(n.unit).split('@')[0]}`).sort();
    assert.deepEqual(at(q, s.t + s.len, s.len), at(p, s.t, s.len)); assert.deepEqual(at(q, s.t, s.len), at(p, s.t, s.len)); assert.deepEqual(at(q, s.t + 2 * s.len, 40), at(p, s.t + s.len, 40));
    assert.deepEqual(heard(M.removeSection(q, i + 1)).map(x => x.replace(/^\S+/, t => (+t).toFixed(2))), heard(p).map(x => x.replace(/^\S+/, t => (+t).toFixed(2))));
    const m = M.moveSection(p, i, -1); assert.equal(m.sections[i - 1].name, s.name); assert.equal(m.length, p.length); assert.deepEqual(at(m, m.sections[i - 1].t, s.len), at(p, s.t, s.len)); assert.equal(compile(m).notes.length, compile(p).notes.length);
    assert.deepEqual(M.moveSection(m, i - 1, 1).sections.map(x => [x.name, x.t, x.len]), p.sections.map(x => [x.name, x.t, x.len]));
  });
  test(`week ${w}: playback from anywhere: later notes the same, held chords come back in, effects in the right state`, () => {
    const all = compile(p), mid = all.notes[Math.floor(all.notes.length * 0.6)].t + 0.3, part = compile(p, { from: mid, chase: true }), late = part.notes.filter(n => n.t > mid + 1e-6);
    assert.deepEqual(late.map(n => [n.t, n.track, n.n]), all.notes.filter(n => n.t > mid + 1e-6).map(n => [n.t, n.track, n.n])); for (const n of part.notes) for (const l of n.layers) assert.ok(l.dt >= 0 && Object.values(l.a).every(Number.isFinite));
    for (const i of part.insts) assert.ok(i.t0 >= mid - 1e-6 && i.t1 > i.t0);
  });
  test(`week ${w}: engine messages are complete: no missing nodes, numbers only, buses returned`, () => {
    const c = compile(p), bufs = Object.fromEntries(Object.keys(p.samples).map((k, i) => [k, i + 1])), s = new Session(p, { bufs }), tl = timeline(p, c, s), alive = new Set([0]); let synths = 0;
    for (const [t, ms] of tl) { assert.ok(t >= 0); for (const m of ms) { if (m[0] === '/g_new') { assert.ok(alive.has(m[3])); alive.add(m[1]); } if (m[0] === '/s_new') { synths++; assert.ok(alive.has(m[4]), `group of ${m[1]}`); alive.add(m[2]); for (let i = 5; i < m.length; i += 2) { assert.equal(typeof m[i], 'string'); assert.ok(Number.isFinite(m[i + 1]), `${m[1]} ${m[i]}`); } } if (m[0] === '/n_set') assert.ok(alive.has(m[1])); } }
    assert.ok(synths > c.notes.length); assert.ok(s.alloc.nextBus < 512);
  });
}
test('undo and redo are exact, merged steps count once', () => {
  const m = new M.Model(); m.load(songs['01']); const p0 = m.project, id = p0.clips[5].id; let calls = 0; m.on(() => calls++);
  assert.equal(m.changed, false); m.edit('move', p => M.moveClips(p, id, 4)); for (let i = 0; i < 5; i++) m.edit('pitch', p => M.transposeClips(p, id, 1), { merge: 'x' });
  assert.equal(m.past.length, 2); assert.equal(m.changed, true); const p2 = m.project; assert.equal(m.undo(), 'pitch'); assert.equal(m.undo(), 'move'); assert.equal(m.project, p0); assert.equal(m.undo(), null); m.redo(); m.redo(); assert.equal(m.project, p2); assert.equal(calls, 10);
  assert.equal(m.edit('nothing', p => p), false); m.edit('back', () => m.original); assert.equal(m.changed, false);
});
test('keys, notes and positions', () => {
  const e = T.parseKey('E major'), ab = T.parseKey('Ab major'), dm = T.parseKey('D minor'); assert.equal(T.noteName(68, e), 'G#4'); assert.equal(T.noteName(68, ab), 'Ab4'); assert.equal(T.noteName(70, dm), 'Bb4'); assert.equal(T.noteName(60), 'C4');
  assert.ok(T.inKey(66, e)); assert.ok(!T.inKey(65, e)); assert.equal(T.stepInKey(64, 1, e), 66); assert.equal(T.stepInKey(64, -1, e), 63); assert.equal(T.stepInKey(64, 7, e), 76); assert.equal(T.barBeat(148, songs['01']), '38.1'); assert.equal(T.clock(136, songs['01']), '0:48');
  assert.equal(T.gridBeats(songs['12'], '8'), T.isCompound(songs['12']) ? 1 / 3 : 0.5);
});
