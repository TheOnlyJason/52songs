import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as M from '../../src/model.js';
import { apply } from '../../src/ops.js';
import * as sounds from '../../src/sounds/index.js';
import { assembled, graft, heard, hunks, mixed, spotFor } from '../../src/takes/diff.js';
import { adopt, differing, rows } from '../../src/takes/sections.js';
import * as Times from '../../src/times.js';
import { apart as apartNotes, before as beforeNotes } from '../../src/takes/notes.js';
import * as Lines from '../../src/mixer/lines.js';
import { makeGroup } from '../../src/mixer/groups.js';
import { threeReshapes } from '../../src/arrange/three.js';
import { compile } from '../../src/compile.js';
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

let seed = 1; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648, any = l => l[Math.floor(rnd() * l.length)], int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
function chance(p) {
  const t = any(p.tracks).name, tune = any(p.tracks.filter(k => k.kind === 'notes')).name, sec = () => any(p.sections).name, a = int(1, Math.round(p.length / p.bar) - 2), bars = rnd() < 0.3 ? sec() : rnd() < 0.15 ? 'all' : `${a}-${a + int(0, 9)}`, lib = () => any(sounds.library()).id;
  return any([{ op: 'level', tracks: t, bars, db: int(-9, 4) || 2 }, { op: 'transpose', tracks: tune, bars, by: int(1, 5), in_key: rnd() < 0.5 }, { op: 'clear', tracks: t, bars }, { op: 'copy', tracks: t, bars: '9-12', to: int(1, 40) }, { op: 'move', tracks: t, bars, by: any([1, 2, -1, 4]) }, { op: 'mute', tracks: t, bars }, { op: 'groove', tracks: t, bars, swing: 30, loosen: 8 }, { op: 'fade', tracks: t, bars, db: -10 }, { op: 'tempo', bpm: int(70, 170) }, { op: 'key', by: int(1, 4) }, { op: 'write', track: tune, notes: `${int(1, 60)}: 1 E4 1 (la), 2 G#4 .5 (la)` },
    { op: 'repeat_section', section: sec() }, { op: 'remove_section', section: sec() }, { op: 'move_section', section: sec(), before: sec() }, { op: 'rename_section', section: sec(), name: `Part ${int(1, 99)}` }, { op: 'insert_bars', at: int(1, 50), count: int(1, 4), ...(rnd() < 0.4 ? { name: `Break ${int(1, 99)}` } : {}) }, { op: 'remove_bars', bars: `${int(1, 30)}-${int(31, 34)}` }, { op: 'pan', tracks: t, to: int(-90, 90) }, { op: 'eq', tracks: t, kind: 'low cut', hz: int(30, 300) }, { op: 'compress', tracks: t, amount: int(0, 90) }, { op: 'duck', tracks: t, by: any(p.tracks).name, db: 5 }, { op: 'remove_track', track: t }, { op: 'add_track', name: `New ${int(1, 99)}`, sound: lib() }, { op: 'set_sound', track: tune, sound: lib() }]);
}
const byHand = p => { const c = any(p.clips), t = any(p.tracks).id; return any([() => M.retrackClips(p, [c.id], any(p.tracks.filter(k => k.kind === 'notes')).id), () => M.addAudio(p, { src: `own:rec${int(1, 3)}`, dur: int(2, 30), channels: int(1, 2), name: 'Take', t: int(0, 30) * p.bar })[0], () => ({ ...p, mix: { vol: 0.8, strip: { comp: [-12, 2, 10, 120, 2] } } }), () => M.moveClips(p, [c.id], any([0.5, -1, p.bar])), () => M.setTrack(p, t, { lines: { vol: [[0, 1], [16, 0.5]] }, rack: [{ i: 1, fx: 'reverb', a: { room: 0.5 } }] })])(); };
function changed(p, most) { let q = p; const ops = []; for (let j = int(1, most); j > 0; j--) { const o = chance(q), r = apply(q, [o]); if (!r.failed.length) { q = r.project; ops.push(o); } if (rnd() < 0.25) { const e = byHand(q); if (e !== q) { q = e; ops.push('by hand'); } } } return [q, ops]; }
function apart(x, y) {
  const all = p => compile(p).notes.map(n => `${Math.round(n.t * 200)}|${n.track}|${String(n.unit).replace(/@.*/, '')}|${n.note.w || ''}|${JSON.stringify(n.layers)}`).sort(), a = all(x), b = all(y); if (a.length !== b.length || a.some((n, i) => n !== b[i])) return `notes: ${a.length} and ${b.length}`; const j = o => JSON.stringify(o ?? 0);
  for (const k of ['bpm', 'key', 'length', 'mix', 'master', 'bar']) if (j(x[k]) !== j(y[k])) return `${k} ${j(x[k])} ${j(y[k])}`; const s = p => j(p.sections.map(k => [k.name, k.t, k.len, k.hook])); if (s(x) !== s(y)) return `sections ${s(x)} ${s(y)}`; if (j(x.tracks.map(t => t.id)) !== j(y.tracks.map(t => t.id))) return 'instruments';
  for (const t of x.tracks) { const o = M.index(y).tracks.get(t.id); for (const k of new Set([...Object.keys(t), ...Object.keys(o)])) if (j(t[k] || 0) !== j(o[k] || 0)) return `${t.id}.${k}`; } return null;
}
const texts = (p, ...ops) => hunks(p, run(p, ...ops)).map(h => h.text);

