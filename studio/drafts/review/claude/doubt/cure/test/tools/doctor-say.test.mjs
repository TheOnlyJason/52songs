import test from 'node:test';
import assert from 'node:assert/strict';
import { against, byHand, inFull, spoken } from '../../src/doctor/say.js';

test('plain words first, the number behind', () => {
  assert.deepEqual(spoken('Turn Pluck up 8.5 dB'), { text: 'Turn Pluck up a lot', size: '8.5 dB' }); assert.equal(inFull('Turn Bass down 4 dB in Verse 1, and take 2 dB out of Guitars around 290 Hz'), 'Turn Bass down clearly in Verse 1, and take a little out of Guitars around 290 Hz (4 dB, 2 dB)');
  assert.equal(inFull('Bass: 6 dB quieter for a moment at every kick'), 'Bass: clearly quieter for a moment at every kick (6 dB)'); assert.equal(inFull('Give Lead 3 dB more above 4 kHz'), 'Give Lead clearly more above 4 kHz (3 dB)'); assert.equal(inFull('Cut Drums below 35 Hz'), 'Cut Drums below 35 Hz');
});
test('what was turned down by hand is a decision, what a tool did is not', () => {
  const p = v => ({ tracks: [{ id: 'pluck', vol: v }, { id: 'bass' }] }), a = p(1), b = p(0.3), c = p(0.2); assert.ok(byHand({ past: [{ project: a }], project: b }).get('pluck') < -10); assert.equal(byHand({ past: [{ project: a, take: 5 }], project: b }).size, 0); assert.ok(Math.abs(byHand({ past: [{ project: a, take: 5 }, { project: b }], project: c }).get('pluck') + 3.5) < 0.1);
  const hand = byHand({ past: [{ project: a }], project: b }); assert.deepEqual(against({ kind: 'lost', tracks: ['pluck'] }, hand), { id: 'pluck', way: 'quiet' }); assert.equal(against({ kind: 'lost', tracks: ['bass'] }, hand), null); assert.equal(against({ kind: 'mud', tracks: ['pluck'] }, hand), null);
});
