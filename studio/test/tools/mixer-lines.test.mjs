import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as M from '../../src/model.js';
import * as L from '../../src/mixer/lines.js';
import * as ops from '../../src/ops.js';
import { compile } from '../../src/compile.js';
import { Session, timeline, trackLevels, acts } from '../../src/session.js';
import { fade } from '../../src/mixer/op.js';

const load = w => M.prepare(JSON.parse(fs.readFileSync(new URL(`../../songs/w${w}.json`, import.meta.url)))), one = load('01'), twelve = load('12'); ops.register('fade', fade, '');
const near = (a, b, d = 1e-3) => assert.ok(Math.abs(a - b) <= d, `${a} is not ${b}`);
/** the level a channel really gets at beat b, from the glides that compile() asks for */
const level = (c, track, b) => { let v = 1, from = 1, at = -1, d = 0; for (const l of c.lines.filter(x => x.track === track)) { if (l.t > b) break; const now = d ? from + (v - from) * Math.min((l.t - at) * c.spb / d, 1) : v; from = now; v = l.v; at = l.t; d = l.d; } return d ? from + (v - from) * Math.min((b - at) * c.spb / d, 1) : v; };

test('a song without curves is asked for nothing', () => { for (const p of [one, twelve]) { assert.equal(compile(p).lines, undefined); assert.ok(!acts(compile(p)).some(a => a.line)); } });
test('the glides follow the drawn line, also from the middle, also over jumps', () => {
  const p = L.setLine(L.setLine(one, 'bass', [[16, 1], [32, 0], [40, 0], [40, 1.2]]), 'mix', [[600, 1], [700, 0]]); M.checked(M.pack(p));
  for (const from of [0, 20, 36]) { const c = compile(p, { from }); for (const b of [21, 24, 30, 35, 39.5, 41, 100, 640, 699]) if (b > from) { near(level(c, 'bass', b), L.curve(p, 'bass').at(b), 0.01); near(level(c, 'mix', b), L.curve(p, 'mix').at(b), 0.01); } near(level(c, 'bass', from), L.curve(p, 'bass').at(from), 0.01); }
});
test('fades of blocks: only inside them, silent afterwards until the next block, gone without a trace', () => {
  const cs = one.clips.filter(c => M.trackOf(one, c.id).id === 'bass' && !c.mute).sort((a, b) => a.t - b.t), i = cs.findIndex((c, k) => c.len >= 8 && cs[k + 1] && cs[k + 1].t > c.t + c.len + 1), c = cs[i], n = cs[i + 1], p = M.fadeClips(M.fadeClips(one, [c.id], 'fi', 2), [c.id], 'fo', 4), k = compile(p);
  M.checked(M.pack(p)); near(level(k, 'bass', c.t + 1), 0.5, 0.01); near(level(k, 'bass', c.t + 3), 1); near(level(k, 'bass', c.t + c.len - 2), 0.5, 0.01); near(level(k, 'bass', (c.t + c.len + n.t) / 2), 0); near(level(k, 'bass', n.t), 1, 0.01); assert.equal(k.lines.some(l => l.track !== 'bass'), false);
  assert.ok(M.same(M.fadeClips(M.fadeClips(p, [c.id], 'fi', 0), [c.id], 'fo', 0), one)); assert.match(M.changes(one, p).join(), /fades in over 2 beats/);
  const [cut] = M.splitClips(p, [c.id], c.t + 1), z = compile(cut); for (const b of [0.5, 1.5, 3, c.len - 1]) near(level(z, 'bass', c.t + b), level(k, 'bass', c.t + b), 0.01);
  const far = M.moveClips(p, [c.id], 1); near(level(compile(far), 'bass', c.t + 2), 0.5, 0.01);
});
test('sections that move, come twice or go take the curve along', () => {
  const s = one.sections, a = s[2], p = L.setLine(one, 'bass', [[a.t, 1], [a.t + a.len / 2, 0.3], [a.t + a.len, 1]]), at = (q, b) => q.tracks.find(t => t.id === 'bass').lines ? L.lineAt(L.lineOf(q, 'bass'), b) : 1, mid = a.len / 2;
  const twice = M.repeatSection(p, 2); near(at(twice, a.t + mid), 0.3); near(at(twice, a.t + a.len + mid), 0.3); near(at(twice, a.t + 2 * a.len + 4), 1);
  const gone = M.removeSection(p, 2); assert.equal(gone.tracks.find(t => t.id === 'bass').lines, undefined); const before = M.removeSection(p, 1); near(at(before, a.t - s[1].len + mid), 0.3);
  const moved = M.moveSection(p, 2, 1); near(at(moved, a.t + s[3].len + mid), 0.3); near(at(moved, a.t + 2), 1); assert.ok(M.same(M.repeatSection(one, 2), M.repeatSection(M.prepare(one), 2)));
});
test('mute, fader, effects and meters in the middle of a fade keep its level', () => {
  const p = L.setLine(one, 'bass', [[0, 0.5]]), s = new Session(p), m = timeline(p, compile(p), s).flatMap(x => x[1]), strip = s.lanes.get('bass').chain.strip; near(m.find(x => x[0] === '/s_new' && x[2] === strip).at(m.find(x => x[2] === strip).indexOf('amp') + 1), 0.5 * (one.tracks.find(t => t.id === 'bass').vol ?? 1));
  near(s.level('bass', 0.8)[0].at(-1), 0.4); const q = M.setTrack(p, 'bass', { rack: [{ i: 0, fx: 'reverb', a: { mix: 0.2 } }] }); s.turn(q, { ...trackLevels(q), bass: 0.8 }, 5); near(s.level('bass', 1)[0].at(-1), 0.5); assert.deepEqual(s.bend('bass', null, 0.03)[0].at(-1), 1);
});
test('the operation', () => {
  const go = (...l) => ops.apply(one, l.map(o => ({ op: 'fade', ...o }))), bars = Math.ceil(one.length / one.bar); let r = go({ tracks: 'drums', from: 5, to: 8, start: 0, end: 100 }, { tracks: 'mix', from: bars - 3, to: bars, start: 100, end: 0 }); assert.deepEqual(r.failed, []); const d = L.lineOf(r.project, 'drums'); near(L.lineAt(d, 15.9), 1); near(L.lineAt(d, 24), 0.5); near(L.lineAt(d, 40), 1); near(L.lineAt(L.lineOf(r.project, 'mix'), one.length + 50), 0);
  r = go({ tracks: 'bass', from: 3, to: 2, start: 1, end: 1 }, { tracks: 'bass', remove: true }); assert.equal(r.failed.length, 2);
});
