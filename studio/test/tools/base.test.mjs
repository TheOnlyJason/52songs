import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as M from '../../src/model.js';
import * as S from '../../src/score.js';
import { apply, put, HELP, OPS } from '../../src/ops.js';
import * as sounds from '../../src/sounds/index.js';
import { compile } from '../../src/compile.js';
import { Session, acts, perform, shaped, stripArgs, timeline } from '../../src/session.js';
import { facts } from '../../src/brain/facts.js';
import { ask, claude, AskError } from '../../src/ask.js';
import { spectrum, wav, power } from '../../src/dsp.js';

const file = f => JSON.parse(fs.readFileSync(new URL(f, import.meta.url))), freeze = o => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); Object.values(o).forEach(freeze); } return o; };
const load = w => freeze(M.prepare(file(`../../songs/w${w}.json`))); sounds.load(file('../../src/sounds/library.json'));
const one = load('01'), twelve = load('12'), run = (p, ...ops) => { const r = apply(p, ops); assert.deepEqual(r.failed, []); return M.checked(r.project); };

test('writing back the notes of an instrument as text changes nothing', () => {
  for (const p of [one, twelve]) for (const t of p.tracks) { const { bars, wrong } = S.fromText(p, t.id, S.toText(p, t.id, [[0, p.length + 100]]).join('\n')); assert.deepEqual(wrong, [], t.name); const [q] = put(p, t.id, bars); assert.ok(q === p || M.same(p, q), `${p.week} ${t.name}`); }
});
test('every operation works on a real song, and none changes the song it was given', () => {
  const list = [{ op: 'write', track: 'Lead vocal', notes: "35: 4.5 E4 .5 (It's)\n36: 1 G#4 2 (day), 3 B4 1.5 (one), 4.5 E5 .5 (a-)\n37: 1 G#5 3 (gain!)", also: ['Chorus 2', 'Chorus 3'] }, { op: 'write', track: 'drums', notes: '36-51: Kick x--- x--- x--- x-x- / Snare ---- X--- ---- X---' }, { op: 'words', track: 'Lead vocal', bars: '11-12', text: 'Mon-day, eight a.- m., the first of Jan-u-ar-y' },
    { op: 'level', tracks: ['Drums', 'bass'], bars: 'Chorus 1', db: 3 }, { op: 'transpose', tracks: ['vocal'], bars: 'Chorus 3', by: 2 }, { op: 'copy', tracks: 'all', bars: 'Verse 1', to: 'Verse 2' }, { op: 'clear', tracks: ['Drums'], bars: '35-36' }, { op: 'fade', tracks: ['Drums'], bars: 'Pre-Chorus 1', db: -12, to_db: 0 }, { op: 'groove', tracks: ['Drums'], bars: 'verses', swing: 60, grid: '8' }, { op: 'mute', tracks: ['pad'], bars: 'Chorus 2' }, { op: 'move', tracks: ['Lead vocal'], bars: 'Verse 1', by: 0.5 },
    { op: 'pan', tracks: 'pad', to: -30 }, { op: 'eq', tracks: ['guitar'], kind: 'low cut', hz: 120 }, { op: 'eq', tracks: ['guitar'], hz: 400, db: -3 }, { op: 'duck', tracks: ['Bass'], by: 'Drums: Kick', db: 6, ms: 150 }, { op: 'compress', tracks: ['Lead vocal'], amount: 40 }, { op: 'sound', track: 'Bass', sound: '808-deep' }, { op: 'sound', track: 'Drums', row: 'snare', sound: 'snare-fat' }, { op: 'add_track', name: 'Strings', sound: 'strings-synth' }, { op: 'write', track: 'Strings', notes: '35: 1 E4+G#4+B4 4' }, { op: 'remove_track', track: 'Harmony' },
    { op: 'repeat_section', section: 'Chorus 3' }, { op: 'remove_section', section: 'Bridge' }, { op: 'move_section', section: 'Pre-Chorus 1', before: 'Verse 1' }, { op: 'rename_section', section: 'Outro', name: 'Coda' }, { op: 'insert_bars', at: 11, count: 2, name: 'Breath' }, { op: 'remove_bars', bars: '1-4' }, { op: 'tempo', bpm: 150 }, { op: 'key', by: -3 }];
  const q = run(one, ...list), said = M.changes(one, q); for (const w of [/Tempo 168 to 150/, /Strings: new instrument/, /Harmony: instrument removed/, /Bass: another sound/, /Bass: makes room for Drums/, /Synth chords: from middle to 30 % left/]) assert.ok(said.some(s => w.test(s)), `${w} in ${said.slice(0, 12).join(' | ')}`);
  assert.ok(compile(q).notes.length > 1000); assert.deepEqual(M.checked(JSON.parse(JSON.stringify(M.pack(q)))) && M.same(M.unpack(JSON.parse(JSON.stringify(M.pack(q))), one), q), true);
  for (const name in HELP) assert.match(HELP[name], new RegExp(`^${name} \\{`)); assert.ok(Object.keys(OPS).length >= 25);
});
test('what cannot be done is told in words that help', () => {
  const why = (...ops) => apply(one, ops).failed.map(f => f.why).join(); assert.match(why({ op: 'nonsense' }), /There are write/); assert.match(why({ op: 'write', track: 'Synth', notes: '1: 1 E4 1' }), /More than one instrument/); assert.match(why({ op: 'level', tracks: ['Bass'], bars: 'Chorus 9', db: 3 }), /The sections are Intro/); assert.match(why({ op: 'duck', tracks: 'Bass', by: 'Drums: Cowbell' }), /It has Kick, Snare/); assert.match(why({ op: 'sound', track: 'Drums', sound: 'kick-soft' }), /drum kit/); assert.match(why({ op: 'eq', tracks: 'Bass', hz: 100 }), /"db" has to be/);
});
test('an instrument without mixer settings keeps the plain channel, one with settings gets the other', () => {
  assert.ok(!one.tracks.some(shaped)); const names = p => timeline(p, compile(p, { to: 8 }), new Session(p)).flatMap(([, m]) => m.filter(x => x[0] === '/s_new' && /basic_mixer|studio_strip/.test(x[1])).map(x => x[1])); assert.ok(!names(one).includes('studio_strip'));
  const q = run(one, { op: 'eq', tracks: 'Bass', hz: 100, db: -3 }); assert.equal(names(q).filter(x => x === 'studio_strip').length, 1); assert.equal(names({ ...q, mix: { strip: { high: [8000, 2] } } }).filter(x => x === 'studio_strip').length, 2);
  assert.deepEqual(Object.values(stripArgs()).every(Number.isFinite), true); const s = new Session(one); s.open({}); const [m] = s.reshape(q.tracks.find(t => t.id === 'bass'), 1); assert.deepEqual([m[0], m[1], m[3]], ['/s_new', 'studio_strip', 4]); assert.equal(s.reshape(q.tracks.find(t => t.id === 'bass'), 1)[0][0], '/n_set');
});
test('ducking: one trigger for every hit of the other instrument, none when that is muted', () => {
  const q = run(one, { op: 'duck', tracks: 'Bass', by: 'Drums: Kick' }), row = one.tracks.find(t => t.id === 'drums'), c = compile(q, { from: 140, to: 204 }), kicks = new Set(c.notes.filter(n => n.track === 'drums' && row.voices[n.note.x || 0].row === 0).map(n => n.t)); assert.ok(kicks.size > 8); assert.deepEqual(c.dips.map(d => d.t), [...kicks]);
  const s = new Session(q); s.open({}); assert.equal(acts(c).filter(a => a.dip).flatMap(a => perform(a, s)).length, kicks.size); assert.equal(compile(M.setTrack(q, 'drums', { mute: true }), { from: 140, to: 204 }).dips.length, 0);
});
test('a new song from nothing: instruments, notes, length, and it survives a file', () => {
  let p = M.emptySong({ bpm: 90, key: 'A minor', title: 'Mine' }); M.checked(p); assert.match(p.week, /^o[a-z0-9]{6,12}$/); assert.equal(compile(p).notes.length, 0); let bass, kit; [p, bass] = sounds.put(p, null, '808-deep'); [p, kit] = sounds.put(p, null, 'kick-boom', { name: 'Beat' });
  p = run(p, { op: 'write', track: bass, notes: '1: 1 A1 2, 3 C2 2' }, { op: 'write', track: 'Beat', notes: '1-4: Boom kick x--- --x- x--- ----' }); assert.equal(p.tracks.length, 2); assert.equal(compile(p).notes.length, 14); assert.ok(M.same(p, M.checked(JSON.parse(JSON.stringify(p))))); const f = facts(p); assert.equal(f.tracks.length, 2); [p] = sounds.put(p, null, '808-deep'); assert.deepEqual(p.tracks.map(t => t.id), ['deep-808', 'beat', 'deep-808-2']); assert.equal(kit, 'beat');
});
test('a recording is a block that can be moved, cut and entered anywhere', () => {
  const [p, track, clip] = M.addAudio(one, { src: 'own:abc123', dur: 10, name: 'Take 1', t: 8 }); M.checked(p); assert.equal(M.changes(one, p)[0], 'Take 1: new instrument'); const spb = 60 / 168, own = c => c.notes.filter(n => n.track === track).map(n => ({ t: +n.t.toFixed(3), start: +(n.layers[0].a.start * 10).toFixed(3), secs: +(n.layers[0].a.sustain + n.layers[0].a.attack).toFixed(3), def: n.layers[0].def, buf: n.layers[0].buf }));
  assert.deepEqual(own(compile(p)), [{ t: 8, start: 0, secs: 10, def: 'sonic-pi-stereo_player', buf: 'own_abc123' }]); assert.deepEqual(own(compile(p, { from: 16, chase: true })), [{ t: 16, start: +(8 * spb).toFixed(3), secs: +(10 - 8 * spb).toFixed(3), def: 'sonic-pi-stereo_player', buf: 'own_abc123' }]); assert.deepEqual(own(compile(p, { from: 16 })), []);
  const [q] = M.splitClips(p, [clip], 16), [, second] = q.clips.filter(c => c.id === clip || c.t === 16 && q.patterns.find(x => x.id === c.p).track === track); assert.deepEqual(own(compile(q)), own(compile(p)), 'cutting alone changes nothing'); assert.equal(own(compile(q, { from: 16, chase: true })).length, 1); assert.equal(own(compile(q, { from: 12, chase: true })).length, 1);
  const two = own(compile(M.moveClips(q, [second.id], 4))); assert.equal(two.length, 2); assert.ok(Math.abs(two[0].secs - 8 * spb) < 0.002 && Math.abs(two[1].start - 8 * spb) < 0.002 && two[1].t === 20); const slow = own(compile(M.setSong(p, { bpm: 84 }))); assert.ok(slow[0].secs <= 10 && slow[0].secs > 9.9);
  const [r, same, other] = M.addAudio(p, { src: 'own:def456', dur: 2, name: 'Take 2', t: 60, track }); M.checked(r); assert.equal(same, track); assert.notEqual(other, clip); assert.equal(r.tracks.find(t => t.id === track).voices.length, 2); assert.equal(own(compile(r)).length, 2);
});
test('the song reaches as far as its blocks, and its last section with it', () => {
  const m = new M.Model(), p = M.prepare(M.emptySong({ week: 'oaaaaaa1', bpm: 120, bars: 4 })); let [q, id] = sounds.put(p, null, '808-deep'), pat, clip; [q, pat] = M.addPattern(q, id, 8); [q, clip] = M.addClip(q, pat, 8); m.load(q); const at = () => [m.project.length, ...m.project.sections.map(s => s.len)];
  m.edit('move', r => M.moveClips(r, [clip], 4)); assert.deepEqual(at(), [20, 20]); m.undo(); assert.deepEqual(at(), [16, 16]);
  for (const by of [4, 4, 0.1]) m.edit('move', r => M.moveClips(r, [clip], by), { merge: 'mv' }); assert.deepEqual(at(), [24, 24], 'a tenth of a beat is no new bar'); m.edit('move', r => M.moveClips(r, [clip], -8.1), { merge: 'mv' }); assert.deepEqual(at(), [16, 16], 'pulled back in the same go: as before'); assert.equal(m.depth, 1);
  m.edit('sing', r => M.addAudio(r, { src: 'own:abc', dur: 6, t: 8 })[0]); assert.deepEqual(at(), [20, 20], 'a recording, too'); M.checked(JSON.parse(JSON.stringify(M.pack(m.project))));
});
test('a named break inside a section leaves sections side by side, and one can always be taken out', () => {
  const at = one.sections[2].t / one.bar + 3, q = run(one, { op: 'insert_bars', at, count: 2, name: 'Break' }), s = q.sections; assert.deepEqual(s.slice(1).map((x, i) => M.round(x.t - s[i].t - s[i].len)), s.slice(1).map(() => 0)); assert.equal(s.length, one.sections.length + 2); assert.equal(s.at(-1).t + s.at(-1).len, q.length); assert.equal(new Set(s.map(x => x.i)).size, s.length);
  for (let i = 0; i < s.length; i++) assert.equal(M.removeSection(q, i).sections.length, s.length - 1); const p = M.emptySong({ bars: 4 }); assert.equal(M.removeSection(p, 0), p, 'the last one stays');
});
test('a block that is cut again and again keeps a name that can be saved', () => {
  let p = one; const c = p.clips.find(k => k.len >= 16); for (let k = 1; k < 16; k++) p = M.cutAt(p, c.t + k); M.checked(JSON.parse(JSON.stringify(M.pack(p)))); let q = one; for (let k = 0; k < 9; k++) q = M.removeTime(M.insertTime(q, c.t + 3.123 + k * 0.731, 4), c.t + 3.123 + k * 0.731, 4); M.checked(JSON.parse(JSON.stringify(M.pack(q))));
});
test('the exports do not stumble over new things', async () => {
  const [{ midiFile }, { sonicPi }] = await Promise.all([import('../../src/export/midi.js'), import('../../src/export/sonicpi.js')]), [p] = M.addAudio(run(one, { op: 'eq', tracks: 'Bass', hz: 100, db: -3 }, { op: 'pan', tracks: 'pad', to: 20 }, { op: 'duck', tracks: 'Bass', by: 'Drums: Kick' }, { op: 'sound', track: 'Bass', sound: '808-deep' }, { op: 'add_track', name: 'Strings', sound: 'strings-synth' }, { op: 'write', track: 'Strings', notes: '35: 1 E4+G#4+B4 4' }), { src: 'own:abc123', dur: 10, name: 'Take 1', t: 8 });
  assert.ok(midiFile(p).length > 5000); assert.match(sonicPi(p), /use_bpm 168/);
});
test('damaged settings are refused', () => {
  const bad = [t => ({ ...t, pan: 3 }), t => ({ ...t, strip: { a: 'x' } }), t => ({ ...t, duck: { by: 'nobody', db: 3, ms: 100 } }), t => ({ ...t, rack: [{ i: 0, fx: 'nothing_like_it', a: {} }] })]; for (const f of bad) assert.throws(() => M.checked({ ...one, tracks: one.tracks.map((t, i) => i ? t : f(t)) }));
});
test('every sound of the library can be put into a song and played', () => {
  assert.ok(sounds.library().length >= 30); for (const s of sounds.library()) { const [p, id] = sounds.put(one, null, s.id); M.checked(p); const [q] = M.addPattern(p, id, 4, 'x'); assert.ok(q, s.id); }
  assert.equal(sounds.find('dark 808')[0].sound.kind, '808'); const [q] = sounds.put(one, 'guitar', 'piano-soft'); assert.equal(q.tracks.find(t => t.id === 'guitar').voices.length, one.tracks.find(t => t.id === 'guitar').voices.length); M.checked(q); compile(q);
});
test('asking Claude: answers, refusals and stops in plain words', async () => {
  let next = async () => ({ text: 'yes', truncated: false }); const fn = Object.assign((...a) => next(...a), { json: async () => ({ a: 1 }), limits: async () => ({ tools: { maxCount: 16 } }) }); globalThis.window = { claude: { use: async n => n === 'sample' ? fn : null } }; assert.ok(await claude()); assert.deepEqual(await ask('?'), { text: 'yes', cut: false }); assert.deepEqual(await ask('?', { json: true }), { a: 1 });
  next = async () => { throw { code: 'rate_limited' }; }; await assert.rejects(ask('?'), e => e instanceof AskError && !e.gone && /limit/.test(e.message)); next = async () => { throw { code: 'not_granted' }; }; await assert.rejects(ask('?'), e => e.gone); next = async () => { throw { code: 'cancelled' }; }; await assert.rejects(ask('?'), e => e.stopped); delete globalThis.window;
});
test('spectrum, level and WAV files', () => {
  const x = Float32Array.from({ length: 44100 }, (_, i) => Math.sin(2 * Math.PI * 1000 * i / 44100)), s = spectrum(x); assert.ok(Math.abs(s.reduce((a, b) => a + b) - 0.5) < 0.01); assert.ok(Math.abs(s.indexOf(Math.max(...s)) * 44100 / 4096 - 1000) < 11); assert.ok(Math.abs(power(x) - 0.5) < 1e-3); const w = wav([x, x], 44100, 24); assert.equal(w.length, 44 + 44100 * 6); assert.equal(new TextDecoder().decode(w.slice(0, 4)), 'RIFF');
});

