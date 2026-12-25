import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as M from '../../src/model.js';
import * as F from '../../src/mixer/effects.js';
import { Session } from '../../src/session.js';
import { Relief, able, edgeOf } from '../../src/mixer/relief.js';

globalThis.document ??= { hidden: false }; let p = M.prepare(JSON.parse(readFileSync(new URL('../../songs/w01.json', import.meta.url)))); for (const [id, l] of [['bass', ['chorus', 'autotune']], ['pad', ['reverb', 'delay']], ['mix', ['phaser', 'limiter']]]) for (const e of l) [p] = F.addEffect(p, id, F.effectNamed(e));
test('what can rest: the dearest first, nothing that makes it another song', () => { assert.deepEqual(able(p).map(x => x.key), ['bass/0', 'pad/0', 'mix/0', 'pad/1']); assert.deepEqual(able(M.setTrack(p, 'pad', { mute: true })).map(x => x.key), ['bass/0', 'mix/0']); });
test('an effect that rests is a wire in its place, and comes back with the settings it has by then', () => {
  const s = new Session(p); s.open(); const u = s.lanes.get('bass').chain.units[0], id = u.id, [m, ...rest] = s.relieve(new Set(['bass/0'])); assert.equal(rest.length, 0); assert.deepEqual([m[1], m[3], m[4]], ['sonic-pi-basic_mixer', 4, id]); assert.ok(s.lanes.get('bass').chain.nodes.includes(m[2])); assert.deepEqual(s.relieve(new Set(['bass/0'])), []);
  const q = F.setEffect(p, 'bass', 0, { mix: 0.77 }); s.turn(q, {}, 5); const [back] = s.relieve(new Set()); assert.match(back[1], /chorus/); assert.equal(back[back.indexOf('mix') + 1], 0.77); assert.ok(!s.open.spare && !new Session(p).spare);
});
test('it notices, takes half, then all, says it once, and tries again later and later', () => {
  let now = 0, n = 0, on, change; const said = [], asked = [], app = { project: p, on: f => { change = f; }, say: t => said.push(t), player: { playing: true, ctx: { playbackStats: { get underrunEvents() { return n; } } }, on: f => { on = f; }, relieve: l => asked.push(l.length) } }, r = new Relief(app, () => now), go = (secs, drops = 0) => { for (let i = 0; i < secs; i++) { now += 1000; n += drops; r.look(); } };
  on('play'); clearInterval(r.timer); go(2, 5); assert.deepEqual(asked, []); go(30); go(1, 9); go(8); assert.deepEqual(asked, [], 'a single slip is nothing'); go(2, 2); assert.deepEqual(asked, [2]); assert.equal(said.length, 1); assert.match(said[0], /chorus on Bass and 1 more rest for now/i);
  go(5, 2); assert.deepEqual(asked, [2, 4]); assert.equal(said.length, 1); go(24); assert.deepEqual(asked, [2, 4, 0], 'back when it was quiet'); go(6, 2); assert.deepEqual(asked, [2, 4, 0, 4], 'straight to what had helped'); assert.match(said.at(-1), /Mute some/, 'all rest and it is not enough'); go(40); assert.equal(asked.length, 4, 'it waits longer now'); go(25); assert.equal(asked.at(-1), 0);
  app.project = M.prepare(JSON.parse(readFileSync(new URL('../../songs/w12.json', import.meta.url)))); change(new Set(['week'])); said.length = 0; go(3); go(4, 3); go(5, 3); assert.equal(said.filter(t => /Mute some/.test(t)).length, 1);
});
test('a delay takes the memory its time needs, and gets another chain when it needs more', () => {
  const room = time => { const [q] = F.addEffect(p, 'drums', F.effectNamed('delay'), { time }), s = new Session(q); s.open(); return [s, q, s.lanes.get('drums').chain.units[0]]; }, secs = 60 / p.bpm; for (const time of [0.125, 0.5, 1.5, 4]) { const [, , u] = room(time); assert.ok(u.a.max_delay >= Math.min(time * secs, 3) && u.a.max_delay < Math.max(2.1 * time * secs, 0.2), `${time}: ${u.a.max_delay}`); }
  const [s, q, u] = room(0.5), i = q.tracks.find(t => t.id === 'drums').rack[0].i; s.turn(F.setEffect(q, 'drums', i, { mix: 0.5 }), {}, 5); assert.equal(s.lanes.get('drums').chain.units[0].id, u.id); s.turn(F.setEffect(q, 'drums', i, { time: 4 }), {}, 6); assert.notEqual(s.lanes.get('drums').chain.units[0].id, u.id);
});
test('the gauge tells before anything is heard: first what nobody hears, without a word, the reverb last', () => {
  let now = 0, load = 0.2, n = 0, on; const said = [], did = [], app = { project: M.setTrack(M.setTrack(p, 'pad', { mute: true }), 'bass', { send: 0.3 }), on: () => {}, say: t => said.push(t), player: { playing: true, ctx: { baseLatency: 0.023, playbackStats: { get underrunEvents() { return n; } } }, engine: { get load() { return load; } }, on: f => { on = f; }, relieve: l => did.push(l), spares: v => did.push(v) } }, r = new Relief(app, () => now), go = (secs, drops = 0) => { for (let i = 0; i < secs; i++) { now += 1000; n += drops; r.look(); } };
  on('play'); clearInterval(r.timer); go(30); load = 0.7; go(5); assert.deepEqual(did, []); load = 0.8; go(1); load = 0.5; go(3); assert.deepEqual(did, [], 'one look is not enough'); load = 0.8; go(2); assert.deepEqual(did.splice(0), [true, ['pad/0', 'pad/1']]); assert.deepEqual(said, [], 'nobody hears that');
  go(20); assert.deepEqual(did, [], 'what is heard stays as long as nothing is dropped'); load = 0.9; go(2); assert.deepEqual(did.splice(0), [true, ['pad/0', 'pad/1', 'bass/0']]); assert.equal(said.length, 1); go(2); assert.deepEqual(did.splice(0).at(-1), ['pad/0', 'pad/1', 'bass/0', 'mix/0']); go(2); assert.equal(did.splice(0).at(-1).at(-1), '~room'); go(9); assert.equal(said.length, 1, 'no word while nothing is dropped'); go(9, 2); assert.match(said.at(-1), /Mute some/);
  load = 0.6; go(60); assert.deepEqual(did, [], 'not back while it is nearly too much'); load = 0.3; go(70); assert.deepEqual(did.splice(0, 2), [false, []]);
  r.level = r.tried = 0; app.player.ctx.baseLatency = 0.005; on('jump'); load = 0.4; go(8); assert.equal(r.level, 1, 'short blocks: earlier, but only what nobody hears'); go(4, 1); assert.equal(r.level, 2); assert.deepEqual([edgeOf(0.023), edgeOf(0.0107), edgeOf(0.0029), edgeOf(undefined)], [0.75, 0.45, 0.35, 0.75]);
});
