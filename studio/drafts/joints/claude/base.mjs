// everything that Claude's operations need, in Node: all operations with their real help lines
import fs from 'node:fs';
export const S = '/tmp/claude-0/s/704629355729/scratchpad/online/studio/src/';
globalThis.addEventListener ??= () => {}; globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} }); globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const fakeEl = () => new Proxy(function () {}, { get: (t, k) => k === 'style' ? {} : k === Symbol.toPrimitive ? () => '' : k === 'classList' ? { add() {}, remove() {}, toggle() {} } : fakeEl(), apply: () => fakeEl(), set: () => true });
globalThis.document ??= { querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, createElement: () => fakeEl(), addEventListener() {}, body: fakeEl(), head: fakeEl(), documentElement: fakeEl() };
export const M = await import(S + 'model.js');
export const ops = await import(S + 'ops.js');
export const sounds = await import(S + 'sounds/index.js');
sounds.load(JSON.parse(fs.readFileSync(S + 'sounds/library.json')));
await import(S + 'tune/ops.js');
(await import(S + 'arrange/op.js')).install();
const mixer = await import(S + 'mixer/index.js');
try { mixer.install({ on() {}, adds: { find: [] }, shell: { desk() {} }, views: { song: { layers: [], on() {} } }, model: { on() {} }, player: { on() {} } }); } catch (e) { if (!ops.HELP.effect) console.log('mixer', e.message); }
export const digest = await import(S + 'chat/digest.js');
export const prompt = await import(S + 'chat/prompt.js');
export const plain = await import(S + 'chat/plain.js');
export const named = await import(S + 'chat/named.js');
export const deed = await import(S + 'chat/deed.js');
export const score = await import(S + 'score.js');
export const turn = await import(S + 'chat/turn.js');
export const load = w => M.prepare(JSON.parse(fs.readFileSync(`${S}../songs/w${w}.json`)));
export const compile = await import(S + 'compile.js');
export const { HELP, OPS, apply } = ops;
