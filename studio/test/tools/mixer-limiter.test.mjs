// node --test studio/test/tools/mixer-limiter.test.mjs   what the Mixer says about the limiter at the end goes by the average, whoever put it there
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.document = { hidden: false, addEventListener() {}, createElement: () => ({ style: {}, classList: { add() {} }, append() {} }) }; globalThis.window = globalThis; globalThis.addEventListener = () => {}; globalThis.matchMedia = () => ({ matches: false, addEventListener() {} }); globalThis.HTMLElement = class {};
const { limiter } = await import('../../src/mixer/panel.js');
test('the same average gets the same word, however high the highest moment was', () => {
  for (const most of [4, 7, 10]) assert.match(limiter(1, most, { own: 1.5 }), /usual for a loud song/); assert.match(limiter(1, 7, { own: 4 }), /That is a lot/); assert.match(limiter(1, 12, { own: 7 }), /too much/); assert.match(limiter(0, 0), /Everything fits/); assert.match(limiter(1, 7, { over: 1 }), /louder than fits/); assert.match(limiter(0, 2, { over: 0.05 }), /little is usual/);
});
