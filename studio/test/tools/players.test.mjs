// node --test studio/test/tools/players.test.mjs   the feel of a band: what it does to the notes, and what it leaves alone
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
globalThis.document = { hidden: false, addEventListener() {} }; globalThis.window = globalThis;
const M = await import('../../src/model.js'), { compile } = await import('../../src/compile.js'), F = await import('../../src/players/feel.js'), { STYLES: BANDS, DRUMMERS } = await import('../../src/players/drummers.js'), { likeTaps } = await import('../../src/players/like.js'), { STYLES, build } = await import('../../src/rack/styles.js'), { long, measure, sd, mean } = await import('./players-measure.mjs'), { midiFile } = await import('../../src/export/midi.js'), { hunks, mixed } = await import('../../src/takes/diff.js');
const load = w => M.prepare(JSON.parse(fs.readFileSync(new URL(`../../songs/w${w}.json`, import.meta.url)))), J = JSON.stringify, real = STYLES.filter(s => s.parts.length), PLAYED = ['pop', 'lofi', 'rnb', 'boombap', 'afro', 'poppunk', 'ballad', 'disco', 'folk'], MACHINES = ['house', 'trap', 'drill', 'dnb', 'synthwave'];

test('finished songs and Machine: every sound as it was', () => {
  for (const w of ['01', '12']) { const p = load(w); assert.equal(p.feel, undefined); assert.equal(F.player(p), null); assert.equal(J(compile(F.setFeel({ ...p, feel: { by: 2, style: 'pop' } }, 0)).notes), J(compile(p).notes)); }
  for (const s of real.slice(0, 4)) { const p = build({ style: s.id }), q = F.setFeel(p, 0); assert.equal(q.feel, undefined); assert.equal(J(compile(q)), J(compile(F.without(p)))); for (const n of compile(q).notes) assert.equal(n.t, n.on); }
});
test('the 16 styles: hardly two hits alike, spread as real players have it, nobody louder than before', () => {
  for (const s of real) {
    const p = long(build({ style: s.id })), m = measure(p); assert.equal(p.feel.by, BANDS[s.id][1]);
    for (const [k, e] of m) { if (!e.hand) { assert.equal(e.far, 0, `${s.id} ${k} is left alone`); continue; } const at = `${s.id} ${k}`;
      assert.ok(e.copies <= 0.05, `${at}: ${e.copies} copies`); assert.ok(Math.abs(e.louder) < (e.n > 30 ? 0.6 : 1.3) || /guitar/i.test(k), `${at}: ${e.louder} dB louder`); assert.ok(e.far < 45, `${at}: ${e.far} ms`);
      if (MACHINES.includes(s.id)) assert.ok(e.hand === 'kick' ? e.far === 0 : e.spread <= 3, `${at}: spread ${e.spread}`); if (PLAYED.includes(s.id) && k.startsWith('drums') && e.n > 60) assert.ok(e.spread > 2.8 && e.spread <= 10, `${at}: spread ${e.spread}`); }
    if (PLAYED.includes(s.id)) { const all = [...m.values()].filter(e => e.hand && e.n > 60).map(e => e.spread); assert.ok(mean(all) >= 4, `${s.id}: ${mean(all)}`); }
  }
});
test('the same song always plays the same, from any place, and in pieces', () => {
  const p = long(build({ style: 'pop' }), 2), all = compile(p).notes, text = n => J([n.track, +n.on.toFixed(4), n.n, +n.t.toFixed(6), n.layers]); assert.equal(J(all), J(compile(M.unpack(JSON.parse(J(M.pack(p))))).notes));
  const late = compile(p, { from: 16 }).notes.filter(n => n.t > 16.1).map(text), same = new Set(all.map(text)); assert.ok(late.length > 200); assert.ok(late.every(t => same.has(t))); const lone = compile(p, { from: 8, to: 16 }).notes; assert.ok(lone.every(n => n.t >= 8 && n.t < 16)); assert.equal(lone.length, all.filter(n => n.on >= 8 - 1e-6 && n.on < 16 - 1e-6).length);
});
test('the bass holds on to the kick, the band moves together, chords roll', () => {
  const p = long(build({ style: 'pop' })), l = compile(p).notes, ms = n => (n.t - n.on) * 60000 / p.bpm, T = M.index(p).tracks, kick = new Map(), of = (id, row) => l.filter(n => n.track === id && (row === undefined || T.get(id).voices[n.note.x || 0].row === row)); for (const n of of('drums', 0)) kick.set(n.on.toFixed(3), ms(n));
  const pairs = of('bass').filter(n => kick.has(n.on.toFixed(3))).map(n => ms(n) - kick.get(n.on.toFixed(3))); assert.ok(pairs.length > 30); assert.ok(sd(pairs) < 0.8, `bass against kick ${sd(pairs)}`);
  const hats = of('drums', 4).filter(n => kick.has(n.on.toFixed(3))), a = hats.map(ms), b = hats.map(n => kick.get(n.on.toFixed(3))), r = mean(a.map((x, i) => (x - mean(a)) * (b[i] - mean(b)))) / sd(a) / sd(b); assert.ok(r > 0.35 && r < 0.95, `hat with kick ${r}`);
  const by = new Map(); for (const n of of('chords')) { const k = n.on.toFixed(3); by.set(k, [...by.get(k) || [], ms(n)]); } const wide = [...by.values()].filter(x => x.length > 2).map(x => Math.max(...x) - Math.min(...x)); assert.ok(mean(wide) > 2 && Math.max(...wide) < 12, `roll ${mean(wide)}`);
});
test('softer is darker', () => { const l = real.flatMap(s => compile(build({ style: s.id })).notes).flatMap(n => n.layers.filter(la => la.a.lpf !== undefined).map(la => [la.a.lpf, la.a.amp])); assert.ok(l.length > 100); assert.ok(l.every(([x]) => x >= 90 && x <= 130)); assert.ok(sd(l.map(([x]) => x)) > 1); });
test('what a hand has put beside the line stays where it is against the others', () => {
  const p = build({ style: 'pop' }), q = p.patterns.find(x => x.track === 'drums'), own = M.setNotes(p, q.id, [{ t: 1, n: 60, l: 0.1, x: 1 }, { t: 2.04, n: 60, l: 0.1, x: 1 }, { t: 3 - 0.04, n: 60, l: 0.1, x: 1, v: 0.4 }, { t: 3, n: 60, l: 0.1, x: 1 }]), l = compile({ ...own, clips: own.clips.filter(c => c.p === q.id).map(c => ({ ...c, len: q.len })) }).notes; const [, , flam, hit] = l;
  assert.ok(Math.abs((hit.t - flam.t) - 0.04) < 1e-6, 'a flam keeps its distance');
});
test('a filter sweep of week 1 runs through to its last chord', () => { const p = load('01'), keys = q => compile(q).notes.map(n => `${n.clip} ${n.note.i} ${n.on.toFixed(3)} ${n.unit}`).sort(); for (const by of [1, 2, 3]) assert.deepEqual(keys(F.setFeel(p, by)), keys(p)); });
test('a quick flam in a fast song keeps its distance', () => { const s = build({ style: 'dnb' }), q = s.patterns.find(x => x.track === 'drums'), g = 0.02 * s.bpm / 60, p = F.setFeel({ ...M.setNotes(s, q.id, Array.from({ length: 7 }, (_, k) => [{ t: k + 1 - g, n: 60, l: 0.1, x: 1, v: 0.4 }, { t: k + 1, n: 60, l: 0.1, x: 1 }]).flat()) }, 3), l = compile({ ...p, clips: p.clips.filter(c => c.p === q.id) }).notes; for (let i = 0; i + 1 < l.length; i += 2) assert.ok(Math.abs(l[i + 1].t - l[i].t - g) < 1e-3); });
test('keep this one exact', () => { const p = F.setExact(build({ style: 'folk' }), 'bass', true), b = build({ style: 'folk' }), pick = q => J(compile(q).notes.filter(n => n.track === 'bass')); assert.equal(pick(p), pick(F.without(b))); assert.notEqual(pick(b), pick(p)); assert.equal(F.setExact(p, 'bass', false).tracks.find(t => t.id === 'bass').exact, undefined); });
test('saved, checked, told and taken back', () => {
  const a = load('01'), b = F.setExact(F.setFeel(a, 2), 'bass', true), back = M.checked(JSON.parse(J(M.pack(b)))); assert.deepEqual(back.feel, b.feel); assert.ok(!M.same(a, b)); assert.ok(M.changes(a, b).some(s => /Feel: Machine to Live/.test(s)), J(M.changes(a, b))); for (const bad of [{ by: 9, style: 'pop' }, { by: 1 }, { by: 1, style: 'pop', own: { ms: [1], db: [0], at: {}, loose: 1 } }]) assert.throws(() => M.checked({ ...a, feel: bad }));
  const l = hunks(a, b); assert.ok(l.some(h => /^Feel/.test(h.text)) && l.every(h => h.kind !== 'notes'), J(l.map(h => h.text))); assert.ok(M.same(mixed(a, b, new Set(l.map(h => h.id))), a)); assert.ok(M.same(mixed(a, b, new Set()), b));
});
test('a MIDI file has it, too', () => { const p = build({ style: 'pop' }); assert.notDeepEqual(midiFile(p), midiFile(F.without(p))); });
test('play it like me: late snare, swung hats, loud first beats, and no word about the delay of the device', () => {
  const p = F.setFeel(build({ style: 'pop' }), 2), ms = p.bpm / 60000, taps = []; for (let bar = 0; bar < 2; bar++) { for (const b of [0, 2]) taps.push({ beat: bar * 4 + b + 30 * ms, drum: 'Kick', level: b ? 1 : 1.3 }); for (const b of [1, 3]) taps.push({ beat: bar * 4 + b + 48 * ms, drum: 'Snare', level: 1 }); for (let k = 0; k < 8; k++) taps.push({ beat: bar * 4 + k / 2 + (30 + (k % 2 ? 14 : 0)) * ms, drum: 'Closed hat', level: k % 2 ? 0.55 : 1 }); }
  const own = likeTaps(p, taps); assert.ok(own.at.snare > 12 && own.at.snare < 20, J(own)); assert.ok(own.ms[2] - own.ms[4] > 4, J(own)); assert.ok(own.db[2] < own.db[0] - 1); const q = { ...p, feel: { ...p.feel, own } }; M.checked(JSON.parse(J(M.pack(q)))); assert.ok(measure(long(q)).get('drums: Snare').late > 9); assert.equal(likeTaps(p, taps.slice(0, 5)), null);
  assert.equal(likeTaps(p, taps.map((t, i) => ({ ...t, beat: t.beat + (i * 0.618 % 1) * 0.25 }))), null, 'not in time');
});

