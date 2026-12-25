import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { hintsFor } from '../../src/sounds/says.js';
import * as M from '../../src/model.js';
import { compile, noteLayers } from '../../src/compile.js';
import { apply } from '../../src/ops.js';
import * as S from '../../src/sounds/index.js';
import { voiceAt, roleOf, played } from '../../src/sounds/library.js';
import { read, seat } from '../../src/sounds/find.js';
import { kindAt } from '../../src/sounds/now.js';
import { firstSound, levelFor, phrase, placed, stretch, trial } from '../../src/sounds/try.js';
import { renameTrack, setRow } from '../../src/rack/steps.js';
import { STYLES, build } from '../../src/rack/styles.js';
import { wearKit } from '../../src/sounds/bag.js';
import { plain, strange } from '../../src/sounds/plain.js';
import { sonicPi } from '../../src/export/sonicpi.js';
import { midiFile } from '../../src/export/midi.js';

const file = p => JSON.parse(fs.readFileSync(new URL(p, import.meta.url))), freeze = o => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); Object.values(o).forEach(freeze); } return o; };
const lib = S.load(file('../../src/sounds/library.json')), info = file('../../data/synthinfo.json'), song = w => freeze(M.prepare(file(`../../songs/w${w}.json`))), one = song('01'), two = song('12'), track = (p, id) => M.index(p).tracks.get(id), names = (p, t, o = {}) => S.find(t, { project: p, limit: 12, ...o }).map(x => x.sound.id);

test('the library: enough good sounds of every kind, measured, equally loud, with what they need', () => {
  const kinds = new Map(); for (const s of S.library()) kinds.set(s.kind, [...(kinds.get(s.kind) || []), s]); assert.ok(S.library().length >= 300); assert.equal(kinds.size, 29); for (const [k, l] of kinds) assert.ok(l.length >= 4, k);
  assert.equal(new Set(S.library().map(s => s.id)).size, S.library().length); assert.equal(new Set(S.library().map(s => `${s.kind} ${s.name}`)).size, S.library().length);
  for (const s of S.library()) { assert.equal(s.f.bands.length, 28, s.id); assert.ok(s.f.bright > 40 && s.f.len > 0 && s.f.peak > 0.05 && s.f.peak <= 2.41, `${s.id} ${JSON.stringify(s.f).slice(0, 90)}`); const n = S.needs(s); for (const k in n.scale) assert.ok(Array.isArray(n.scale[k]), `${s.id} ${k}`); for (const k in n.samples) assert.ok(n.samples[k].dur > 0, `${s.id} ${k}`); }
  for (const [k, l] of kinds) { const d = l.filter(s => s.f.peak < 2.39).map(s => s.f.db); assert.ok(Math.max(...d) - Math.min(...d) < 0.3, `${k} ${Math.min(...d)} ${Math.max(...d)}`); }
});

test('a sound keeps its seconds at every tempo', () => {
  for (const id of ['808-deep', 'pad-sweep', 'kick-808', 'hat-open']) { const s = S.get(id), at = bpm => { const p = { ...M.emptySong({ bpm }), scale: S.needs(s).scale, samples: S.needs(s).samples }, v = voiceAt(s, bpm); return noteLayers(p, { voices: [v] }, { n: 48, l: v.len }).layers.map(l => l.a); }; const a = at(120), b = at(61); a.forEach((x, i) => { for (const k in x) assert.ok(Math.abs(x[k] - b[i][k]) < 1e-3, `${id} ${k}: ${x[k]} ${b[i][k]}`); }); }
});

