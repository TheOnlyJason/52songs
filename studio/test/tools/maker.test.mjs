import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { build } from '../../src/arrange/build.js';
import { best } from '../../src/arrange/cast.js';
import { plan } from '../../src/arrange/forms.js';
import { facts } from '../../src/brain/facts.js';
import { standsOut } from '../../src/brain/insight.js';
import { overview } from '../../src/chat/digest.js';
import { addPart, lay } from '../../src/ghost/compose.js';
import { five, hookOf } from '../../src/ghost/hooks.js';
import { nextSteps } from '../../src/ghost/next.js';
import { ripples } from '../../src/ghost/ripple.js';
import { credited, kept, makerOf, makersOf, signed, writerOf } from '../../src/maker.js';
import * as M from '../../src/model.js';
import { STYLES, build as starter } from '../../src/rack/styles.js';
import { SEEDS } from '../../src/rack/seeds.js';
import { apply } from '../../src/ops.js';
import { parcel, unpackIn } from '../../src/sounds/bag.js';
import { hunks, mixed } from '../../src/takes/diff.js';

const HUM = [[0, 67, 1], [1, 71, 0.5], [1.5, 74, 0.5], [2, 71, 1.5], [3.5, 72, 0.5], [4, 69, 1], [5, 67, 0.5], [5.5, 66, 0.5], [6, 67, 2], [8, 67, 1], [9, 71, 0.5], [9.5, 74, 0.5], [10, 76, 1.5], [11.5, 74, 0.5], [12, 71, 1], [13, 69, 1], [14, 67, 1.9]].map(([t, n, l]) => ({ t, n, l, v: 1 }));
function hummed() { let p = M.emptySong({ week: 'omaker001', title: 'Hummed', bpm: 92, key: 'G major', bars: 4 }), id; const r = addPart(p, 'melody', { from: 0, to: 16, way: 0 }); id = r.track; p = M.removeClips(r.project, M.index(r.project).lanes.get(id).map(c => c.id)); p = { ...p, patterns: [], tracks: p.tracks.map(t => ({ ...t, name: 'My tune', role: 'lead' })) }; p = lay(p, id, HUM, 0, 16, 'My tune')[0]; for (const k of ['chords', 'bass', 'drums']) p = addPart(p, k, { from: 0, to: 16, way: 0 }).project; return [M.prepare({ ...p, patterns: p.patterns.map(q => q.track === id ? signed(q, 'me') : q) }), id]; }
const whole = p => { const b = best(p); return M.prepare(M.checked(build(p, plan(p, { take: [b.from, b.to] })))); };
const loops = (p, id) => [...new Set(M.index(p).lanes.get(id).map(c => c.p))].map(k => M.index(p).pats.get(k));

test('a style signs its tune; notes that are changed say so; a tune drawn by hand is the person\'s', () => {
  for (const s of STYLES.filter(s => SEEDS[s.id])) { const p = M.prepare(starter({ style: s.id })), t = p.tracks.find(t => ['lead', 'vocal'].includes(t.role)); for (const q of p.patterns.filter(q => q.track === t.id && q.notes.length)) assert.deepEqual(makerOf(q), { who: 'studio', changed: false }, s.id); }
  const p = M.prepare(starter({ style: 'pop' })), t = p.tracks.find(t => ['lead', 'vocal'].includes(t.role)), q = p.patterns.find(q => q.track === t.id && q.notes.length > 6), one = credited(p, M.setNotes(p, q.id, q.notes.map((n, i) => i ? n : { ...n, n: n.n + 2 })), 'me'); assert.deepEqual(makerOf(M.index(one).pats.get(q.id)), { who: 'studio', changed: true });
  const own = credited(p, M.setNotes(p, q.id, [[0, 60], [0.75, 62], [1.75, 64], [2.6, 65]].map(([t, n], i) => ({ t, n, l: 0.3, i }))), 'me'); assert.equal(makerOf(M.index(own).pats.get(q.id)).who, 'me'); const [more, id] = M.addPattern(p, t.id, 4, 'New'); assert.equal(credited(p, more, 'me').patterns.find(k => k.id === id).by, undefined); });
test('a hummed tune that becomes a song: mine stays mine, what the page adds is called so, in every section', () => {
  const [p, id] = hummed(), q = credited(p, whole(p), 'studio'), l = loops(q, id); assert.ok(l.some(k => makerOf(k)?.who === 'me')); assert.ok(l.every(k => makerOf(k)), l.filter(k => !makerOf(k)).map(k => k.name).join()); for (const k of l) { const like = Math.max(...p.patterns.filter(o => o.track === id).map(o => kept(k, o, 4))); assert.equal(makerOf(k).who, like >= 0.5 ? 'me' : 'studio', `${k.name} ${like}`); if (makerOf(k).who === 'studio') assert.match(k.name, /, by the studio/); } });