test('the pieces have the names a person would give them', () => {
  assert.deepEqual(texts(one, { op: 'level', tracks: 'Synth chords', db: -3 }), ['Synth chords: 3 dB quieter']); assert.deepEqual(texts(one, { op: 'level', tracks: 'Bass', bars: 'Pre-Chorus 1', db: 3 }), ['Bass, Pre-Chorus 1: 3 dB louder']);
  assert.deepEqual(texts(one, { op: 'clear', tracks: 'Drums', bars: '37-40' }, { op: 'pan', tracks: 'Guitars', to: -30 }, { op: 'tempo', bpm: 150 }), ['Tempo 168 to 150 BPM', 'Guitars: 30 % left', 'Drums, Chorus 1, bars 37–40: silent now']); assert.deepEqual(texts(one, { op: 'key', by: 2 }, { op: 'transpose', tracks: 'Synth chords', by: 12 }), ['Key E major to F# major, 2 semitones up', 'Synth chords: 1 octave up']);
  assert.deepEqual(texts(one, { op: 'repeat_section', section: 'Chorus 1' }), ['Chorus 1 plays once more']); assert.deepEqual(texts(one, { op: 'remove_section', section: 'Verse 2' }), ['Verse 2 taken out']); assert.match(texts(one, { op: 'move_section', section: 'Bridge', before: 'Verse 1' }).join(), /^Bridge moved, now after Intro/); assert.deepEqual(texts(one, { op: 'remove_track', track: 'Synth chords' }), ['Synth chords taken out']); assert.deepEqual(texts(one, { op: 'add_track', name: 'Strings', sound: 'strings-synth' }), ['New instrument: Strings']);
  assert.match(texts(one, { op: 'write', track: 'Lead vocal', notes: '36: 1 E4 2 (day)' }).join(), /^Lead vocal, .*bars? 3[\d–]+: .*note/); assert.deepEqual(hunks(one, one), []); assert.deepEqual(texts(twelve, { op: 'duck', tracks: 'Sub bass', by: 'Soft drums', db: 5 }), ['Sub bass: makes room for Soft drums']);
});
test('one piece off: there it is as before, everywhere else as after', () => {
  const q = run(one, { op: 'clear', tracks: 'Drums', bars: '37-40' }, { op: 'level', tracks: 'Bass', bars: '37-40', db: -6 }, { op: 'level', tracks: 'Synth chords', db: -3 }, { op: 'repeat_section', section: 'Chorus 1' }), h = hunks(one, q), id = w => h.find(x => x.text.includes(w)).id; assert.equal(h.length, 4);
  const p = mixed(one, q, [id('Drums')]), drums = (o, from, to) => compile(o).notes.filter(n => n.track === 'drums' && n.t >= from - 0.01 && n.t < to - 0.01).map(n => `${n.t.toFixed(3)} ${JSON.stringify(n.layers)}`).sort(); assert.ok(!drums(q, 144, 160).length && drums(one, 144, 160).length); assert.deepEqual(drums(p, 0, 204), drums(one, 0, 204), 'the drums are back'); assert.deepEqual(drums(p, 204, p.length), drums(q, 204, q.length), 'the copy of the chorus stays as it came');
  assert.equal(apart(mixed(one, q, [id('once more')]), run(one, { op: 'clear', tracks: 'Drums', bars: '37-40' }, { op: 'level', tracks: 'Bass', bars: '37-40', db: -6 }, { op: 'level', tracks: 'Synth chords', db: -3 })), null); assert.equal(apart(mixed(one, q, h.filter(x => !x.text.includes('once more')).map(x => x.id)).tracks.length ? one : q, one), null);
});
test('any change, any pieces of it: all off is the song before, none off the song after, anything between is a sound song', () => {
  let n = 0, mixes = 0; const end = Date.now() + 15000; seed = 4711; for (let i = 0; i < 400 && (n <= 30 || Date.now() < end); i++) {
    const a = i % 2 ? twelve : one, [b, ops] = changed(a, 5); if (M.same(a, b)) continue; n++; const h = hunks(a, b), all = h.map(x => x.id), tag = () => JSON.stringify(ops); assert.ok(h.length && new Set(all).size === h.length && h.every(x => x.text && x.kind), tag());
    assert.equal(mixed(a, b, []), b); assert.equal(mixed(a, b, all), a); assert.equal(apart(assembled(a, b, []), b), null, `none off: ${tag()}`); assert.equal(apart(assembled(a, b, all), a), null, `all off: ${tag()}`); for (let j = 0; j < 8; j++) { const p = mixed(a, b, all.filter(() => rnd() < 0.5)); M.checked(p); compile(p); mixes++; }
  } console.log(`${n} changes, ${mixes} mixes`); assert.ok(n > 30);
});
test('a piece in a song that was changed by hand since: the piece goes and comes, the work stays', () => {
  let n = 0, nothing = 0; const end = Date.now() + 9000; seed = 99; for (let i = 0; i < 120 && (n <= 40 || Date.now() < end); i++) {
    const a = i % 2 ? twelve : one, [b, ops] = changed(a, 2), h = hunks(a, b); if (!h.length) continue; const x = any(h), t = b.tracks.find(k => k.id !== x.track && !(x.tracks || []).includes(k.id) && M.index(a).tracks.has(k.id)); if (!t || x.id === `vol:${t.id}`) continue;
    const mine = M.setTrack(b, t.id, { vol: 0.77 }), off = graft(mine, { before: a, after: b }, x, { back: true }), tag = JSON.stringify([x.text, ops]); M.checked(off); assert.equal(M.index(off).tracks.get(t.id).vol, 0.77, tag); n++; if (off === mine) { nothing++; continue; } const on = graft(off, { before: a, after: b }, x, { off: [] }); M.checked(on); assert.equal(M.index(on).tracks.get(t.id).vol, 0.77, tag);
  } assert.ok(n > 40 && nothing < n / 12, `${nothing} of ${n} could not be done`);
});