test('a sound that replaces another keeps notes, accents, sides, octave and slides', () => {
  const [q, id] = S.put(one, 'bass', '808-deep'); assert.equal(id, 'bass'); assert.equal(q.patterns, one.patterns); assert.equal(q.clips, one.clips); assert.equal(track(q, 'bass').sound, '808-deep'); M.checked(q);
  const was = track(one, 'bass').voices, is = track(q, 'bass').voices, amp = v => Math.hypot(...v.layers.map(l => l.amp)); assert.equal(is.length, was.length); for (let i = 1; i < was.length; i++) if (was[i].layers.map(l => l.y).join() === was[0].layers.map(l => l.y).join()) assert.ok(Math.abs(amp(is[i]) / amp(is[0]) - amp(was[i]) / amp(was[0])) < 0.02, `accent ${i}`);
  const g = track(S.put(one, 'gang', 'choir-ah')[0], 'gang').voices.map(v => v.layers[0].a.pan ?? 0); assert.ok(g[0] < -0.3 && g[1] > 0.3, g.join()); assert.deepEqual(S.put(one, 'bass', '808-deep', { level: -6 })[0].tracks.find(t => t.id === 'bass').voices.map(amp).map(x => +(x * 2).toFixed(1)), is.map(amp).map(x => +x.toFixed(1)));
  let p = M.setTrack(one, 'bass', { voices: was.map(v => ({ ...v, layers: v.layers.map(l => ({ ...l, dn: -12, a: { ...l.a, note_slide: 0.2 }, c: [{ dt: 0.5, a: { dn: 3 } }] })) })) }); const v = track(S.put(p, 'bass', 'bass-saw')[0], 'bass').voices[0].layers; assert.ok(v.every(l => l.dn === -12 && l.c[0].a.dn === 3 && l.a.note_slide === 0.2)); const twice = S.put(S.put(p, 'bass', 'bass-saw')[0], 'bass', '808-deep')[0]; assert.ok(track(twice, 'bass').voices[0].layers.every(l => l.dn === -12), 'the octave survives a second change');
  const notes = q => compile(q).notes.filter(n => n.track === 'bass').length; assert.equal(notes(q), notes(one)); freeze(q); assert.equal(track(S.put(q, 'bass', 'bass-saw')[0], 'bass').voices.length, was.length);
});

test('drums: one row changes, a hit sounds at its own pitch, a new row, and a drum on a melodic part is in tune', () => {
  const [q] = S.put(one, 'drums', 'kick-808', { row: 0 }), t = track(q, 'drums'), o = track(one, 'drums'); t.voices.forEach((v, i) => o.voices[i].row === 0 ? assert.equal(v.layers[0].y, 'studio_boom') : assert.equal(v, o.voices[i])); assert.deepEqual(t.sounds, { 0: 'kick-808' }); M.checked(q);
  const tuned = M.setTrack(one, 'drums', { voices: o.voices.map(v => v.row === 0 ? { ...v, layers: [{ y: 'beep', m: 'x', amp: 1, a: { release: 0.3 } }] } : v) }), low = { ...tuned, patterns: tuned.patterns.map(x => x.track === 'drums' ? { ...x, notes: x.notes.map(n => o.voices[n.x || 0].row === 0 ? { ...n, n: 36 } : n) } : x) }, s = track(S.put(low, 'drums', 'kick-tight', { row: 0 })[0], 'drums').voices.find(v => v.row === 0).layers[0]; assert.ok(Math.abs((s.a.rate ?? 1) - 4) < 0.01, 'a sample in a row written at C2 is not two octaves too low');
  const [r] = S.put(one, 'drums', 'cowbell-808', { row: 'new' }); assert.equal(track(r, 'drums').rows.at(-1), S.get('cowbell-808').name); assert.equal(track(r, 'drums').voices.at(-1).row, o.rows.length); M.checked(r); assert.throws(() => S.put(one, 'drums', 'kick-808'), /drum kit/); const k = track(S.put(one, 'bass', 'kick-808')[0], 'bass').voices[0].layers[0], hz = S.get('kick-808').f.hz, heard = 60 + S.get('kick-808').voice.layers[0].dn, root = 69 + 12 * Math.log2(hz / 440); assert.ok(Math.abs(root - heard) < 1 && Math.abs(k.dn) <= 1, `a kick on the bass part plays the notes of the part (${k.dn})`);
});

