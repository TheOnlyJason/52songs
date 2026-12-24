import test from 'node:test'; import assert from 'node:assert/strict';
import { Flow } from '../../src/flow.js'; import { phoneCall } from '../../src/record/headset.js';
const own = { id: '2', name: 'MacBook Pro Microphone (Built-in)', group: 'b' }, devices = [{ id: 'default', name: 'Default - AirPods Pro (Bluetooth)', group: 'a' }, { id: '1', name: 'AirPods Pro (Bluetooth)', group: 'a' }, own];
test('headphones whose microphone is on are known by their name, by their group or by their rate', () => {
  assert.equal(phoneCall({ label: devices[0].name, device: 'default', devices }).own, own); assert.equal(phoneCall({ label: 'Default', settings: { groupId: 'a' }, device: 'default', devices }).own, own);
  assert.equal(phoneCall({ label: 'Headset', settings: { sampleRate: 16000 }, device: 'x', devices: [] }).own, null); assert.equal(phoneCall({ label: own.name, settings: { sampleRate: 48000, groupId: 'b' }, device: '2', devices }), null); assert.equal(phoneCall({ label: 'Scarlett 2i2 USB', settings: { sampleRate: 192000 }, device: '9', devices }), null);
});
test('a headset on a cable is no telephone', () => { for (const label of ['Headset (Logitech USB Headset)', 'USB Headset (0b0e:0305)']) assert.equal(phoneCall({ label, settings: { sampleRate: 16000 } }), null, label); assert.ok(phoneCall({ label: 'Headset (WH-1000XM4 Hands-Free AG Audio)' })); });
test('while the sound stands still it never seems to run again, however even the timer is, and the whole gap is told', t => {
  let clock = 0; t.mock.method(performance, 'now', () => clock); for (const step of [36, 39, 40, 44, 1000]) for (const buffer of [3, 23, 100, 300]) { const f = new Flow(), ctx = { currentTime: 0 }, told = []; let ran = 0; for (let k = 0; k < 40000; k += step) { clock += step; if (k < 5000 || k >= 17500) ran += step; ctx.currentTime = Math.floor(ran / buffer) * buffer / 1000; const r = f.look(ctx, clock / 1000); if (r?.back) told.push([k, r.back]); } assert.equal(told.length, 1, `${step} ${buffer}`); assert.ok(told[0][0] >= 17500 && Math.abs(told[0][1] - 12.5) < 1.1, `${step} ${buffer} ${told}`); }
});
test('the sound stands still: noticed, held, and told once when it runs again', t => {
  let clock = 0; t.mock.method(performance, 'now', () => clock); const f = new Flow(), ctx = { currentTime: 0 }, go = (ms, runs, step = 40) => { const l = []; for (let k = 0; k < ms; k += step) { clock += step; if (runs) ctx.currentTime += step / 1000; l.push(f.look(ctx, 1000 + clock / 1000)); } return l; };
  assert.ok(go(2000, true).every(x => x === null)); assert.ok(go(300, false).every(x => x === null), 'a dropout is left to the engine'); assert.ok(go(1500, true).every(x => x === null));
  const still = go(2000, false); assert.ok(still.at(-1).held && Math.abs(still.at(-1).lost - 2) < 0.05); const back = go(1000, true).filter(Boolean), told = back.filter(x => x.back); assert.equal(told.length, 1); assert.ok(Math.abs(told[0].back - 2) < 0.1);
  clock += 60000; const woke = go(400, true); assert.ok(woke[0].held); assert.ok(Math.abs(woke.find(x => x?.back).back - 60) < 0.1, 'asleep, with no look in between');
});