test('no name hides one that the same file brings in from another: joined from two hands, one of them would call the wrong thing', () => {
  const src = new URL('../../src/', import.meta.url), files = fs.readdirSync(src, { recursive: true }).filter(f => f.endsWith('.js')), hidden = [];
  for (const f of files) {
    const text = fs.readFileSync(new URL(f, src), 'utf8'), names = new Set(), body = text.replace(/^import .*$/gm, '');
    for (const [, one, all, some] of text.matchAll(/^import\s+(?:(\w+)\s*,?\s*)?(?:\*\s+as\s+(\w+)|\{([^}]*)\})?\s*from/gm)) for (const n of [one, all, ...(some || '').split(',').map(x => x.split(' as ').pop().trim())]) if (n) names.add(n);
    for (const n of names) if (new RegExp(`\\b(?:let|const|var)\\s+(?:[^;=()]*,\\s*)?${n}\\s*=(?![=>])|\\bfunction\\s+${n}\\b`).test(body)) hidden.push(`${f}: ${n}`);
  }
  assert.ok(files.length > 100); assert.deepEqual(hidden, []);
});
// lines are long here: a comment written into the middle of one turns off everything after it, and nothing else says so
const CODE = /\b(if|for|while) \([^)]*\) \S.*[;({]|;\s*(const|let|return|await)\b|=>\s*[[{(]|\bawait \w+\(|\w\([^)]*\);/, src = new URL('../../src/', import.meta.url).pathname;
const behind = text => text.replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' ')).split('\n').flatMap((line, i) => { const at = line.search(/(?<![:'"`\\/])\/\/(?!\/)/), head = line.slice(0, at); return at < 0 || ["'", '"', '`'].some(q => head.split(q).length % 2 === 0) || !CODE.test(line.slice(at + 2)) ? [] : [`${i + 1}: ${line.slice(at, at + 160)}`]; });
test('no code has slipped behind a comment in the middle of a line', () => {
  assert.equal(behind('a();   // known only later if (fresh) await bring("start.js"); b();').length, 1); assert.equal(behind('a();   // the panel comes later (see README); it waits').length, 0);
  for (const f of fs.readdirSync(src, { recursive: true }).filter(f => f.endsWith('.js'))) assert.deepEqual(behind(fs.readFileSync(src + f, 'utf8')), [], f);
});