test('the words of the person', () => {
  const r = t => { const x = read(t); return [x.kinds.join(), x.wishes.map(w => `${w.d > 0 ? '+' : '-'}${w.m}${w.rel ? '!' : ''}`).join(), x.fits]; };
  assert.deepEqual(r('Find a darker 808 that fits this kick'), ['808', '-bright!', 'this kick']); assert.deepEqual(r('snare with more punch'), ['snare', '+punch!', null]); assert.deepEqual(r('less bright'), ['', '-bright!', null]); assert.deepEqual(r('a bass that fits these notes'), ['bass', '', 'these notes']); assert.deepEqual(r('warm electric piano for the verse'), ['keys', '+warm', 'the verse']); assert.deepEqual(r('open hi-hat'), ['open hat', '', null]); assert.equal(read('more like this').like, true);
});

test('"a darker 808 that fits this kick", and other wishes, on both songs', () => {
  for (const p of [one, two]) { const l = S.find('find a darker 808 that fits this kick', { project: p, track: 'drums', row: 0, limit: 5 }); assert.ok(l.length >= 4); assert.equal(l.fits.what, 'kick'); assert.ok(['bass', 'sub'].includes(l.seat.track)); const all = S.library().filter(s => s.kind === '808').map(s => s.f.bright).sort((a, b) => a - b); for (const x of l) { assert.equal(x.sound.kind, '808'); assert.ok(x.sound.f.bright < all[8], x.sound.id); assert.match(x.why, /Hz/); } assert.ok(!l.slice(0, 3).some(x => ['808-knock', '808-fuzz'].includes(x.sound.id))); }
  const [q] = S.put(one, 'bass', '808-dirty'), was = S.get('808-dirty').f; for (const [w, ok] of [['darker', f => f.bright < was.bright], ['brighter', f => f.bright > was.bright], ['shorter', f => f.len < was.len], ['cleaner', () => true]]) { const l = S.find(w, { project: q, track: 'bass', limit: 9 }); assert.ok(l.length, w); for (const x of l) { assert.equal(x.sound.kind, '808'); assert.ok(ok(x.sound.f), `${w} ${x.sound.id}`); assert.notEqual(x.sound.id, '808-dirty'); } if (w !== 'cleaner') assert.match(l[0].why, /yours/, l[0].why); }
  assert.equal(names(one, 'violin')[0], 'real-violin'); assert.ok(names(one, 'violin').includes('strings-solo')); assert.ok(names(one, 'rhodes').includes('keys-rhodey')); assert.equal(names(one, 'rain')[0], 'texture-rain'); assert.deepEqual(names(one, 'zzz'), []); assert.deepEqual(S.find('zzz', { project: one }).unknown, ['zzz']); assert.deepEqual(names(one, ''), []); assert.ok(S.find('808').length === 6 && S.find('dark pad')[0].sound.kind === 'pad', 'also without a song'); assert.ok(names(one, 'like this', { like: 'pad-warm' }).every(id => id !== 'pad-warm' && S.get(id).kind === 'pad'));
  const n = S.find('bass that fits these notes', { project: one, track: 'bass', limit: 5 }); assert.equal(n.fits.what, 'notes'); for (const x of n) assert.ok(x.sound.f.attack <= 60); const k = S.find('kick that fits the bass', { project: one, track: 'drums', row: 0, limit: 5 }); assert.ok(k.length && k.every(x => x.sound.kind === 'kick' && x.sound.f.len < 0.7)); const t0 = performance.now(); for (let i = 0; i < 10; i++) S.find('warm pad that fits the song', { project: one, track: 'pad' }); assert.ok(performance.now() - t0 < 2500, `${performance.now() - t0} ms for ten`);
  const wrong = S.find('darker', { project: S.put(one, 'bass', '808-soft')[0], track: 'bass' }); assert.ok(!wrong.length ? /darker/.test(wrong.none) : wrong.every(x => x.sound.f.bright < S.get('808-soft').f.bright));
});

