import test from 'node:test';
import assert from 'node:assert/strict';
import { Engine } from '../../src/engine.js';

test('the recordings of a kit that a song needs go to the engine together, each once', async () => {
  const e = Object.assign(Object.create(Engine.prototype), { pending: new Map(), zones: new Map(), bufs: {} }); let busy = 0, most = 0, sent = 0; const keys = Array.from({ length: 40 }, (_, i) => `kit@${i}`);
  for (const k of keys) e.pending.set(k, async () => { sent++; most = Math.max(most, ++busy); await new Promise(r => setTimeout(r, 5)); busy--; e.bufs[k] = 1; e.pending.delete(k); });
  await Promise.all([e.batch('kit', keys), e.batch('kit', keys.slice(0, 5))]); assert.equal(most, 40); assert.equal(sent, 40); assert.equal(e.pending.size, 0);
});
