// node --test studio/test/tools/mixer-player.test.mjs   the player with an engine that only writes down what it is told: changes while sounds are still loading, while the player waits, and in quick succession
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
globalThis.document = { hidden: false, addEventListener() {} }; globalThis.window = globalThis;
const M = await import('../../src/model.js'), { Player } = await import('../../src/player.js'), { Alloc, Session, trackLevels } = await import('../../src/session.js');
const one = M.prepare(JSON.parse(fs.readFileSync(new URL('../../songs/w01.json', import.meta.url)))), wait = ms => new Promise(r => setTimeout(r, ms)), set = (p, id, o) => M.setTrack(p, id, o);
const krush = p => ({ ...set(p, 'bass', { rack: [{ i: 1, fx: 'krush', a: { mix: 1 } }] }), scale: { ...p.scale, fx_krush: [] } });

const all = []; test.after(() => all.forEach(p => { clearInterval(p.timer); clearTimeout(p.sleep); }));   // also when a test failed half-way
/** a player whose engine lacks what is in `missing` until it was asked for it, `delay` ms long */
function setup(project) {
  const p = new Player(), log = [], e = { bufs: {}, alloc: new Alloc(), missing: new Set(), delay: 300, lead: () => 0, hold() {}, free() {}, now: () => performance.now() / 1000 + 100, sc: { purge: () => wait(5), resume: async () => {}, suspend() {}, node: { connect() {} } },
    send(m, at) { for (const x of m) log.push({ at: at ?? e.now(), x }); }, need: q => [...Object.keys(q.scale), ...Object.keys(q.samples)], tidy() {}, ready: q => !e.need(q).some(k => e.missing.has(k)), async prepare(q) { const l = e.need(q).filter(k => e.missing.has(k)); if (l.length) { await wait(e.delay); l.forEach(k => e.missing.delete(k)); } } };
  for (const s in project.samples) e.bufs[s] = 1; e.alloc.out = e.alloc.bus(); all.push(p); Object.assign(p, { engine: e, meter: {}, ctx: { state: 'running' }, project }); const strip = id => p.session.lanes.get(id).chain.strip;
  return { p, e, log, strip, amps: id => log.filter(l => l.x[0] === '/n_set' && l.x[1] === id && l.x.includes('amp')).map(l => l.x[l.x.indexOf('amp') + 1]), end: async () => { p.stop(); clearInterval(p.timer); clearTimeout(p.sleep); await wait(120); } };
}
const tone = (fx, voice, note) => M.prepare({ ...one, bpm: 120, bar: 4, length: 64, master: [], mix: undefined, scale: { ...one.scale, beep: [], fx_slicer: ['phase'], fx_lpf: [] }, sections: [{ name: 'A', t: 0, len: 64 }], tracks: [{ id: 'tone', name: 'tone', role: 'keys', kind: 'notes', color: '#8f7ee7', voices: [voice], fx }], patterns: [{ id: 'a', track: 'tone', name: 'a', len: 32, notes: [note] }], clips: [{ id: 'ca', p: 'a', t: 0, len: 32, bus: fx.length ? [0] : undefined }] });
const beep = (sustain, release, m) => ({ len: sustain + release, layers: [{ y: 'beep', m, amp: 0.25, a: { attack: 0.01, sustain, release } }] });