test('to pick a bass is not to ask for a picked one', () => {
  assert.deepEqual(S.find('picks a bass that fits those notes', { project: one, track: 'bass' }).map(x => x.sound.id), S.find('a bass that fits those notes', { project: one, track: 'bass' }).map(x => x.sound.id)); assert.match(S.find('picked bass', { project: one })[0].sound.id, /pick/); assert.match(S.find('pick bass', { project: one })[0].sound.id, /pick/);
});
test('an instrument named after "for" gets the sound; one the sound cannot stand in for is what it goes with', () => {
  const p = { ...one, tracks: one.tracks.map(t => t.id === 'guitar' ? { ...t, name: 'Piano chops' } : t) }, seat = (w, track = 'vocal') => S.find(w, { project: p, track }).seat;
  assert.equal(seat('dusty rhodes, warm and a bit wobbly, for the piano chops').track, 'guitar'); assert.equal(seat('something darker for the piano chops').track, 'guitar'); assert.equal(seat('warm strings for piano chops').track, 'guitar'); assert.notEqual(seat('a bass for the piano chops')?.track, 'guitar'); assert.notEqual(seat('a lead for the piano chops')?.track, 'guitar');
  const k = S.find('a darker 808 for this kick', { project: one, track: 'bass' }); assert.equal(k.seat.track, 'bass'); assert.equal(k.fits.what, 'kick'); const s = one.tracks.find(t => t.id === 'drums').rows.findIndex(r => /snare/i.test(r)); assert.deepEqual([seat('a tighter one for the snare').track, seat('a tighter one for the snare').row], ['drums', s]);
});
test('long wishes in a person\'s words', () => {
  const l = JSON.parse(fs.readFileSync(new URL('./sounds-wishes.json', import.meta.url))), names = new Set([...S.kits(), ...S.library()].map(s => s.name)); for (const k of ['tuned', 'held']) { const list = l[k]; let first = 0, three = 0; for (const [say, best, good] of list) { for (const n of [...best, ...good]) assert.ok(names.has(n), n); const r = S.find(say, { project: one, limit: 5 }).map(x => x.sound.name); assert.ok(r.length >= 3, say); if (best.includes(r[0])) first++; three += r.slice(0, 3).filter(n => good.includes(n)).length; } assert.ok(first >= 18, `${k}: ${first} of ${list.length} first`); assert.ok(three >= 46, `${k}: ${three} among the first three`); }
  assert.match(S.find('big wide supersaw festival lead', { project: one })[0].sound.name, /Super lead/); assert.equal(S.find('zzyzx qwert', { project: one }).length, 0); assert.ok(!S.find('a pad without tape', { project: one, limit: 99 }).some(x => x.sound.tags.includes('tape')));
});
test('an instrument with another sound is not called after the old one; what the person named keeps its name', () => {
  const p = M.prepare(build({ style: 'rnb', week: 'oname0001' })), id = p.tracks.find(t => t.name === 'Soft voices').id, names = q => q.patterns.filter(k => k.track === id).map(k => k.name), called = q => track(q, id).name, was = names(p); assert.ok(was.includes('Soft voices') && was.some(n => /^Soft voices, /.test(n)));
  const [q] = S.put(p, id, 'real-strings-slow'); assert.equal(called(q), 'Slow string orchestra'); assert.deepEqual(names(q), was.map(n => n.replace('Soft voices', 'Slow string orchestra'))); M.checked(q); const [r] = S.put(q, id, 'real-choir'); assert.equal(called(r), 'Choir'); assert.deepEqual(names(r), was.map(n => n.replace('Soft voices', 'Choir')));
  const mine = { ...renameTrack(p, id, 'Aunt Mary'), patterns: p.patterns.map(k => k.track === id && k.name === 'Soft voices' ? { ...k, name: 'The sad bit' } : k) }, [u] = S.put(mine, id, 'real-strings-slow'); assert.equal(called(u), 'Aunt Mary'); assert.ok(names(u).includes('The sad bit') && !names(u).some(n => /Soft voices/.test(n)), names(u).join());
  const back = firstSound(q, p, id); assert.equal(called(back), 'Soft voices'); assert.deepEqual(names(back), was); for (const n of ['Melody', 'Bass']) { const t = p.tracks.find(t => t.name === n); if (t) assert.equal(track(S.put(p, t.id, 'real-choir')[0], t.id).name, n); }
  const o = apply(p, [{ op: 'sound', track: 'Soft voices', sound: 'real-strings-slow' }, { op: 'level', tracks: 'Soft voices', db: -2 }, { op: 'level', tracks: 'Slow string orchestra', db: -1 }]); assert.deepEqual(o.failed, []); assert.ok(track(o.project, id).vol < (track(p, id).vol ?? 1));
  const kit = p.tracks.find(t => t.kind === 'drums').id, rows = track(p, kit).rows, [k1] = S.put(p, kit, 'cowbell-808', { row: 'new' }), [k2] = S.put(k1, kit, 'snare-tight', { row: rows.length }), [k3] = S.put(p, kit, 'kick-909', { row: 0 }); assert.equal(track(k2, kit).rows.at(-1), S.get('snare-tight').name); assert.deepEqual(track(k3, kit).rows, rows);
});
test('whole kits: found by what a person says, made only when heard, each fits under any beat', () => {
  const first = w => S.find(w, { project: one, limit: 1 })[0]?.sound.name; for (const [w, re] of [['real drums', /, live$/], ['a drummer in a room', /, live$/], ['live rock drums', /^Rock kit/], ['lofi drums', /^(Dusty|Tape) kit/], ['808 kit', /^808 kit/], ['techno drums', /^909 kit/], ['drum and bass drums', /^Drum and bass kit/], ['disco drum kit', /^Disco kit/], ['a kick for this kit', /[Kk]ick/], ['string section', /orchestra/], ['kick', /[Kk]ick/]]) assert.match(first(w), re, w);
  for (const { id: style } of STYLES) { const p = M.prepare(build({ style, week: 'okittest1' })), id = p.tracks.find(t => t.kind === 'drums').id, hits = q => q.patterns.filter(k => k.track === id).reduce((n, k) => n + k.notes.length, 0); for (const s of S.kits()) assert.equal(hits(wearKit(p, id, s.piece)), hits(p), `${s.name} under ${style}`); }
  for (const s of S.kits()) { const t = s.piece.track; assert.deepEqual(s.about.toLowerCase().split(', '), t.rows.map(r => r.toLowerCase()), s.name); const [a, id] = placed(one, s, null), [b] = placed(one, s, { track: 'drums' }); M.checked(a); M.checked(b); assert.deepEqual(track(a, id).rows, t.rows); const hits = p => p.patterns.filter(q => q.track === 'drums').reduce((n, q) => n + q.notes.length, 0); assert.ok(hits(b) === hits(M.checked(one)), s.name); assert.ok(!/okits/.test(JSON.stringify(a)), s.name); }
});
test('what is refused stays behind, and words that only stand by change nothing', () => {
  const { refused: r, asides } = JSON.parse(fs.readFileSync(new URL('./sounds-wishes.json', import.meta.url))), first = w => S.find(w, { project: one, limit: 1 })[0]?.sound; for (const way of r.ways) { let n = 0; const bad = []; for (const w of r.words) for (const k of r.kinds) { const means = hintsFor(w), has = s => s.tags.some(t => means.includes(t)), all = S.library().filter(s => s.kind === k); if (!all.some(has) || all.every(has)) continue; n++; const say = way.replace('KIND', k).replace('WORD', w), s = first(say); if (!s || has(s) || s.kind !== k) bad.push(`${say}: ${s?.name}`); } assert.ok(n > 200); assert.ok(bad.length <= 4, `${bad.length} of ${n}, ${bad.slice(0, 5).join('; ')}`); }
  for (const [a, b] of asides) { assert.deepEqual(read(a).hints, [], a); if (b) assert.equal(first(a).name, first(b).name, a); }
});
test('what the Brain knows of the person counts, and only a little', () => {
  const q = 'warm 808', opt = { project: one, track: 'bass', limit: 400 }, base = S.find(q, opt), mine = base[3].sound.id, liked = S.find(q, { ...opt, taste: w => w === 'sound.808' ? mine : undefined }), at = l => l.findIndex(x => x.sound.id === mine); assert.ok(at(liked) <= at(base)); assert.match(liked[at(liked)].why, /one you go back to/i); assert.equal(liked.length, base.length);
  const lead = S.find('lead', { limit: 400 }), dark = S.find('lead', { limit: 400, taste: w => w === 'sound.wish' ? 'darker' : undefined }), mid = l => l.slice(0, 5).reduce((a, x) => a + Math.log2(x.sound.f.bright), 0); assert.ok(mid(dark) < mid(lead)); assert.equal(S.find('Deep 808', { ...opt, taste: () => 'pad-warm' })[0].sound.id, '808-deep');
});
test('where a sound goes', () => {
  assert.equal(seat(one, '808', 'drums', 0).track, 'bass'); assert.deepEqual([seat(one, 'snare', 'vocal').track, seat(one, 'snare', 'vocal').row], ['drums', 1]); assert.equal(seat(one, 'pad', 'guitar').track, 'pad'); assert.equal(seat(one, 'bell', 'drums', 0), null); assert.equal(kindAt(track(one, 'drums'), 2), 'hat'); assert.equal(kindAt(track(two, 'sub')), 'sub');
  const x = apply(one, [{ op: 'sound', track: 'Bass', sound: '808-deep' }, { op: 'sound', track: 'Drums', row: 'snare', sound: 'snare-fat' }]); assert.equal(x.failed.length, 0); assert.match(apply(M.addAudio(one, { src: 'own:abc123', dur: 3, name: 'Take' })[0], [{ op: 'sound', track: 'Take', sound: '808-deep' }]).failed[0].why, /recording/);
});

