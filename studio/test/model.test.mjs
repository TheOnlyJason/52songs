// node --test studio/test/   edits, undo, saving, and what the compiler makes of them
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as M from '../src/model.js';
import { compile, noteLayers } from '../src/compile.js';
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
      assert.equal(M.changes(p, q).length, 1); assert.match(M.changes(p, q)[0], /at bar \d+.*: moved to bar \d+/);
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
  test(`week ${w}: sections can be repeated, removed and moved; upbeats and last notes stay with their phrase, nothing is cut`, () => {
    // the notes of a section's blocks, counted from its start
    const own = (r, j) => { const s = r.sections[j], ids = new Set(M.blocksOf(r, j).map(c => c.id)); return compile(r).notes.filter(n => ids.has(n.clip)).map(n => `${(n.t - s.t).toFixed(2)} ${n.track} ${n.n} ${String(n.unit).split('@')[0]}`).sort(); }, all = r => heard(r).map(x => x.replace(/^\S+/, t => (+t).toFixed(2)));
    assert.equal(p.sections.reduce((n, _, j) => n + M.blocksOf(p, j).length, 0), p.clips.length, 'every block belongs to one section');
    const i = p.sections.findIndex(s => s.hook), s = p.sections[i], q = M.repeatSection(p, i); assert.equal(q.sections.length, p.sections.length + 1); assert.equal(q.length, p.length + s.len); assert.equal(q.sections[i + 1].name, `${s.name} (2)`);
    assert.deepEqual(own(q, i + 1), own(p, i)); p.sections.forEach((_, j) => assert.deepEqual(own(q, j > i ? j + 1 : j), own(p, j))); assert.equal(new Set(q.clips.map(c => c.id)).size, q.clips.length);
    assert.deepEqual(all(M.removeSection(q, i + 1)), all(p)); assert.deepEqual(M.changes(p, M.removeSection(q, i + 1)), []); const twice = M.repeatSection(q, i); assert.equal(twice.sections[i + 1].name, `${s.name} (3)`); assert.equal(new Set(twice.clips.map(c => c.id)).size, twice.clips.length);
    const m = M.moveSection(p, i, -1); assert.equal(m.sections[i - 1].name, s.name); assert.equal(m.length, p.length); assert.deepEqual(own(m, i - 1), own(p, i)); assert.deepEqual(own(m, i), own(p, i - 1)); assert.equal(m.clips.length, p.clips.length); assert.deepEqual(M.changes(p, M.moveSection(m, i - 1, 1)), [], 'there and back again');
    // the change list names the step, not every block that went along
    assert.deepEqual(M.changes(p, q), [`${s.name}: plays twice`]); assert.deepEqual(M.changes(p, m), [`${s.name}: moved, now after ${m.sections[i - 2].name}`]); assert.deepEqual(M.changes(p, M.removeSection(p, i)), [`${s.name}: taken out of the song`]); assert.deepEqual(M.changes(p, M.renameSection(p, 0, 'Start')), [`Section "${p.sections[0].name}" is now called "Start"`]);
    const c = M.blocksOf(q, i + 1)[0]; assert.deepEqual(M.changes(p, M.transposeClips(q, c.id, 2)).length, 2); assert.match(M.changes(p, M.transposeClips(q, c.id, 2))[1], /2 semitones up$/); assert.match(M.changes(p, M.removeClips(m, M.blocksOf(m, 0)[0].id))[1], /removed$/);
    // a block that really belongs to both sides is cut, and grows together again
    const long = { ...p, clips: [{ ...p.clips[0], id: 'long', t: s.t - 3 * p.bar, len: 6 * p.bar }] }, apart = M.moveSection(long, i, 1); assert.equal(apart.clips.length, 2); assert.deepEqual(M.moveSection(apart, i + 1, -1).clips, long.clips);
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
test('a block that was shortened ends there, a block that was only split sounds the same', () => {
  for (const w of Object.keys(songs)) { const p = load(w), X = M.index(p), id = t => X.pats.get(X.clips.get(t).p), long = p.clips.filter(c => { const q = id(c.id); return X.tracks.get(q.track).kind === 'notes' && c.len > 2 && q.notes.some(n => n.t < c.len * 0.4 && n.t + n.l > c.len * 0.6); }).slice(0, 6);
    assert.ok(long.length, w); for (const c of long) {
      const at = c.t + c.len / 2, [two, made] = M.splitClips(p, c.id, at); assert.equal(made.length, 1); const list = q => compile(q).notes.map(n => [n.t.toFixed(3), n.track, n.n, n.end.toFixed(3)].join(' ')).sort(); assert.deepEqual(list(two), list(p));
      const half = compile(M.removeClips(two, made)).notes.filter(n => n.clip === c.id), tail = Math.max(...half.map(n => n.t + n.note.l)); assert.ok(half.length); assert.ok(tail <= at + 0.051, `${c.id} rings until ${tail}, cut at ${at}`);
      const short = M.resizeClip(p, c.id, 'r', at); assert.ok(compile(short).notes.filter(n => n.clip === c.id).every(n => n.t + n.note.l <= at + 0.051)); }
  }
});
test('every kind of edit counts as a change and is described', () => {
  const p = load('01'), X = M.index(p), drums = p.patterns.find(q => X.tracks.get(q.track).id === 'drums' && q.notes.length > 3), tune = p.patterns.find(q => X.tracks.get(q.track).kind === 'notes' && q.notes.length > 2 && X.uses.get(q.id).length), block = X.uses.get(tune.id)[0].id, kick = drums.notes.find(n => M.rowOf(X.tracks.get('drums'), n) === 0) || drums.notes[0];
  const all = { 'drum hit to another row': M.rowNotes(p, drums.id, kick.i, 1), 'one note': M.pitchNotes(p, tune.id, tune.notes[0].i, v => v + 1), 'one level': M.velocity(p, tune.id, tune.notes[0].i, 0.3), 'another instrument': M.retrackClips(p, block, p.tracks.find(t => t.kind === 'notes' && t.id !== tune.track).id), 'an unplaced loop': M.addPattern(p, 'bass', 4)[0], 'left edge': M.resizeClip(p, block, 'l', X.clips.get(block).t + 1) };
  for (const [what, q] of Object.entries(all)) { assert.notEqual(q, p, what); assert.ok(!M.same(p, q), what); const c = M.changes(p, q); assert.ok(c.length && !/Small details/.test(c[0]), `${what}: ${c}`); }
  assert.match(M.changes(p, all['drum hit to another row'])[0], /1 hit moved from Kick to Snare/); assert.match(M.changes(p, all['another instrument']).join(), /played by|new/);
  const there = M.moveClips(p, block, 8), back = M.moveClips(there, block, -8); assert.ok(M.same(p, back)); assert.deepEqual(M.changes(p, back), []);
});
test('undo and redo are exact, merged steps count once', () => {
  const m = new M.Model(); m.load(songs['01']); const p0 = m.project, id = p0.clips[5].id; let calls = 0; m.on(() => calls++);
  assert.equal(m.changed, false); m.edit('move', p => M.moveClips(p, id, 4)); for (let i = 0; i < 5; i++) m.edit('pitch', p => M.transposeClips(p, id, 1), { merge: 'x' });
  assert.equal(m.past.length, 2); assert.equal(m.changed, true); const p2 = m.project; assert.equal(m.undo(), 'pitch'); assert.equal(m.undo(), 'move'); assert.equal(m.project, p0); assert.equal(m.undo(), null); m.redo(); m.redo(); assert.equal(m.project, p2); assert.equal(calls, 10);
  assert.equal(m.edit('nothing', p => p), false); m.edit('back', () => m.original); assert.equal(m.changed, false);
});
test('keys, notes and positions', () => {
  const e = T.parseKey('E major'), ab = T.parseKey('Ab major'), dm = T.parseKey('D minor'); assert.equal(T.noteName(68, e), 'G#4'); assert.equal(T.noteName(68, ab), 'Ab4'); assert.equal(T.noteName(70, dm), 'Bb4'); assert.equal(T.noteName(60), 'C4');
  assert.ok(T.inKey(66, e)); assert.ok(!T.inKey(65, e)); assert.equal(T.stepInKey(64, 1, e), 66); assert.equal(T.stepInKey(64, -1, e), 63); assert.equal(T.stepInKey(64, 7, e), 76); assert.deepEqual([1, -1, 2].map(k => T.stepInKey(70, k, e)), [71, 69, 73], 'a note outside the key goes into it'); assert.equal(T.barBeat(148, songs['01']), '38.1'); assert.equal(T.clock(136, songs['01']), '0:48');
  assert.equal(T.gridBeats(songs['12'], '8'), T.isCompound(songs['12']) ? 1 / 3 : 0.5);
});
/** hundreds of random edits, each with the model's own functions: what the editor can make, saving and loading must accept */
function shake(p, seed, steps) {
  let s = seed; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, of = a => a[Math.floor(r() * a.length)], some = a => a.filter(() => r() < 4 / a.length).concat(of(a)), g = () => of([0.25, 0.5, 1, 1 / 3, 4, 0.013]);
  const clips = q => some(q.clips).map(c => c.id), loop = q => of(q.patterns.filter(x => x.notes.length)), notes = l => some(l.notes).map(n => n.i), kind = (q, l) => M.index(q).tracks.get(l.track).kind;
  const does = {
    move: q => M.moveClips(q, clips(q), (r() - 0.5) * 40), pitch: q => M.transposeClips(q, clips(q), of([1, -1, 12, -12, 7, 40, -40])), right: q => { const c = of(q.clips); return M.resizeClip(q, c.id, 'r', c.t + c.len * r() * 3); }, left: q => { const c = of(q.clips); return M.resizeClip(q, c.id, 'l', c.t + c.len * (r() * 2 - 0.6)); },
    copy: q => M.duplicateClips(q, clips(q), g())[0], split: q => { const c = of(q.clips); return M.splitClips(q, c.id, c.t + of([r(), 0.0003 / c.len]) * c.len)[0]; }, remove: q => M.removeClips(q, of(q.clips).id), own: q => M.uniqueClips(q, clips(q)), instrument: q => M.retrackClips(q, clips(q), of(q.tracks.filter(t => t.kind === 'notes')).id), level: q => M.setClips(q, clips(q), { g: r() * 2 }), mute: q => M.setClips(q, clips(q), { mute: true }),
    place: q => M.addClip(q, of(q.patterns).id, r() * q.length)[0], empty: q => { const [a, id] = M.addPattern(q, of(q.tracks).id, q.bar); return M.addClip(a, id, r() * q.length)[0]; }, shorter: q => M.setPatternLength(q, loop(q).id, g() * 4),
    notes: q => { const l = loop(q); return M.moveNotes(q, l.id, notes(l), (r() - 0.5) * 6, of([0, 1, -30, 70])); }, tune: q => { const l = loop(q), d = of([1, -1, 25, -80]); return M.pitchNotes(q, l.id, notes(l), v => v + d); }, longer: q => { const l = loop(q); return M.resizeNotes(q, l.id, notes(l), (r() - 0.5) * 8); }, louder: q => { const l = loop(q); return M.velocity(q, l.id, notes(l), r() * 3); }, less: q => { const l = loop(q); return M.removeNotes(q, l.id, notes(l)); },
    add: q => { const l = loop(q), t = r() * l.len; return M.addNote(q, l.id, kind(q, l) === 'drums' ? { t, row: Math.floor(r() * M.index(q).tracks.get(l.track).rows.length) } : { t, n: 40 + Math.floor(r() * 40) })[0]; }, rows: q => { const l = loop(q); return kind(q, l) === 'drums' ? M.rowNotes(q, l.id, notes(l), of([1, -1, 3])) : q; }, more: q => { const l = loop(q); return M.duplicateNotes(q, l.id, notes(l), g(), of([0, 12, -7]))[0]; }, paste: q => { const l = loop(q); return M.pasteNotes(q, l.id, l.notes.slice(0, 5), r() * l.len)[0]; },
    twice: q => q.length > 1500 ? q : M.repeatSection(q, Math.floor(r() * q.sections.length)), cut: q => q.sections.length < 4 ? q : M.removeSection(q, Math.floor(r() * q.sections.length)), swap: q => M.moveSection(q, Math.floor(r() * q.sections.length), of([1, -1])), track: q => M.setTrack(q, of(q.tracks).id, { vol: r() * 2, tr: M.shift(0, of([0, 12, -12])), mute: r() < 0.2, solo: r() < 0.1 }), tempo: q => M.setSong(q, { bpm: 40 + r() * 200 }),
  };
  const log = []; for (let k = 0; k < steps; k++) { const what = of(Object.keys(does)); log.push(what); p = freeze(does[what](p)); }
  return [p, log];
}
for (const w of Object.keys(songs)) test(`week ${w}: whatever is edited can be saved, loaded and played`, () => {
  for (let seed = 1; seed <= 12; seed++) {
    let p = load(w); for (let k = 0; k < 6; k++) {
      let log; [p, log] = shake(p, seed * 100 + k, 25); const text = JSON.stringify(M.pack(p)); let back; assert.doesNotThrow(() => { back = M.checked(JSON.parse(text)); }, `seed ${seed}.${k}: ${log.join(' ')}`);
      assert.deepEqual(M.prepare(back), M.unpack(M.pack(p))); const c = compile(p); for (const n of c.notes) { assert.ok(Number.isFinite(n.t) && n.t >= 0, `${seed}.${k}`); for (const l of n.layers) for (const v of Object.values(l.a)) assert.ok(Number.isFinite(v), `${seed}.${k} ${JSON.stringify(l)}`); }
      const cs = M.changes(M.prepare(songs[w]), p); assert.ok(cs.length > 0 && cs.every(s => typeof s === 'string' && !/undefined|NaN|null/.test(s)), `${seed}.${k}: ${cs.find(s => /undefined|NaN|null/.test(s))}`);
    }
  }
});
test('a damaged or made-up project is refused', () => {
  const spoil = { 'no song': () => null, 'a list': () => [1, 2], 'a text': () => 'song', 'another file': () => ({ tracks: [], patterns: [], clips: [] }),
    'loop of no length': p => { p.patterns[3].len = 0; }, 'loop longer than any song': p => { p.patterns[3].len = 1e9; }, 'text as a pitch': p => { p.patterns[0].notes[0][1] = 'x'; }, 'negative time': p => { p.clips[2].t = -4; }, 'no number': p => { p.clips[2].t = null; }, 'block without a loop': p => { p.clips[0].p = 'nowhere'; }, 'loop without a track': p => { p.patterns[0].track = 'nobody'; },
    'note without a sound': p => { p.patterns[0].notes[0] = [0, 60, 1, 1, 99]; }, 'unknown synth': p => { p.tracks[0].voices[0].layers[0].y = 'nosuch'; }, 'unknown sample': p => { p.tracks[0].voices[0].layers[0] = { y: '*nosuch', p: 'mono_player', amp: 1, a: {} }; }, 'a built-in name as a sound': p => { p.tracks[0].voices[0].layers[0].y = 'constructor'; }, 'text as an argument': p => { p.tracks[0].voices[0].layers[0].a.cutoff = '<b>'; }, 'unknown effect': p => { p.clips.find(c => c.bus).bus[0] = 50; }, 'effects in a circle': p => { p.tracks.find(t => t.fx.length).fx[0].up = 0; },
    'the same block twice': p => { p.clips[1].id = p.clips[0].id; }, 'no sections': p => { p.sections = []; }, 'tempo 0': p => { p.bpm = 0; }, 'a colour that is code': p => { p.tracks[0].color = 'red;background:url(x)'; }, 'a million blocks of a tiny loop': p => { p.patterns[0].len = 0.01; for (const c of p.clips) { c.p = p.patterns[0].id; c.len = 1e5; } } };
  for (const [what, change] of Object.entries(spoil)) { const p = JSON.parse(JSON.stringify(M.pack(M.prepare(songs['01'])))), q = change(p); assert.throws(() => M.checked(q === undefined ? p : q), undefined, what); }
});
test('a project of another song is told apart, one of a revised song is not and can be described', () => {
  const a = load('01'), b = load('12'); assert.ok(!M.kindred({ ...a, week: '12' }, b)); assert.ok(!M.kindred(a, b)); assert.ok(M.kindred(M.transposeClips(a, a.clips[0].id, 2), a)); assert.ok(M.changes(b, { ...a, week: '12' }).length > 5);
  // the song was revised: one instrument is gone, one is new, a drum sound was taken out
  const last = a.tracks.at(-1), drums = a.tracks.find(t => t.kind === 'drums'), out = new Set(a.patterns.filter(q => q.track === last.id).map(q => q.id)), used = new Set(a.patterns.filter(q => q.track === drums.id).flatMap(q => q.notes.map(n => n.x || 0)));
  const old = { ...a, src: 'old', patterns: a.patterns.filter(q => !out.has(q.id)), clips: a.clips.filter(c => !out.has(c.p)), tracks: a.tracks.filter(t => t !== last).map(t => t === drums ? { ...t, rows: [...t.rows, 'Cowbell'], voices: [...t.voices, { ...t.voices[0], row: t.rows.length }] } : t) };
  assert.ok(used.size && M.kindred(old, a) && M.kindred(a, old)); assert.doesNotThrow(() => M.checked(M.pack(old))); assert.ok(M.changes(a, old).some(l => l.startsWith(last.name))); assert.ok(M.changes(old, a).some(l => l.startsWith(last.name)));
});

test('a filter sweep stays as it was when its block is moved, copied or played alone', () => {
  const p = load('01'), t = p.tracks.find(x => x.id === 'guitar'), u = t.fx.findIndex(x => x.on && x.auto), [a, b] = t.fx[u].on[0], mine = c => M.trackOf(p, c.id) === t && c.t > a + 1 && c.t < b;
  /** the filter's cutoff `x` beats after the start of the block, read from what the engine is told */
  const cutoff = (r, opts, at) => { const c = compile(r, opts), i = c.insts.find(k => k.track === t.id && k.unit === u && k.t0 <= at + 1e-6 && k.t1 > at), spb = c.spb; assert.ok(i, `effect at ${at}`); let slide = i.a.cutoff_slide || 0, from = i.a.cutoff, to = i.a.cutoff, t0 = i.t0, s = 0; const now = z => s > 0 ? from + (to - from) * Math.min((z - t0) / s, 1) : to; for (const k of i.ctl) if (k.t <= at + 1e-6 && k.a.cutoff !== undefined) { slide = k.a.cutoff_slide ?? slide; from = now(k.t); to = k.a.cutoff; t0 = k.t; s = slide / spb; } return now(at); };
  const blocks = p.clips.filter(mine); assert.ok(blocks.length >= 2); const far = Math.ceil(p.length / p.bar) * p.bar;
  for (const c of blocks) {
    const here = [0.5, c.len - 0.5].map(x => cutoff(p, {}, c.t + x)), on = r => k => M.index(r).clips.get(k), q = M.moveClips(p, c.id, far - c.t), n = on(q)(c.id); assert.ok(Math.abs(here[0] - t.fx[u].a.cutoff) > 0.2, 'the sweep has moved');
    [0.5, c.len - 0.5].forEach((x, i) => assert.ok(Math.abs(cutoff(q, {}, n.t + x) - here[i]) < 0.05, `moved: ${cutoff(q, {}, n.t + x)} instead of ${here[i]}`));
    const [r, made] = M.duplicateClips(p, c.id, far + 8 - c.t), k = on(r)(made[0]); assert.ok(Math.abs(cutoff(r, {}, k.t + 0.5) - here[0]) < 0.05); assert.ok(Math.abs(cutoff(M.moveClips(r, made, -4), {}, k.t - 3.5) - here[0]) < 0.05, 'and moved on');
    assert.ok(Math.abs(cutoff(p, { pattern: c.p, clip: c.id }, (c.off || 0) + 0.5) - here[0]) < 0.05, 'loop alone'); assert.ok(Math.abs(cutoff(q, { pattern: c.p, clip: c.id }, (c.off || 0) + 0.5) - here[0]) < 0.05, 'moved, loop alone');
    assert.deepEqual(M.changes(p, M.moveClips(q, c.id, c.t - far)), []); assert.deepEqual(heard(M.moveClips(q, c.id, c.t - far)), heard(p)); M.checked(JSON.parse(JSON.stringify(M.pack(q))));
  }
});
test('short notes on a slow sound, reversed cymbals at another tempo, a start inside a glide', () => {
  const p = load('12'), q = p.patterns.find(k => k.track === 'pad'), pad = p.tracks.find(t => t.id === 'pad'), spb = 60 / p.bpm, till = l => noteLayers(p, pad, { ...q.notes[0], l }).end / spb;
  for (const l of [0.17, 0.25, 0.4, 0.8, 1.5, 3]) near(till(l), l, 0.02); near(noteLayers(p, pad, q.notes[0]).layers[0].a.attack / spb, 0.5);
  const s = load('01'), ends = r => { const c = compile(r); return c.notes.filter(n => n.layers.some(la => la.a.rate < 0)).map(n => n.end); }, own = ends(s); assert.ok(own.length >= 5);
  for (const bpm of [140, 84]) ends(M.setSong(s, { bpm })).forEach((e, i) => near(e, own[i], 0.01));
  const fx = s.tracks.find(t => t.voices.some(v => v.layers[0].a.rate < 0)), swell = fx.voices.find(v => v.layers[0].a.rate < 0).layers[0], both = { ...fx, voices: [{ len: 12, layers: [{ y: 'saw', m: 's', amp: 1, a: { sustain: 11, release: 1 } }, { ...swell, dt: 0.5 }] }] }; near(noteLayers(s, both, { i: 'x', t: 0, n: 60, l: 12 }).layers[1].dt, 0.5 * 60 / s.bpm);   // under a longer sound it stays where it was
  const glides = la => la.a.note_slide > 0.5 && la.ctl.find(c => c.a.note !== undefined), g = compile(s).notes.find(n => n.layers.some(glides)), at = 60 / s.bpm, from = g.t + 1, late = compile(s, { from, chase: true }).notes.find(n => n.note === g.note && Math.abs(n.t - from) < 1e-6);
  g.layers.forEach((la, i) => { const c = glides(la), done = (at - c.dt) / la.a.note_slide, now = late.layers[i], go = now.ctl[0]; assert.ok(done > 0.1 && done < 0.9); near(now.a.note, la.a.note + (c.a.note - la.a.note) * done); assert.equal(go.dt, 0); near(go.a.note, c.a.note); near(go.a.note_slide, la.a.note_slide * (1 - done)); });
});
test('a loop played alone has the notes, times and effects it has in the song', () => {
  for (const w of Object.keys(songs)) { const p = load(w), X = M.index(p); for (const c of p.clips.filter((_, i) => i % 7 === 0)) { const q = X.pats.get(c.p); if (c.len !== q.len || c.off) continue; const strip = (l, t0) => l.filter(n => n.clip === c.id || n.clip === 'solo').map(n => [(n.t - t0).toFixed(3), n.n, String(n.unit).split('@')[0]].join(' ')).sort(), solo = compile(p, { pattern: c.p, clip: c.id }); assert.deepEqual(strip(solo.notes, 0), strip(compile(p).notes, c.t)); assert.ok(solo.from === 0 && Math.abs(solo.to - q.len) < 1e-9 && solo.insts.every(i => i.t0 >= -1e-6)); } }
});
test('pitch limits never pull a note in', () => {
  const at = (z, id) => M.index(z).pats.get(id).notes[0].n, make = (track, note, n) => { const p = load('01'), [q, id] = M.addPattern(p, track, 4), [r, i] = M.addNote(q, id, note); return [M.setNotes(r, id, M.index(r).pats.get(id).notes.map(m => ({ ...m, n }))), id, i]; };
  { const [p, id, i] = make('guitar', { t: 1, n: 60 }, 120.45); assert.equal(at(M.pitchNotes(p, id, [i], v => v + 1), id), 120.45); assert.equal(at(M.pitchNotes(p, id, [i], v => v - 1), id), 119.45); assert.equal(at(M.moveNotes(p, id, [i], 0, 3), id), 120.45); }
  // the parts of one drum hit can lie far apart : they have to rise and fall together
  { const [p, id, i] = make('drums', { t: 1, row: 0 }, 140.45); assert.equal(at(M.pitchNotes(p, id, [i], v => v + 1), id), 141.45); assert.equal(at(M.moveNotes(p, id, [i], 0, -12), id), 128.45); }
  const p = load('01'), c = p.clips.find(k => M.trackOf(p, k.id).id === 'drums'), q = M.pitchNotes(p, c.p, M.patternOf(p, c.id).notes.map(n => n.i), v => v + 12), was = M.patternOf(p, c.id).notes, now = M.patternOf(q, c.id).notes;
  assert.ok(now.every(n => Math.abs(n.n - was.find(m => m.i === n.i).n - 12) < 1e-6), 'every hit rises by the same step');
});
test('pasted notes keep their sound and effects, also in a loop with other effects', () => {
  for (const w of Object.keys(songs)) { const p = load(w), X = M.index(p); let tried = 0;
    for (const t of p.tracks) { const loops = p.patterns.filter(q => q.track === t.id && X.uses.get(q.id).length && q.notes.length); if (t.fx.length < 2) continue;
      for (const [i, a] of loops.entries()) { const b = loops[(i + 3) % loops.length], some = a.notes.filter(n => n.t < b.len - 1).slice(0, 6); if (a === b || !some.length) continue; tried++;
        const [r, made] = M.pasteNotes(p, b.id, some, some[0].t, M.slotsOf(p, a.id)), Y = M.index(r), unit = (x, q, n) => (x.uses.get(q.id)[0].bus || [-1])[n.b || 0] ?? -1, now = Y.pats.get(b.id); assert.equal(made.length, some.length);
        some.forEach((n, k) => { const m = now.notes.find(z => z.i === made[k]); assert.equal(unit(Y, now, m), unit(X, a, n), `${t.id} ${a.id} into ${b.id}`); assert.equal(m.x || 0, n.x || 0); assert.equal(m.n, n.n); });
        for (const n of b.notes) { const m = now.notes.find(z => z.i === n.i); for (const c of Y.uses.get(b.id)) assert.equal((c.bus || [-1])[m.b || 0] ?? -1, (X.clips.get(c.id).bus || [-1])[n.b || 0] ?? -1, 'the notes that were there keep theirs'); } } }
    assert.ok(tried > 3, w); }
  const p = load('01'), from = p.patterns.find(q => q.track === 'vocal'), to = p.patterns.find(q => q.track === 'guitar' && M.index(p).uses.get(q.id).length), [r, made] = M.pasteNotes(p, to.id, from.notes.slice(0, 2), 0), n = M.index(r).pats.get(to.id).notes.find(z => z.i === made[0]); assert.equal(n.n, from.notes[0].n); assert.ok(to.notes.some(z => (z.x || 0) === (n.x || 0)), 'it sounds like the other instrument');
});
test('a loop made longer and shorter again leaves everything as it was', () => {
  for (const w of Object.keys(songs)) { const p = load(w); for (const q of p.patterns) for (const l of [q.len * 2, q.len * 3, q.len + p.bar]) assert.deepEqual(M.setPatternLength(M.setPatternLength(p, q.id, l, p), q.id, q.len, p).clips, p.clips, `${q.id} ${q.len} to ${l}`); }
  const p = load('01'), q = p.patterns.find(x => M.index(p).uses.get(x.id).some(c => c.len === x.len)), c = M.index(p).uses.get(q.id).find(k => k.len === q.len), two = M.resizeClip(M.setPatternLength(p, q.id, q.len * 2, p), c.id, 'r', c.t + q.len * 4); assert.equal(M.index(M.setPatternLength(two, q.id, q.len, p)).clips.get(c.id).len, q.len * 4, 'a block the person made longer keeps its length');
});
test('blocks on top of others are found, and what they cover can be taken away', () => {
  for (const w of Object.keys(songs)) { const p = load(w); for (const c of p.clips) assert.equal(M.beneath(p, c.id).length, 0); const X = M.index(p), t = p.tracks.find(k => k.kind === 'drums'), l = X.lanes.get(t.id), c = l[Math.floor(l.length / 2)], half = Math.min(c.len / 2, 2), [q, made] = M.duplicateClips(p, c.id, half), under = M.beneath(q, made); assert.ok(under.some(k => k.id === c.id));
    const r = M.clearBeneath(q, made), n = M.index(r).clips.get(made[0]); assert.equal(M.beneath(r, made).length, 0); assert.equal(M.index(r).clips.get(c.id).len, half); assert.ok(r.clips.filter(k => M.trackOf(r, k.id).id === t.id).every(k => k.id === n.id || k.t + k.len <= n.t + 1e-4 || k.t >= n.t + n.len - 1e-4)); const other = z => compile(z).notes.filter(m => m.track !== t.id || m.t < n.t - 1e-4 || m.t >= n.t + n.len - 1e-4).length; assert.equal(other(r), other(p)); }
});

test('an instrument and back: the block sounds as before, changes to its notes included', () => {
  for (const w of ['01', '12']) {
    const p = load(w), notes = p.tracks.filter(t => t.kind === 'notes'), one = (q, id) => compile(q).notes.filter(n => n.clip === id).map(n => [n.t, n.track, n.unit, n.n, n.layers]);
    for (const t of notes) for (const c of M.index(p).lanes.get(t.id).filter((_, i) => i % 7 === 0)) {
      const to = notes.find(k => k.id !== t.id && k.id !== 'x').id, away = M.retrackClips(p, [c.id], to); assert.equal(M.trackOf(away, c.id).id, to); assert.doesNotThrow(() => M.checked(M.pack(away)));
      const back = M.retrackClips(away, [c.id], t.id); assert.ok(M.same(p, back), `${w} ${c.id}: there and back is where it was`); assert.deepEqual(M.changes(p, back), []); assert.deepEqual(one(back, c.id), one(p, c.id));
      const q = M.patternOf(away, c.id), up = M.pitchNotes(away, q.id, [q.notes[0].i], v => v + 1), home = M.retrackClips(up, [c.id], t.id), a = M.patternOf(home, c.id).notes, b = M.patternOf(p, c.id).notes;
      assert.deepEqual(a.map(n => [n.i, n.t, n.x || 0, n.b || 0]).sort(), b.map(n => [n.i, n.t, n.x || 0, n.b || 0]).sort(), 'sounds and effects of every note'); assert.equal(a.filter(n => n.n !== b.find(m => m.i === n.i).n).length, 1); assert.deepEqual(M.index(home).clips.get(c.id).bus, c.bus);
    }
  }
});

test('blocks that changed in the same way share one sentence', () => {
  const p = load('01'), bass = M.index(p).lanes.get('bass').filter(c => c.p === M.index(p).lanes.get('bass').find(k => k.t === 140).p), ids = bass.map(c => c.id);
  const say = q => M.changes(p, q), half = M.setPatternLength(p, bass[0].p, 8); assert.equal(say(half).length, 2, say(half).join('\n')); assert.match(say(half)[1], /at bars .* and \d+.*: 8 beats long instead of 16/);
  assert.match(say(M.moveClips(p, ids, 8))[0], /at bars .*: moved 2 bars later/); assert.match(say(M.moveClips(p, [ids[0]], -4))[0], /moved to bar \d+$/); assert.equal(say(M.removeClips(p, ids)).length, 1); assert.equal(say(M.transposeClips(p, ids, 12)).length, 1);
  assert.match(say(M.pitchNotes(p, bass[0].p, M.index(p).pats.get(bass[0].p).notes.map(n => n.i), v => v + 2))[0], /all 32 notes 2 semitones up/); assert.match(say(M.resizeClip(p, 'guitar@140', 'l', 144))[0], /starts 1 bar later, its end stays/);
});

test('a repeated part goes with its section', () => {
  const p = load('01'), part = i => { const s = p.sections[i]; return [s.t, s.t + s.len]; }, where = (q, i) => { const s = q.sections.find(k => k.i === i && !k.k); return s && [s.t, s.t + s.len]; };
  for (let i = 0; i < p.sections.length; i++) for (const q of [M.repeatSection(p, 1), M.removeSection(p, 1), ...(i ? [M.moveSection(p, i, -1)] : []), M.moveSection(p, 0, 1)]) assert.deepEqual(M.follow(p, q, part(i)), where(q, i) || null);
  const [a, b] = [part(2)[0], part(4)[1]]; assert.deepEqual(M.follow(p, M.removeSection(p, 3), [a, b]), [a, b - p.sections[3].len]); assert.equal(M.follow(p, M.removeSection(p, 2), [a, a + 1]), null); assert.deepEqual(M.follow(p, p, [3, 9]), [3, 9]);
  const u = M.repeatSection(p, 1); assert.deepEqual(M.follow(u, p, where(u, 4)), part(4), 'and back');
});

for (const w of Object.keys(songs)) test(`week ${w}: any bars can be cut out or put in: what stays sounds as before, nothing twice, nothing lost`, () => {
  const p = load(w), { bar } = p, bars = Math.round(p.length / bar), edges = p.sections.flatMap(s => [s.t, s.t + s.len]), isEdge = t => edges.some(e => Math.abs(e - t) < 1e-3), EARLY = 0.1;
  const notes = q => compile(q).notes.map(n => ({ t: n.t, what: `${n.track} ${n.n} ${n.note.x || 0} ${n.note.w || ''}` })), before = notes(p), mark = n => `${n.what} ${Math.round(n.t * 50 + 0.013)}`;
  const differing = (a, b) => { const count = new Map(); for (const n of a) count.set(mark(n), (count.get(mark(n)) || 0) + 1); for (const n of b) count.set(mark(n), (count.get(mark(n)) || 0) - 1); return [...a, ...b].filter(n => count.get(mark(n))); };
  for (const n of [1, 2, 4, 8]) for (let k = 0; k + n < bars; k++) {
    const at = k * bar, len = n * bar, end = at + len, starts = (x, t) => x.t >= t - EARLY, later = x => ({ ...x, t: x.t + len }), sooner = x => ({ ...x, t: x.t - len });
    const cut = differing(before.filter(x => !starts(x, at) || starts(x, end)).map(x => starts(x, end) ? sooner(x) : x), notes(M.heal(M.removeTime(p, at, len)))), put = differing(before.map(x => starts(x, at) ? later(x) : x), notes(M.heal(M.insertTime(p, at, len))));
    // at the edge of a section an upbeat goes with the phrase it leads into, and a last note with its own
    assert.deepEqual(cut.filter(x => !((isEdge(at) || isEdge(end)) && Math.abs(x.t - at) <= bar)), [], `bars ${k + 1} to ${k + n} cut out`); assert.deepEqual(put.filter(x => !(isEdge(at) && (Math.abs(x.t - at) <= bar || Math.abs(x.t - end) <= bar))), [], `${n} bars put in at ${k + 1}`);
  }
});
test('a recording that runs across bars that are cut out is cut at the bar', () => {
  const [p] = M.addAudio(load('01'), { src: 'own:rec1', dur: 12, channels: 1, name: 'Take', t: 44 }), track = p.tracks.find(t => t.kind === 'audio').id, own = q => q.clips.filter(c => M.trackOf(q, c.id).id === track).map(c => [c.t, c.len, c.off || 0]), [[, len]] = own(p), q = M.heal(M.removeTime(p, 48, 8));
  assert.deepEqual(own(q).map(x => x.map(M.round)), [[44, 4, 0], [48, M.round(len - 12), 12]]);
});

test('what a person names counts as a change, and is told', () => {
  const p = load('01'), other = f => ({ ...p, tracks: p.tracks.map(t => t.id === 'drums' ? { ...t, rows: t.rows.map(f) } : t) }), kit = M.index(p).tracks.get('drums'), red = M.setTrack(p, 'bass', { color: '#d95d5d' });
  for (const [q, said] of [[{ ...p, title: 'Midnight Run' }, /Called "Midnight Run" instead of/], [red, /Bass: another colour/], [other((r, k) => k ? r : 'Handclap'), new RegExp(`Drums: ${kit.rows[0]} is called Handclap`)]]) { assert.ok(!M.same(p, q)); assert.match(M.changes(p, q).join('\n'), said); assert.equal(M.changes(p, q).length, 1); }
});

test('words stay with the tune: played by another instrument and back, and when a line loses its first note', () => {
  const p = load('01'), c = M.index(p).lanes.get('vocal').find(k => M.index(p).pats.get(k.p).notes.filter(n => n.w).length > 7), away = M.retrackClips(p, [c.id], 'harmony'), id = M.index(away).clips.get(c.id).p, words = q => M.index(q).pats.get(M.index(q).clips.get(c.id).p).notes.map(n => n.w || '');
  const written = M.setNotes(away, id, M.index(away).pats.get(id).notes.map(n => n.w ? { ...n, w: 'la' } : n)); assert.match(M.changes(away, written)[0], /syllables? changed/); assert.deepEqual(words(M.retrackClips(written, [c.id], 'vocal')), words(written)); assert.deepEqual(M.retrackClips(M.retrackClips(p, [c.id], 'harmony'), [c.id], 'vocal').clips.find(k => k.id === c.id).p, c.p);
  const line = M.setNotes(p, c.p, [...M.index(p).pats.get(c.p).notes].sort((a, b) => a.t - b.t).map((n, k) => k === 0 || k === 3 ? { ...n, br: 1 } : n)), order = [...M.index(line).pats.get(c.p).notes].sort((a, b) => a.t - b.t), begins = q => [...M.index(q).pats.get(c.p).notes].sort((a, b) => a.t - b.t).map(n => n.br ? n.i : null).filter(i => i !== null), heads = order.filter(n => n.br);
  const after = order[order.indexOf(heads[1]) + 1]; assert.deepEqual(begins(M.removeNotes(line, c.p, [heads[1].i])), [heads[0].i, after.i]); const whole = order.slice(order.indexOf(heads[0]), order.indexOf(heads[1])).map(n => n.i); assert.deepEqual(begins(M.removeNotes(line, c.p, whole)), [heads[1].i]);
});