test('the maker survives saving, copy, cut, Take Diff and other keys, and no old page is asked to read it as its own', () => {
  const [p, id] = hummed(), back = M.prepare(M.checked(JSON.parse(JSON.stringify(M.pack(p))))); assert.equal(loops(back, id)[0].by, 'me'); const up = M.transposeClips(p, M.index(p).lanes.get(id).map(c => c.id), 3); assert.equal(loops(M.prepare(up), id)[0].by, 'me');
  const H = hookOf(p), x = five(p, H)[0], r = credited(p, x.project, 'studio'); assert.ok(loops(r, id).every(q => makerOf(q).who === 'studio')); const some = mixed(p, r, new Set()); assert.ok(loops(M.prepare(some), id).length); assert.throws(() => M.checked({ ...p, patterns: p.patterns.map(q => ({ ...q, by: 'somebody' })) })); assert.match(readFileSync(new URL('../../src/store.js', import.meta.url), 'utf8'), /FORMAT = 3/); });
test('a tune that is straightened, loosened, pushed or begun later stays with whoever wrote it, and takes its maker along into another song', () => {
  const [p, id] = hummed(), loose = HUM.map((m, i) => ({ ...m, t: Math.max(m.t + [0.05, -0.06, 0.07][i % 3], 0) })), q0 = loops(p, id)[0], h = M.prepare(M.setNotes(p, q0.id, loose.map((m, i) => ({ ...m, i })))), name = M.index(h).tracks.get(id).name;
  for (const how of [{ tighten: 100 }, { loosen: 30 }, { push: 120 }]) { const r = apply(h, [{ op: 'groove', track: name, ...how }]); assert.ok(!r.failed.length); assert.deepEqual(loops(M.prepare(credited(h, r.project, 'claude')), id).map(k => makerOf(k).who), ['me'], JSON.stringify(how)); }
  const two = credited(p, M.setNotes(p, q0.id, [...HUM, ...HUM.filter(m => m.l > 0.4).map(m => ({ ...m, n: m.n - 4 }))].map((m, i) => ({ ...m, i }))), 'studio'); assert.equal(makerOf(M.index(two).pats.get(q0.id)).who, 'me', 'a second voice was added');
  const s = M.prepare(starter({ style: 'pop' })), t = s.tracks.find(t => ['lead', 'vocal'].includes(t.role)), q = loops(s, t.id)[0], late = credited(s, M.setNotes(s, q.id, q.notes.map(m => ({ ...m, t: m.t + 0.5 })).filter(m => m.t < q.len)), 'me'); assert.deepEqual(makerOf(M.index(late).pats.get(q.id)), { who: 'studio', changed: true });
  for (const [from, track, who] of [[s, t.id, 'studio'], [p, id, 'me']]) { const to = M.prepare(starter({ style: 'house' })), had = new Set(to.patterns.map(k => k.id)), r = credited(to, unpackIn(to, JSON.parse(JSON.stringify(parcel(from, M.index(from).lanes.get(track).slice(0, 1)))), 0)[0], 'me'); assert.deepEqual(r.patterns.filter(k => !had.has(k.id)).map(k => makerOf(k).who), [who]); } });
test('by Claude, by a tool, by a voice', () => { assert.deepEqual(['chat', 'record', 'arrange', 'ghost', 'words'].map(writerOf), ['claude', 'me', 'studio', 'studio', 'studio']); const [p, id] = hummed(), [q, loop] = lay(p, id, HUM.map((m, i) => ({ ...m, t: m.t + (i % 2 ? 0.25 : 0), n: 79 - i % 5 })), 16, 16, 'My tune, bridge'), r = credited(p, q, 'claude').patterns.find(k => k.id === loop); assert.equal(makerOf(r).who, 'claude'); assert.equal(r.name, 'Bridge tune, by Claude'); });
test('Claude is told who wrote what, in one word each', () => { const [p, id] = hummed(), q = M.prepare(credited(p, whole(p), 'studio')); const line = overview(q).split('\n').find(l => l.startsWith('- My tune')); assert.match(line, /tune by the person/); assert.ok(line.length < 700); if (makersOf(q, id).length > 1) assert.match(line, /by the page \(bars/); });
test('a sung chorus has its tune: nobody is offered five for another chorus, and the brain misses no melody there', () => {
  const [p, id] = hummed(), q = whole(p), hooks = facts(q).sections.filter(s => s.hook); assert.ok(hooks.length > 1); const last = hooks.at(-1), quiet = M.prepare({ ...q, clips: q.clips.filter(c => M.index(q).pats.get(c.p).track !== id) }); assert.ok(nextSteps(quiet).some(s => s.id === 'tunes')); const sung = M.prepare(M.addAudio(quiet, { src: 'own:voice', dur: 10, name: 'Recording 1', role: 'vocal', t: last.from })[0]); assert.ok(!nextSteps(sung, { tunes: true }).some(s => s.id === 'tunes')); assert.equal(hookOf(sung).voice, 'Recording 1'); const beside = M.prepare({ ...sung, tracks: sung.tracks.map(t => t.name === 'Recording 1' ? { ...t, role: 'fx', aside: true, name: 'As I sang it' } : t) }); assert.ok(!nextSteps(beside, { tunes: true }).some(s => s.id === 'tunes')); const words = standsOut(beside).map(x => x.text).join(); assert.ok(!words.includes(`melody in ${hooks.at(-1).name}`), words); });