test('a sound tried out: in its place, or with bars of its own on the chords of the song', () => {
  for (const [p, near] of [[one, 140], [two, 60]]) for (const s of S.library()) { const r = trial(p, s, null, near), t = track(r.project, r.track); assert.ok(r.notes.length && r.notes.every(n => n.t >= 0 && n.t + n.l <= r.region[1] - r.region[0] + 1e-3 && n.l > 0 && n.n > 20 && n.n < 110), s.id); assert.equal(t.role, roleOf(s)); assert.ok(compile(r.project, { from: r.region[0], to: r.region[1] }).notes.some(n => n.track === r.track), s.id); }
  const a = trial(one, S.get('808-deep'), { track: 'bass' }, 140); assert.deepEqual(a.region.map(b => b % one.bar), [0, 0]); assert.ok(played(one, track(one, 'bass')).some(m => m.t >= a.region[0] && m.t < a.region[1])); assert.equal(a.project.patterns, one.patterns); const b = trial(one, S.get('kick-808'), { track: 'drums', row: 0 }, 0, true); assert.ok(b.project.tracks.every(t => Boolean(t.mute) === (t.id !== 'drums')) && track(b.project, 'drums').voices.every(v => (v.row === 0) === v.layers.some(l => l.amp > 0)), 'on its own'); const c = trial(one, S.get('cowbell-808'), { track: 'drums', row: 'new' }, 0); assert.equal(track(c.project, 'drums').rows.length, 10); assert.ok(stretch(one, null, 1e6)[1] <= M.lengthOf(one)); const empty = M.emptySong({ key: 'A minor' }); assert.deepEqual([...new Set(phrase(empty, S.get('808-deep'), 0, 8).map(n => n.n % 12))], [9]);
});