const { hasTakes, zoneOf } = await import('../../src/zones.js'), { KITS } = await import('../../src/rack/kits.js');
test('a tapped feel makes a loop of one beat no softer than one of a bar', () => {
  const s = build({ style: 'pop' }), x = s.tracks.find(t => t.id === 'drums').voices.findIndex(v => v.row === 4), own = { ms: Array(16).fill(0), db: Array.from({ length: 16 }, (_, k) => k < 4 ? 4 : -4), at: {}, loose: 0.4 };
  const loud = len => { const p = { ...s, feel: { ...s.feel, own }, length: 16, patterns: [{ id: 'h', track: 'drums', name: 'h', len, notes: Array.from({ length: len * 4 }, (_, i) => ({ t: i / 4, n: 60, l: 0.1, x, i })) }], clips: [{ id: 'c', p: 'h', t: 0, len: 16 }] }; return 10 * Math.log10(compile(p).notes.reduce((a, n) => a + (n.note.v ?? 1) ** 2, 0)); };
  assert.ok(Math.abs(loud(1) - loud(4)) < 0.1, `${loud(1)} ${loud(4)}`);
});
test('recorded drums: strengths, takes, and never the same take twice in a row', () => {
  const synthetic = /^(Snap|Crackle|Wood)$/, live = Object.keys(KITS).filter(k => k.startsWith('live-')); assert.ok(live.length > 20);
  for (const id of PLAYED) for (const [name, sound] of STYLES.find(s => s.id === id).kit) if (!synthetic.test(name)) { const [s] = Object.values(KITS[sound].samples), many = s.zones.length, layers = new Set(s.zones.map(z => `${z.v}`)).size; assert.ok(hasTakes(s) && many >= 6, `${id} ${name}: ${layers} strengths, ${many} hits`); if (!/Clap|Crash/.test(name)) assert.ok(layers >= 3, `${id} ${name}: ${layers} strengths`); }
  const s = { zones: [0, 1, 2, 3].flatMap(k => [{ lo: 0, hi: 127, key: 1, start: k, v: [0, 1] }, { lo: 0, hi: 127, key: 1, start: k + 10, v: [1, 9] }]) }, row = Array.from({ length: 64 }, (_, t) => zoneOf(s, 60, 0.5, 1, t).start); for (let i = 1; i < 64; i++) assert.notEqual(row[i], row[i - 1]); assert.notEqual(`${row.slice(0, 4)}`, `${row.slice(4, 8)}`); assert.equal(zoneOf(s, 60, 1.5, 1, 0).start, 10);
  const p = long(build({ style: 'disco' })), l = compile(p).notes.filter(n => n.track === 'drums' && n.note.x === 3); let same = 0; for (let i = 1; i < l.length; i++) if (l[i].layers[0].buf === l[i - 1].layers[0].buf) same++; assert.equal(same, 0, `${same} of ${l.length} hats`); const part = compile(p, { from: 32, to: 64 }).notes.filter(n => n.track === 'drums' && n.note.x === 3); assert.deepEqual(part.map(n => n.layers[0].buf), l.filter(n => n.on >= 32 - 1e-6 && n.on < 64 - 1e-6).map(n => n.layers[0].buf));
  assert.equal(new Set(compile(F.without(p)).notes.filter(n => n.track === 'drums' && n.note.x === 3).map(n => n.layers[0].buf)).size, 1, 'at Machine always the same one');
});