test('slides, fades, chosen takes, swing and single drum levels are pieces, too', () => {
  const w1 = M.prepare(JSON.parse(fs.readFileSync(new URL('../../songs/w01.json', import.meta.url)))), names = (a, b) => hunks(a, b).map(h => h.text).join(' / '), exact = (a, b) => { for (const h of hunks(a, b)) M.checked(mixed(a, b, [h.id])); assert.ok(M.same(assembled(a, b, hunks(a, b).map(h => h.id)), a)); assert.ok(M.same(assembled(a, b, []), b)); };
  const q = w1.patterns.find(p => p.track === 'bass' && p.notes.length), bent = M.setNotes(w1, q.id, q.notes.map((n, i) => i ? n : { ...n, s: { p: [[0, 0], [n.l / 2, 2]] } })); assert.match(names(w1, bent), /pitch slide/); exact(w1, bent);
  const drums = w1.tracks.find(t => t.kind === 'drums'), row = drums.voices[0].row, soft = M.setTrack(w1, drums.id, { voices: drums.voices.map(v => v.row === row ? { ...v, vol: 0.5 } : v) }); assert.match(names(w1, soft), /: .* 6 dB quieter/); exact(w1, soft);
  const swung = { ...w1, swing: 0.3 }; assert.equal(names(w1, swung), 'Swing 0 to 30 %'); exact(w1, swung);
  const [rec] = M.addAudio(w1, { src: 'own:rec1', dur: 8, channels: 1, name: 'Take', t: 16 }), c = rec.clips.find(k => M.trackOf(rec, k.id).kind === 'audio'), faded = M.fadeClips(rec, [c.id], 'fi', 2); assert.match(names(rec, faded), /other fades/); exact(rec, faded);
  const twice = M.setClips(rec, [c.id], k => ({ ...k, tk: { k: 0, at: [0, 2] } })), other = M.chooseTake(twice, [c.id], 1); assert.match(names(twice, other), /another take/); exact(twice, other);
});
for (const [name, p] of [['week 1', one], ['week 12', twelve]]) test(`${name}: a section taken from another version sounds as it does there, and nothing else changes`, () => {
  const bass = p.tracks.find(t => /bass/i.test(t.name)), louder = { ...p, tracks: p.tracks.map(t => t.id === bass.id ? { ...t, voices: t.voices.map(v => ({ ...v, layers: v.layers.map(l => ({ ...l, amp: l.amp / 2 })) })) } : t) };
  for (const o of [run(p, { op: 'transpose', tracks: bass.name, by: 2, bars: 'all' }), run(p, { op: 'tempo', bpm: 100 }), louder, ...threeReshapes(p).map(x => x.project)]) {
    const all = rows(p, o); assert.deepEqual(all.map(r => r[1]).filter(j => j !== null).sort((a, b) => a - b), [...o.sections.keys()]); assert.deepEqual(all.map(r => r[0]).filter(i => i !== null), [...p.sections.keys()]);
    for (const [k, [i, j]] of all.entries()) {
      if (j === null) continue; const b = all.slice(0, k).findLast(r => r[0] !== null), at = i !== null ? undefined : b ? p.sections[b[0]].t + p.sections[b[0]].len : 0, { project: q, own } = adopt(p, i, o, j, at), z = i ?? (b ? b[0] + 1 : 0);
      assert.deepEqual(differing(q, z, o, j), [], `${o.sections[j].name} as it is there`); p.sections.forEach((s, m) => { if (m !== i) assert.deepEqual(differing(p, m, q, i === null && m >= z ? m + 1 : m), [], `${s.name} as it was`); });
      assert.equal(q.length, p.length - (i === null ? 0 : p.sections[i].len) + o.sections[j].len); assert.equal(q.bpm, p.bpm); if (o !== louder) assert.deepEqual(own, []);
    }
  }
  const i = p.sections.findIndex(s => s.hook), once = adopt(p, i, louder, i); assert.deepEqual(once.own, [bass.name]); assert.equal(once.project.tracks.length, p.tracks.length + 1); const back = adopt(once.project, i, p, i).project; assert.equal(back.tracks.length, p.tracks.length, 'the extra instrument goes when nothing plays it'); assert.equal(heard(back, p).clips.size, 0);
});
for (const [name, p] of [['week 1', one], ['week 12', twelve]]) test(`${name}: time effects are parts of a change, stay with their bars and come with a section`, () => {
  const i = p.sections.findIndex(s => s.hook), s = p.sections[i], drums = p.tracks.find(t => t.kind === 'drums'), block = p.clips.find(c => c.t > s.t && c.len >= p.bar), plain = q => JSON.stringify([(q.times || []).map(({ id, ...e }) => e), q.clips.filter(c => c.e).map(c => [c.t, c.e.map(({ id, ...e }) => e)])]);
  let q = Times.put(p, { k: 'stutter', t: s.t, len: p.bar * 2 })[0]; q = Times.put(q, { k: 'half', t: s.t + p.bar * 2, len: p.bar, track: drums.id })[0]; q = M.checked(Times.putOn(q, block.id, { k: 'stutter', t: 0, len: p.bar / 2 })[0]);
  const l = hunks(p, q); assert.equal(l.length, 3); for (const h of l) { assert.notEqual(plain(mixed(p, q, [h.id])), plain(q)); assert.notEqual(plain(mixed(p, q, [h.id])), plain(p)); } assert.ok(heard(q, p).spans.length); assert.equal(heard(q, p).clips.get(block.id), 'changed');
  const r = run(q, { op: 'repeat_section', section: s.name }, { op: 'remove_section', section: p.sections[1].name }), both = hunks(q, r); assert.equal(both.length, 2, both.map(h => h.text).join()); assert.equal(plain(assembled(q, r, [])), plain(r)); assert.equal(plain(assembled(q, r, both.map(h => h.id))), plain(q));
  assert.deepEqual(differing(adopt(p, i, q, i).project, i, q, i), []); assert.equal(plain(adopt(q, i, p, i).project), plain(p));
});
test('a section that begins with an upbeat, put at the very beginning: the upbeat is cut off, not played late', () => {
  const i = twelve.sections.findIndex(s => s.name === 'Pre-Chorus 1'), s = twelve.sections[i], q = adopt(twelve, 0, twelve, i).project, on = (p, from, to) => compile(p).notes.filter(n => n.t >= from - 1e-3 && n.t < to - 0.1).map(n => `${(n.t - from).toFixed(2)} ${n.track} ${n.n}`).sort(); assert.ok(twelve.clips.some(c => M.blocksOf(twelve, i).includes(c) && c.t < s.t - 0.5));
  const own = new Set(M.blocksOf(twelve, i).map(c => c.id)), want = compile(twelve).notes.filter(n => own.has(n.clip) && n.t >= s.t - 1e-3 && n.t < s.t + s.len - 0.1).map(n => `${(n.t - s.t).toFixed(2)} ${n.track} ${n.n}`).sort(), got = on(q, 0, s.len); for (const n of want) assert.ok(got.includes(n), n); assert.equal(got.filter(n => /^0\.00/.test(n)).length, want.filter(n => /^0\.00/.test(n)).length);
});
test('a recording from a direction with another tempo goes on at the same place of the recording', () => {
  const bars = one.bar, [p] = M.addAudio(one, { src: 'own:rec9', dur: 60, channels: 1, name: 'Take', t: 100 }), o = M.setSong(p, { bpm: p.bpm / 2 }), i = p.sections.findIndex(s => s.hook), s = p.sections[i], secs = (q, t) => { const c = q.clips.find(k => M.trackOf(q, k.id).kind === 'audio' && k.t <= t + 1e-3 && k.t + k.len > t + 1e-3); return c && ((c.off || 0) + t - c.t) * 60 / q.bpm; };
  const q = adopt(p, i, o, i).project, at = secs(o, o.sections[i].t); assert.ok(bars && at > 0); assert.ok(Math.abs(secs(q, s.t) - at) < 0.01, `${secs(q, s.t)} is not ${at}`);
});
test('a volume curve goes with its bars, is a part of its own only when it was drawn differently, and comes with a section', () => {
  const s = one.sections.find(x => x.hook), i = one.sections.indexOf(s), end = s.t + s.len - 4, p = Lines.setLine(one, 'bass', Lines.ramp([], s.t + 4, end, 1, 0.3)), low = q => { const c = q.sections.find(x => x.hook); return [Lines.lineAt(Lines.lineOf(q, 'bass'), c.t + c.len - 4, -1), Lines.lineAt(Lines.lineOf(q, 'bass'), c.t)].map(v => +v.toFixed(2)); };
  const q = run(p, { op: 'repeat_section', section: 'Verse 1' }), l = hunks(p, q); assert.equal(l.length, 1, l.map(h => h.text).join()); assert.deepEqual(heard(q, p).tracks, []); assert.ok(M.same(mixed(p, q, [l[0].id]), p)); assert.deepEqual(low(q), [0.3, 1]);
  const both = Lines.setLine(run(one, { op: 'repeat_section', section: 'Verse 1' }), 'bass', Lines.lineOf(q, 'bass')), two = hunks(one, both), again = two.find(h => /once more/.test(h.text)), drawn = two.find(h => /volume curve/.test(h.text)); assert.ok(again && drawn); assert.deepEqual(low(mixed(one, both, [again.id])), [0.3, 1], 'without the repeat the curve is still in its chorus'); assert.deepEqual(low(mixed(one, both, [drawn.id])), [1, 1]);
  assert.deepEqual(differing(one, i, p, i), ['Bass']); const a = adopt(one, i, p, i); assert.deepEqual([low(a.project), a.own, differing(a.project, i, p, i)], [[0.3, 1], [], []]); assert.equal(Lines.lineAt(Lines.lineOf(a.project, 'bass'), s.t + s.len + 1), 1); assert.ok(M.same(adopt(p, i, one, i).project, adopt(one, i, one, i).project));
});
test('an arrangement taken back after a loop was edited: what comes back plays the loop as it is now', () => {
  const i = one.sections.findIndex(s => s.name === 'Chorus 2'), id = M.blocksOf(one, i).find(c => M.trackOf(one, c.id).id === 'bass' && one.clips.filter(k => k.p === c.p).some(k => k.t < one.sections[i].t)).p, less = run(one, { op: 'remove_section', section: 'Chorus 2' }); assert.ok(less.patterns.some(p => p.id === id));
  const up = p => ({ ...p, patterns: p.patterns.map(q => q.id === id ? { ...q, notes: q.notes.map(n => ({ ...n, n: n.n + 2 })) } : q) }), h = hunks(one, less); let q = up(less); for (const x of h) q = graft(q, { before: one, after: less }, x, { back: true }); assert.ok(M.same(q, up(one)));
});
test('tempo is a part of its own: without it recordings and loops are as they were', () => {
  const [sung] = M.addAudio(one, { src: 'own:rec9', dur: 62, channels: 1, name: 'My voice', t: bar(11) }), q = run(sung, { op: 'tempo', bpm: 120 }, { op: 'level', tracks: 'Drums', db: -3 }), l = hunks(sung, q); assert.deepEqual(l.map(h => h.text), ['Tempo 168 to 120 BPM', 'Drums: 3 dB quieter']);
  const take = p => p.clips.filter(c => M.trackOf(p, c.id).kind === 'audio').map(c => [c.t, c.len, c.off || 0].map(x => +x.toFixed(2))), a = mixed(sung, q, ['tempo']); assert.equal(a.bpm, 168); assert.deepEqual(take(a), take(sung)); assert.ok(M.same(a, run(sung, { op: 'level', tracks: 'Drums', db: -3 })));
  const later = M.addAudio(run(one, { op: 'tempo', bpm: 120 }), { src: 'own:rec9', dur: 21, channels: 1, name: 'My voice', t: bar(11) })[0], back = graft(later, { before: one, after: run(one, { op: 'tempo', bpm: 120 }) }, hunks(one, run(one, { op: 'tempo', bpm: 120 }))[0], { back: true }); assert.equal(back.bpm, 168); assert.ok(Math.abs(take(back)[0][1] * 60 / 168 - 21) < 0.05, 'a recording made afterwards is whole');
});
test('bars switched off, or an older change of bars taken back: curves and time effects drawn since stay over their bars', () => {
  for (const one of [M.prepare(file('../../songs/w01.json')), twelve]) {
    const id = one.tracks.find(t => /bass/i.test(t.id + t.name)).id, last = p => p.sections.filter(x => x.hook).at(-1), dress = p => { const s = last(p); return { ...Lines.setLine(p, id, Lines.ramp(Lines.lineOf(p, id), s.t + 4, s.t + s.len - 4, 1, 0.3)), times: Times.grown([...(p.times || []), { id: 'e1', t: s.t + 4, len: 4, k: 'stutter', d: 0.5, a: 1 }]) }; };
    const spot = p => { const s = last(p), l = Lines.lineOf(p, id); return [...p.times.map(e => e.t - s.t), Lines.lineAt(l, s.t + 4), Lines.lineAt(l, s.t + s.len - 4, -1)].map(x => +x.toFixed(2)); };
    for (const op of [{ op: 'repeat_section', section: one.sections[1].name }, { op: 'remove_section', section: one.sections[1].name }, { op: 'move_section', section: one.sections.at(-1).name, before: one.sections[0].name }, { op: 'insert_bars', at: 3, count: 4 }]) {
      const after = run(one, op), now = dress(after); assert.deepEqual(spot(now), [4, 1, 0.3]); assert.deepEqual(spot(hunks(one, after).reduce((q, h) => graft(q, { before: one, after }, h, { back: true }), now)), [4, 1, 0.3], op.op); assert.deepEqual(spot(mixed(one, now, hunks(one, now).filter(h => /^(new|gone|moved)/.test(h.id)).map(h => h.id))), [4, 1, 0.3], op.op);
    }
  }
});
test('what a part says is true: silent only when nothing plays any more, row by row for drums; curves with their bars', () => {
  const t = one.tracks.find(k => k.kind === 'drums'), row = n => t.voices[n.x || 0].row, hat = t.rows.indexOf('Closed hat'), less = keep => { let k = 0; return { ...one, patterns: one.patterns.map(p => p.track === t.id ? { ...p, notes: p.notes.filter(n => keep(row(n), k++)) } : p) }; }, says = q => hunks(one, q).map(h => h.text);
  const half = says(less((r, k) => r !== hat || k % 2)), gone = says(less(r => r !== hat)); assert.ok(half.length && half.every(x => /Closed hat plays (a little |much )?less; .*as before$/.test(x)), half[0]); assert.ok(gone.every(x => /Closed hat rests; /.test(x) && !/silent|Kick rests|\d+ (of|hits|new)/.test(x)), gone[0]); assert.ok(says(less(() => false)).every(x => /silent now$/.test(x)));
  const id = one.tracks.find(k => k.kind === 'notes').id, q = Lines.setLine(one, id, Lines.ramp([], bar(33), bar(41), 0.4, 1), 'tone'), [h] = hunks(one, q); assert.match(h.text, /, bars 33–40: filter moves$/); assert.deepEqual([h.from, h.to], [bar(33), bar(41)]); assert.ok(heard(q, one).spans.every(([a, b]) => a >= bar(32) && b <= bar(42)));
});
test('drums: a switch for each drum; what is off is as before, what is on as after, note for note', () => {
  seed = 31 * 7919; let split = 0; for (const p of [one, twelve]) { const t = p.tracks.find(k => k.kind === 'drums'), row = n => t.voices[n.x || 0].row, own = p.patterns.filter(q => q.track === t.id && q.notes.length > 5), all = q => compile(q).notes.map(n => [Math.round(n.t * 200), n.track, n.track === t.id ? row(n.note) : n.n, JSON.stringify(n.layers)].join()), of = (q, r) => all(q).filter(x => x.split(',')[1] === t.id && x.split(',')[2] === String(r)).sort();
    for (let k = 0; k < 14; k++) {
      const loop = any(own).id, rows = [...new Set(own.find(q => q.id === loop).notes.map(row))], hit = rows.filter(() => rnd() < 0.7), kind = new Map(hit.map(r => [r, int(0, 2)])); let j = 0; const q = { ...p, patterns: p.patterns.map(x => x.id !== loop ? x : { ...x, notes: x.notes.flatMap(n => { const w = kind.get(row(n)); return w === undefined ? [n] : w === 0 ? [] : w === 1 ? (j++ % 2 ? [n] : []) : [{ ...n, v: (n.v ?? 1) * 0.6 }]; }) }) };
      const l = hunks(p, q); if (l.length < 2 || l.some(h => h.row === undefined) || new Set(l.map(h => h.row)).size < l.length) continue; split++; const off = l.filter(() => rnd() < 0.5), m = M.checked(mixed(p, q, off.map(h => h.id))); for (const r of rows) assert.deepEqual(of(m, r), of(off.some(h => h.row === r) ? p : q, r), `${loop} ${t.rows[r]} ${l.map(h => h.text).join(' / ')}`); assert.equal(all(m).filter(x => x.split(',')[1] !== t.id).length, all(p).filter(x => x.split(',')[1] !== t.id).length);
      const [h] = l, r = graft(q, { before: p, after: q }, h, { back: true }); for (const x of rows) assert.deepEqual(of(r, x), of(x === h.row ? p : q, x), 'one drum taken back later'); assert.ok(M.same(graft(r, { before: p, after: q }, h), q) || rows.every(x => JSON.stringify(of(graft(r, { before: p, after: q }, h), x)) === JSON.stringify(of(q, x))));
    } } assert.ok(split > 8, `${split}`);
});
test('single notes: gone ones come back, changed ones change back, new ones go, and nothing else moves', () => {
  seed = 22 * 7919; let tried = 0; for (const p of [one, twelve]) for (let k = 0; k < 40; k++) {
    const c = any(p.clips), t = M.trackOf(p, c.id), q = M.index(p).pats.get(c.p); if (t.kind === 'audio' || q.notes.length < 5 || c.mute) continue; const other = p.tracks.some(x => x.solo || x.mute); if (other) continue;
    const next = p.patterns.map(x => x !== q ? x : { ...x, notes: x.notes.flatMap(n => { const r = rnd(); return r < 0.2 ? [] : r < 0.35 ? [{ ...n, v: (n.v ?? 1) * 0.5 }] : r < 0.45 && t.kind !== 'drums' ? [{ ...n, n: n.n + 2 }] : [n]; }) }), now = { ...p, patterns: next.map(x => x.id !== q.id || rnd() < 0.5 ? x : { ...x, notes: [...x.notes, { ...q.notes[0], i: 900, t: M.round(q.len / 2 + 0.13) }].sort((a, b) => a.t - b.t) }) };
    const o = r => ({ q: M.index(r).pats.get(q.id), t, c, drums: t.kind === 'drums', shift: (c.tr || 0) + (t.tr || 0), base: c.t - (c.off || 0) }), takes = r => ({ marks: heard(r, p), other: p, open: { shown: 0 } }), d = apartNotes(takes(now), o(now)); if (!d.lone.length && !d.pairs.length && !d.fresh.length) continue; tried++;
    const sound = r => compile(r).notes.filter(n => n.clip === c.id).map(n => `${Math.round(n.t * 200)} ${n.n} ${JSON.stringify(n.layers)}`).sort(); assert.deepEqual(sound(beforeNotes(now, o(now), d)), sound(p), `${t.name} ${q.id}`);
    if (d.lone.length > 1) { const r = beforeNotes(now, o(now), { lone: [d.lone[0]] }); assert.equal(o(r).q.notes.length, o(now).q.notes.length + 1); assert.equal(apartNotes(takes(r), o(r)).lone.length, d.lone.length - 1); }
  } assert.ok(tried > 20, `${tried}`); assert.equal(apartNotes({ marks: null }, null), null);
});
test('a section comes from the other direction with whatever sound an instrument has there', () => {
  for (const p of [one, twelve]) { const t = p.tracks.filter(k => k.kind === 'notes')[1], i = p.sections.findIndex((_, j) => M.blocksOf(p, j).some(c => M.trackOf(p, c.id) === t)); let n = 0; for (const s of sounds.library()) { const r = apply(p, [{ op: 'sound', track: t.name, sound: s.id }]); if (r.failed.length || n++ % 9) continue; const a = adopt(p, i, r.project, i); assert.deepEqual(differing(a.project, i, r.project, i), [], s.id); } assert.ok(n > 200); }
});
test('the curve of a group goes with its bars, too', () => {
  const made = makeGroup(one, one.tracks.slice(-3, -1).map(t => t.id), 'Rhythm'), plain = Array.isArray(made) ? made[0] : made, id = plain.groups[0].id, end = p => p.sections.at(-1), p = Lines.setLine(plain, id, Lines.lineOut([], end(one).t, end(one).t + end(one).len)), at = q => Lines.lineOf(q, id).map(x => x[0] - end(q).t);
  const q = run(p, { op: 'repeat_section', section: 'Verse 1' }), l = hunks(p, q); assert.equal(l.length, 1, l.map(h => h.text).join()); assert.ok(M.same(mixed(p, q, [l[0].id]), p)); const more = run(q, { op: 'level', tracks: 'Bass', db: -3 }), off = mixed(p, more, [hunks(p, more).find(h => /once more/.test(h.text)).id]); assert.deepEqual(at(off), at(p));
  const i = one.sections.length - 1; assert.deepEqual(at(adopt(plain, i, p, i).project), at(p)); assert.equal(Lines.lineOf(adopt(p, i, plain, i).project, id).length, 0); assert.ok(hunks(plain, p).some(h => h.id === 'groups'));
});
test('a recording that only fades in another way, and a part that only gets another sound, are seen', () => {
  const [p, id] = M.addAudio(one, { src: 'fadevoice', dur: 6, name: 'Voice', t: 8 }), a = M.checked(p), mine = c => a.patterns.find(q => q.id === c.p).track === id, own = a.clips.find(mine).id, b = M.checked({ ...a, clips: a.clips.map(c => mine(c) ? { ...c, fi: 1 } : c) }); assert.deepEqual([...heard(b, a).clips.keys()], [own]); assert.equal(heard(b, b).clips.size, 0);
  const t = a.tracks.find(k => k.kind === 'notes'), q = M.checked({ ...a, tracks: a.tracks.map(k => k === t ? { ...k, voices: k.voices.map(v => ({ ...v, layers: v.layers.map((l, i, all) => i === all.length - 1 ? { ...l, a: { ...l.a, attack: 0.3 } } : l) })) } : k) }); assert.ok(heard(q, a).notes.size > 10);
});
test('what the whole band does alike is told once', async () => {
  const { gathered } = await import('../../src/takes/together.js'), said = (p, ...ops) => gathered(p, run(p, ...ops)).map(g => g.text), all = { tracks: 'all' }; for (const p of [one, twelve]) { assert.deepEqual(said(p, { op: 'level', ...all, db: -2 }), ['The whole band: 2 dB quieter']); assert.deepEqual(said(p, { op: 'level', ...all, bars: 'Chorus 2', db: -3 }), ['The whole band, Chorus 2: 3 dB quieter']); assert.deepEqual(said(p, { op: 'fade', ...all, bars: 'Outro', to_db: -30 }), ['The whole band, Outro: fades out']); assert.deepEqual(said(p, { op: 'clear', ...all, bars: 'Outro' }), ['The whole band, Outro: silent now']); assert.equal(said(p, { op: 'key', by: 2 }).length, 1); }
  assert.deepEqual(said(one, { op: 'transpose', ...all, bars: 'Chorus 3', by: 2 }), ['The whole band, Chorus 3: 2 semitones up']); assert.deepEqual(said(one, { op: 'level', tracks: 'Bass', db: -2 }), ['Bass: 2 dB quieter']); assert.deepEqual(said(one, { op: 'level', tracks: 'Bass', db: -2 }, { op: 'level', tracks: 'Drums', db: -2 }).length, 2);
  const q = run(one, { op: 'level', ...all, db: -2 }), [g] = gathered(one, q); assert.deepEqual(new Set(g.of), new Set(hunks(one, q))); assert.equal(apart(mixed(one, q, g.of.map(h => h.id)), one), null);
});