test('files: Sonic Pi gets synths it has, MIDI an instrument that fits', () => {
  const known = new Set(Object.keys(info)); let p = one; for (const s of S.library()) { const n = S.needs(s), q = plain({ bpm: 120, scale: n.scale, samples: n.samples, tracks: [{ voices: [s.voice] }] }); for (const la of q.tracks[0].voices[0].layers) { const k = la.y[0] === '*' ? la.p : la.y; assert.ok(known.has(k) && !k.startsWith('studio_'), `${s.id}: ${k}`); assert.ok(q.scale[k], `${s.id}: ${k}`); if (la.y[0] !== '*') for (const a in la.a) assert.ok(a in info[k].d || info[k].scale.includes(a), `${s.id}: ${k} has no ${a}`); } }
  assert.equal(strange(one), false); assert.equal(plain(one), one); for (const id of ['808-deep', 'bass-analog']) [p] = S.put(p, 'bass', id); [p] = S.put(p, 'pad', 'pad-choir'); [p] = S.put(p, 'drums', 'snare-909', { row: 1 }); const text = sonicPi(p); assert.doesNotMatch(text, /studio_|sc808|rhodey/); const [q] = S.put(one, 'pad', 'strings-slow'), has = (p, k) => { const b = midiFile(p); for (let i = 0; i < b.length - 1; i++) if ((b[i] & 0xf0) === 0xc0 && b[i + 1] === k) return true; return false; }; assert.ok(has(q, 48));
});