test('volume, mute and solo are heard while the song plays, and while other sounds are loading', async () => {
  const { p, e, strip, amps, end } = setup(one); await p.play(0); const id = strip('bass'); p.update(set(one, 'bass', { mute: true })); assert.deepEqual(amps(id), [0]); p.update(one); assert.deepEqual(amps(id), [0, 1]);
  p.update(set(one, one.tracks.find(t => t.id !== 'bass').id, { solo: true })); assert.deepEqual(amps(id), [0, 1, 0]); p.update(one); e.missing.add('new'); p.update({ ...set(one, 'bass', { vol: 0.1 }), scale: { ...one.scale, new: [] } }); assert.equal(amps(id).at(-1), 0.1); p.update(one); assert.equal(amps(id).at(-1), 1); await end();
});
test('stopped, moved or opened while a new effect loads: the version before plays, then the new one', async () => {
  const { p, e, log, end } = setup(one), made = () => log.filter(l => l.x[0] === '/s_new' && /krush/.test(l.x[1])).length; await p.play(0); e.missing.add('fx_krush'); p.update(krush(one)); p.pause(); await wait(60); assert.equal(made(), 0, 'nothing is made of what is not there'); await p.play(4); assert.equal(made(), 0); assert.ok(p.session && p.playing);
  await wait(400); assert.equal(p.session.lanes.get('bass').chain.units.length, 1); assert.equal(made(), 1); await end();
});
test('a song that is still loading does not get in the way of another one that plays', async () => {
  const { p, e, end } = setup(one); e.missing.add('fx_krush'); p.project = krush(one); p.wake().catch(() => {}); await wait(20); p.load(one); await p.play(0); const s = p.session; await wait(400); assert.equal(p.session, s); assert.ok(p.used); await end();
});
test('a version with other sounds that comes while Play still waits for the sound card', async () => {
  const { p, e, end } = setup(one); await p.wake(); e.missing.add('fx_krush'); let go; p.ctx.state = 'suspended'; e.sc.resume = () => new Promise(r => { go = () => { p.ctx.state = 'running'; r(); }; }); const playing = p.play(0); p.update(krush(one)); await wait(20); go(); await playing; assert.ok(p.playing && p.session.lanes.get('bass').chain.units.length === 1); await end();
});
test('two changes within a few milliseconds: the later one stays', async () => {
  const { p, log, end } = setup(one); await p.play(0); p.update(set(one, 'bass', { pan: 0.5 })); p.update(set(one, 'bass', { pan: -0.5 })); const l = log.filter(k => k.x.includes('pan')).sort((a, b) => a.at - b.at); assert.equal(l.at(-1).x[l.at(-1).x.indexOf('pan') + 1], -0.5); assert.ok(l.at(-1).at - l.find(k => k.x[0] === '/s_new').at > 0.0065); await end();
});
test('an argument of an effect that is taken back has its usual value again', () => {
  const s = new Session(one), go = (a, t) => { const p = set(one, 'bass', { rack: [{ i: 1, fx: 'reverb', a }] }); return s.turn(p, trackLevels(p), t).flatMap(([, m]) => m); }; s.open(trackLevels(one)); go({ mix: 0.2 }, 1); go({ mix: 0.2, room: 0.95 }, 2); assert.ok(go({ mix: 0.2 }, 3).some(x => x[1] === 'sonic-pi-fx_reverb' && !x.includes('room')));
});
test('a loop that is opened before its sounds are there does not start the whole song', async () => {
  const { p, e, end } = setup(one); p.setPattern(one.patterns.find(q => q.track === 'bass').id); await p.play(0); e.missing.add('new'); p.update({ ...one, scale: { ...one.scale, new: [] }, patterns: [...one.patterns, { id: 'zz', track: 'bass', name: 'zz', len: 4, notes: [] }] }); p.setPattern('zz'); await wait(100);
  assert.deepEqual([...new Set(p.runs.at(-1).list.filter(a => a.n).map(a => a.n.track))], ['bass']); assert.ok(p.region); await wait(350); assert.equal(p.alone, 'zz'); await end();
});
test('effects that run in time: they stay until their last note is gone, and follow the tempo', async () => {
  let v = tone([{ fx: 'lpf', a: { cutoff: 90 }, on: [[0, 32]], kd: 1 }], beep(0.1, 12, 'x'), { t: 0, n: 57, l: 1 }), { p, log, end } = setup(v); await p.play(0); await wait(400); const g = [...p.session.units].find(([k]) => k.includes('@'))[1].g, t0 = p.runs[0].t0; p.update(M.setTrack(v, 'tone', { tr: 0, name: 'other' })); p.dirty = true; await wait(100);
  for (const l of log.filter(k => k.x[0] === '/n_free' && k.x[1] === g)) assert.ok(l.at - t0 > 6, 'cut off'); await end();
  v = tone([{ fx: 'slicer', a: { phase: 0.5 }, on: [[0, 32]], kd: 1 }], beep(31, 0.5, 's'), { t: 0, n: 57, l: 31.5 }); ({ p, log, end } = setup(v)); await p.play(0); await wait(200); p.update({ ...v, bpm: 60 }); await wait(150); const made = log.filter(l => /slicer/.test(l.x[1])).map(l => l.x[l.x.indexOf('phase') + 1]); assert.deepEqual(made, [0.25, 0.5]); await end();
});
test('a change after the computer stood still for a moment: held notes go on', async () => {
  const v = tone([], beep(31, 0.5, 's'), { t: 0, n: 57, l: 31.5 }), { p, e, end } = setup(v); await p.play(0); await wait(200); for (const t = performance.now(); performance.now() - t < 500;); p.update(M.setTrack(v, 'tone', { fx: [{ fx: 'reverb', a: { mix: 0.1 }, kd: 1 }] })); await wait(150); assert.ok(p.voices.some(k => k.end > e.now() + 1)); await end();
});
test('effects of the whole mix that are exchanged fade before they go', () => {
  const s = new Session(one), faded = new Set(); s.open(trackLevels(one)); for (let k = 0; k < 8; k++) { const v = { ...one, mix: { rack: [{ i: 1, fx: 'gverb', a: { room: 10 + k } }] } }, ends = new Set(s.old.flatMap(o => o.strips.map(c => c.strip))); s.turn(v, trackLevels(v), 1 + k * 0.3); for (const x of s.sweep(1.15 + k * 0.3)) if (x[0] === '/n_set' && x.at(-2) === 'amp' && !x.at(-1)) faded.add(x[1]); else if (x[0] === '/n_free' && ends.has(x[1])) assert.ok(faded.has(x[1]), 'cut'); } assert.ok(faded.size > 2);
});