const { Player } = await import('../../src/player.js'), { Alloc } = await import('../../src/session.js'), wait = ms => new Promise(r => setTimeout(r, ms));
function setup(project) {
  const p = new Player(), log = [], e = { bufs: new Proxy({}, { get: () => 1, has: () => true }), alloc: new Alloc(), lead: () => 0, hold() {}, free() {}, now: () => performance.now() / 1000 + 100, sc: { purge: () => wait(5), resume: async () => {}, suspend() {}, node: { connect() {} } }, send(m, at) { for (const x of m) log.push({ at: at ?? e.now(), x }); }, tidy() {}, ready: () => true, async prepare() {} };
  e.alloc.out = e.alloc.bus(); Object.assign(p, { engine: e, meter: {}, ctx: { state: 'running' }, project }); return { p, e, log };
}
test('the dial turned while it plays: every hit once', async () => {
  const s = build({ style: 'poppunk' }), one = { ...s, clips: s.clips.filter(c => c.p.startsWith('drums')), tracks: s.tracks.map(t => t.kind === 'drums' ? { ...t, voices: t.voices.map(v => ({ ...v, layers: v.layers.slice(0, 1) })) } : t) }, { p, log } = setup(one); test.after(() => { clearInterval(p.timer); clearTimeout(p.sleep); }); await p.play(0); const { t0 } = p.runs[0];
  for (let k = 0; k < 120; k++) { await wait(37 + k % 7); p.update(F.setFeel(one, [3, 0, 2, 1][k % 4])); } const first = p.runs.at(-1), spb = 60 / one.bpm, now = p.sent; p.stop(); clearTimeout(p.sleep);
  const hits = log.filter(l => l.x[0] === '/s_new' && !/fx_|strip|mixer|reverb|channel|wide|over|delay/.test(l.x[1]) && l.at < now - 0.1).map(l => (l.at - t0) / spb).sort((a, b) => a - b), due = compile(F.without(one)).notes.map(n => n.t).filter(t => t < (now - 0.1 - t0) / spb); assert.ok(due.length > 40); assert.ok(first);
  const near = (l, t) => l.filter(x => Math.abs(x - t) < 0.12).length, places = [...new Set(due.map(t => t.toFixed(4)))].map(Number).slice(1, -1); for (const t of places) assert.equal(near(hits, t), near(due, t), `at ${t}: ${near(hits, t)} instead of ${near(due, t)}`);
});
test('edits while it plays: no kick ducks twice, and two loops over each other lose nothing', async () => {
  const s = F.without(build({ style: 'pop' })), { p, log } = setup(s); test.after(() => { clearInterval(p.timer); clearTimeout(p.sleep); }); const dips = []; await p.play(0); for (let k = 0; k < 90; k++) { await wait(40); p.update(M.setTrack(s, 'chords', { vol: 1 - (k % 5) / 100 })); } dips.push(...p.dips); p.stop(); clearTimeout(p.sleep); const at = dips.map(d => d.t).sort((a, b) => a - b); assert.ok(at.length > 4); for (let i = 1; i < at.length; i++) assert.ok(at[i] - at[i - 1] > 0.06, `${at[i] - at[i - 1]}`); assert.ok(log.length);
  const drum = s.patterns.find(x => x.track === 'drums'), loop = (id, x) => ({ id, track: 'drums', name: id, len: 4, notes: [0, 1, 2, 3].map(t => ({ t, n: 60, l: 0.1, x, i: t })) }), two = F.setFeel({ ...s, tracks: s.tracks.filter(t => t.id === 'drums').map(t => ({ ...t, voices: t.voices.map(v => ({ ...v, layers: v.layers.slice(0, 1) })) })), patterns: [loop('a', 0), loop('b', 1)], clips: [{ id: 'a@0', p: 'a', t: 0, len: 32 }, { id: 'b@0', p: 'b', t: 0, len: 32 }] }, 3), b = setup(two); test.after(() => { clearInterval(b.p.timer); clearTimeout(b.p.sleep); }); assert.ok(drum);
  await b.p.play(0); const { t0 } = b.p.runs[0]; for (let k = 0; k < 90; k++) { await wait(40); b.p.update({ ...two, clips: [...two.clips] }); } const end = b.p.sent; b.p.stop(); clearTimeout(b.p.sleep); const beats = (end - t0) * two.bpm / 60 - 0.3, n = b.log.filter(l => l.x[0] === '/s_new' && !/fx_|strip|mixer|reverb|channel|wide|over|delay/.test(l.x[1]) && (l.at - t0) * two.bpm / 60 < Math.floor(beats) - 0.4).length; assert.equal(n, 2 * Math.floor(beats));
});
test('a drum that is deleted, moved, added or renamed leaves the others played as they were', async () => {
  const R = await import('../../src/rack/steps.js'), { rowOut } = await import('../../src/mixer/apart.js'), sounds = (p, gone) => { const m = new Map(); for (const n of compile(p).notes) { const t = p.tracks.find(t => t.id === n.track), name = t.kind === 'drums' ? t.rows[t.voices[n.note.x || 0].row ?? 0] : ''; if (name === gone) continue; const k = `${t.id} ${name}`; m.set(k, [...m.get(k) || [], J([n.t, n.layers.map(l => [l.def, l.buf, l.a.amp, l.a.lpf])])].sort()); } return m; };
  for (const id of ['pop', 'house', 'lofi']) {
    const p = build({ style: id }), { rows } = p.tracks.find(t => t.id === 'drums'), last = rows.length - 1; for (const row of [1, 2]) assert.deepEqual(sounds(R.removeRow(p, 'drums', row)), sounds(p, rows[row]), `${id} without ${rows[row]}`);
    assert.deepEqual(sounds(R.moveRow(p, 'drums', 0, last)), sounds(p), `${id}, moved`); assert.equal(R.moveRow(R.moveRow(p, 'drums', 0, last), 'drums', last, 0).tracks.find(t => t.id === 'drums').hands, undefined, 'there and back: nothing is left of it');
    const less = R.removeRow(p, 'drums', 1), t = less.tracks.find(t => t.id === 'drums'), [more, row] = R.addRow(less, 'drums', { name: 'New', voice: t.voices[0] }), u = more.tracks.find(t => t.id === 'drums'); assert.equal(new Set(u.rows.map((_, r) => F.seatOf(u, r))).size, u.rows.length, 'nobody shares a seat'); assert.equal(row, last); assert.ok(M.same(M.checked(JSON.parse(J(M.pack(more)))), more));
    const boom = R.renameRow(p, 'drums', 0, 'Boom'), named = [...sounds(boom)].map(([k, v]) => [k === 'drums Boom' ? `drums ${rows[0]}` : k, v]); assert.deepEqual(new Map(named.sort()), new Map([...sounds(p)].sort()), `${id}: a kick called Boom`); assert.equal(F.handOf(R.renameRow(p, 'drums', 0, 'Conga').tracks.find(t => t.id === 'drums'), 0), 'perc'); assert.equal(R.renameRow(boom, 'drums', 0, 'Kick').tracks.find(t => t.id === 'drums').hands, undefined);
    const [out, own] = rowOut(R.removeRow(p, 'drums', 1), 'drums', 1); assert.deepEqual(sounds(out).get(`${own} ${rows[2]}`), sounds(p).get(`drums ${rows[2]}`), 'on a channel of its own');
  }
});