test('people do not type like a list: slips, "no", names, sections, the row that is meant', () => {
  const l = (t, o = {}) => S.find(t, { project: one, limit: 400, ...o }), first = (t, o) => l(t, o)[0]?.sound; for (const s of S.library()) assert.equal(first(s.name)?.name, s.name, s.name);
  for (const [t, k] of [['sanre', 'snare'], ['snair', 'snare'], ['kik', 'kick'], ['paino', 'piano'], ['cymbel', 'cymbal'], ['drak 808', '808'], ['808 snare', 'snare'], ['808 clap', 'clap'], ['bass guitar', 'bass'], ['breakbeat', 'loop'], ['saxaphone', 'wind']]) assert.equal(first(t)?.kind, k, t); assert.equal(l('constructor').length, 0);
  assert.ok(l('kick with less boom').length > 10 && l('kick with less boom').every(x => x.sound.name !== 'Boom kick')); assert.match(l('less bright lead')[0].why, /^Darker than most/); assert.match(l('808 with less click')[0].why, /^Less punch than most/); assert.equal(l('low tom').seat.name, 'Low tom'); assert.equal(l('mid tom').seat.name, 'Mid tom'); assert.ok(l('louder snare').hint && !/dirt/i.test(l('louder snare')[0].why));
  const pads = w => S.find(`pad for the ${w}`, { project: two, limit: 5 }).map(x => x.sound.id).join(); assert.notEqual(pads('intro'), pads('chorus')); assert.ok(l('sound for the intro').every(x => !S.DRUMS.has(x.sound.kind))); assert.ok(l('fits this kick', { track: 'drums', row: 0 }).every(x => ['808', 'sub', 'bass'].includes(x.sound.kind)));
});

test('notes made up for a sound are real notes everywhere in the song, also where it has no chord', () => {
  for (const p of [one, two]) for (const id of ['pluck-koto', 'pluck-soft', '808-deep', 'pad-warm', ...S.library().filter(s => ['lead', 'bell'].includes(s.kind)).slice(0, 4).map(s => s.id)].filter(S.get)) for (let at = 0; at < p.length - 16; at += 4) { const l = phrase(p, S.get(id), at, 16); assert.ok(l.length && l.every(m => Number.isInteger(m.n) && m.n > 20 && m.n < 100 && m.l > 0), `${id} at ${at}`); }
});

test('a drum row keeps what the Channel Rack has set, and a sound that is there already is tried as loud as it is', () => {
  const p = setRow(one, 'drums', 0, { mute: true, vol: 0.5, pan: 0.3 }), before = track(one, 'drums').voices.filter(v => v.row === 0), [q] = S.put(p, 'drums', 'kick-808', { row: 0 }), l = track(q, 'drums').voices.filter(v => v.row === 0); M.checked(q); assert.ok(l.every(v => v.mute && v.vol === 0.5 && v.pan === 0.3 && v.layers.every(la => la.amp === 0)));
  const free = track(setRow(q, 'drums', 0, { mute: false, vol: 1, pan: 0 }), 'drums').voices.filter(v => v.row === 0), as = track(S.put(one, 'drums', 'kick-808', { row: 0 })[0], 'drums').voices.filter(v => v.row === 0); assert.equal(free.length, before.length); free.forEach((v, i) => assert.ok(Math.abs(v.layers[0].amp - as[i].layers[0].amp) < 1e-3));
  const pad = S.library().find(s => s.kind === 'pad'), [r] = S.put(one, 'pad', pad.id, { level: -10 }), again = levelFor(r, pad, 'pad'); assert.ok(Math.abs(again + 10) < 0.2, String(again));
});