test('a change during the count-in: the song still begins when the clicks are through', async () => {
  const { p, e, log, end } = setup(tone([], beep(1, 0.1, 'x'), { t: 0, n: 60, l: 1, i: 0 })); await p.play(0, { wait: 0.9 }); const { t0 } = p.runs[0], notes = () => log.filter(l => l.x[0] === '/s_new' && /beep/.test(l.x[1])).map(l => l.at); await wait(80);
  p.update(M.setNotes(p.project, 'a', [{ t: 0, n: 62, l: 1, i: 0 }])); await wait(200); assert.ok(Math.abs(p.runs.at(-1).t0 - t0) < 1e-6, 'the same first beat'); assert.ok(e.now() < t0); assert.equal(p.position, 0); await wait(900); assert.ok(notes().length && notes().every(t => t > t0 - 1e-3), 'nothing sounds before it'); await end();
});
test('a pause while the song is still loading: it does not begin later on', async () => {
  const { p, e, end } = setup(one); e.missing.add('fx_krush'); p.project = krush(one); const on = p.play(0).catch(() => {}); await wait(40); p.pause(); await on; await wait(400); assert.ok(!p.playing); await end();
});
test('the volume slider tells pads and clicks', () => { const p = new Player(), heard = []; p.on(w => heard.push([w, p.volume])); p.setVolume(0.2); assert.deepEqual(heard, [['volume', 0.2]]); });
test('a loop that plays alone, entered in the middle of a note: the note is where it belongs', async () => {
  const { compile } = await import('../../src/compile.js'), c = one.clips.find(k => k.t >= 32 && M.trackOf(one, k.id).kind === 'notes' && M.patternOf(one, k.id).notes.some(n => n.l >= 2)), n = M.patternOf(one, c.id).notes.find(k => k.l >= 2), r = compile(one, { pattern: c.p, clip: c, from: n.t + 0.5, chase: true }), l = r.notes.filter(k => k.was); assert.ok(l.length); for (const k of l) assert.ok(k.was.t <= k.t + 1e-6 && k.was.t > k.t - 40, `${k.was.t} ${k.t}`);
});
test('the end of a time effect takes the place of a piece that is due in the same moment', () => {
  const s = Object.create(Session.prototype); s.tapes = new Map([['x', { id: 7, memory: 1, slot: 'b', origin: 0, until: -1e9, text: null, at: -1, when: -1e9 }]]); const piece = (at, first) => ({ lane: 'x', text: 'half', t: at, at, first, set: { rate: 0.5 } }), of = m => m.map(o => /^([ab])_when$/.exec(o.find(k => /^[ab]_when$/.test(k)))[1]);
  of(s.tape(piece(0, true), 1, 1)); const [second] = of(s.tape(piece(2), 1, 3)), [over] = of(s.tape({ lane: 'x', text: 'half', t: 0, at: 1e9, last: true, set: {} }, 0, s.tapes.get('x').origin + s.tapes.get('x').when)); assert.equal(over, second);
});
