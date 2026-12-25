import test from 'node:test'; import assert from 'node:assert/strict'; import { Partner } from '../../src/partner.js';
/** a partner with a clock that only moves when it is told to */
const start = (more = {}) => { const w = { t: 0, jobs: [], quiet: '', song: 'a', line: [], kept: [] }; const p = new Partner({ now: () => w.t, later: (f, ms) => { const j = { at: w.t + ms, f }; w.jobs.push(j); return j; }, cancel: j => { w.jobs = w.jobs.filter(x => x !== j); }, silent: () => w.quiet, song: () => w.song, store: { get: () => w.kept, set: l => { w.kept = l; } }, draw: v => w.line.push(v?.text ?? ''), ...more }); w.go = ms => { const end = w.t + ms; for (;;) { const j = w.jobs.filter(x => x.at <= end).sort((a, b) => a.at - b.at)[0]; if (!j) break; w.jobs = w.jobs.filter(x => x !== j); w.t = Math.max(j.at, w.t); j.f(); } w.t = end; }; w.is = () => p.shown ? p.words(p.shown) : ''; return [p, w]; };
const yes = { label: 'Yes', run: () => 'done' }, no = { label: 'Not now', no: true };
test('the order: what is lost, what came of it, the question, the next step, a hint; a lower one waits and comes back', () => {
  const [p, w] = start(); p.say({ text: 'hint', weight: 5 }); assert.equal(w.is(), 'hint'); p.say({ text: 'next', weight: 4 }); assert.equal(w.is(), 'next'); const q = p.say({ text: 'question', weight: 3, buttons: [yes, no] }); p.say({ text: 'done', weight: 2 }); assert.equal(w.is(), 'done'); const l = p.say({ text: 'lost', weight: 1 }); assert.equal(w.is(), 'lost'); w.go(1000); l.take(); assert.equal(w.is(), 'done'); w.go(5000); assert.equal(w.is(), 'question'); q.take(); assert.equal(w.is(), 'next'); assert.ok(w.line.every(x => typeof x === 'string'));
});
test('an answer stands as long as reading takes, and only the last one; one with a button longer', () => {
  const [p, w] = start(), why = []; p.say({ text: 'One', gone: x => why.push(x) }); p.say({ text: 'Two', gone: x => why.push(x) }); assert.equal(w.is(), 'Two'); w.go(2700); assert.equal(w.is(), ''); assert.deepEqual(why, ['replaced', 'time']); p.say({ text: 'Moved', buttons: [{ label: 'Undo' }] }); w.go(8900); assert.equal(w.is(), 'Moved'); w.go(200); assert.equal(w.is(), '');
});
test('time runs only while it stands there', () => { const [p, w] = start(); p.say({ text: 'answer', until: 4000 }); w.go(2000); const l = p.say({ text: 'lost', weight: 1 }); w.go(3000); l.take(); assert.equal(w.is(), 'answer'); w.go(1900); assert.equal(w.is(), 'answer'); w.go(200); assert.equal(w.is(), ''); });
test('while somebody records only what is about to be lost is said, and nothing old comes afterwards', () => {
  const [p, w] = start(); p.say({ text: 'next', weight: 4 }); w.quiet = 'all'; w.go(1); p.settle(); assert.equal(w.is(), ''); p.say({ text: 'answer' }); assert.equal(w.is(), ''); p.say({ text: 'The microphone is gone', weight: 1, until: 3000 }); assert.equal(w.is(), 'The microphone is gone'); w.go(20000); w.quiet = ''; w.go(300); assert.equal(w.is(), 'next');
});
test('what comes of a press is said even then', () => { let hand = true; const [p, w] = start({ asked: () => hand }); w.quiet = 'all'; p.say({ text: 'Stop the recording first' }); assert.equal(w.is(), 'Stop the recording first'); hand = false; p.say({ text: 'The file has arrived' }); assert.equal(w.is(), ''); });
test('while they write or have just pressed nothing new appears, only the answer to the press', () => {
  const [p, w] = start(); const n = p.say({ text: 'next', weight: 4 }); w.quiet = 'still'; p.say({ text: 'question', weight: 3 }); assert.equal(w.is(), 'next'); p.say({ text: 'answer' }); assert.equal(w.is(), 'answer'); w.go(5000); assert.equal(w.is(), ''); w.quiet = ''; w.go(300); assert.equal(w.is(), 'question'); n.take();
});
test('what was passed over is not said again: a step in this song, a hint ever', () => {
  const [p, w] = start(), step = () => p.say({ id: 'mix', text: 'Mix it?', weight: 4, buttons: [yes, no] }); step(); p.press(1); assert.equal(w.is(), ''); assert.ok(step().over); w.song = 'b'; step(); assert.equal(w.is(), 'Mix it?'); p.press(0);
  p.say({ id: 'install', text: 'A program?', weight: 5 }); w.go(20000); assert.deepEqual(w.kept, ['install']); assert.ok(p.say({ id: 'install', text: 'A program?', weight: 5 }).over); const [q] = start({ store: { get: () => ['install'], set() {} } }); assert.ok(q.say({ id: 'install', text: 'A program?', weight: 5 }).over);
});
test('a hint waits for a next step, but not for ever, and the step comes back', () => { const [p, w] = start(); p.say({ text: 'next', weight: 4 }); p.say({ id: 'install', text: 'hint', weight: 5, until: 5000 }); w.go(40000); assert.equal(w.is(), 'next'); w.go(6500); assert.equal(w.is(), 'hint'); w.go(6000); assert.equal(w.is(), 'next'); });
test('the same matter is said once, in its newest words', () => { const [p, w] = start(); p.say({ id: 'mic', text: 'old', weight: 1 }); p.say({ id: 'mic', text: 'new', weight: 1 }); assert.equal(p.items.length, 1); assert.equal(w.is(), 'new'); });
test('until: an edit, another song, something that is no longer true', () => {
  const [p, w] = start(); p.say({ text: 'Moved', buttons: [{ label: 'Undo' }], until: 'change' }); p.changed(); assert.equal(w.is(), ''); p.say({ text: 'question', weight: 3 }); p.opened(); assert.equal(w.is(), ''); let on = true; p.say({ text: 'offline', weight: 1, until: () => on }); on = false; w.go(1100); assert.equal(w.is(), '');
});
test('the memory: twelve sentences with what was pressed; one that was never seen is not in it', () => {
  const [p, w] = start(); for (let k = 0; k < 15; k++) p.say({ text: `n${k}` }); assert.equal(p.told().length, 12); p.say({ text: 'question', weight: 3, buttons: [yes, no], from: 'ear' }); assert.equal(p.told().length, 12); assert.ok(!p.told().some(x => x.said === 'question')); w.go(4000); assert.deepEqual(p.told().at(-1), { said: 'question', from: 'ear', buttons: ['Yes', 'Not now'], answer: 'stands there now' }); assert.equal(p.press(0), 'done'); assert.equal(p.told().at(-1).answer, 'Yes');
});
test('"yes" and "no" answer a question, never an answer; the word on a button always counts', () => {
  const [p, w] = start(), did = []; p.say({ text: 'Softer?', weight: 3, buttons: [{ label: 'Yes', run: () => did.push('yes') }, no] }); assert.ok(!p.answer('yes, but later')); assert.ok(p.answer('Yes!')); p.say({ text: 'Deleted', buttons: [{ label: 'Undo', run: () => did.push('undo') }] }); assert.ok(!p.answer('yes')); assert.ok(p.answer('undo')); assert.deepEqual(did, ['yes', 'undo']); assert.ok(!p.answer('yes')); assert.equal(w.is(), '');
});
test('a sentence said from inside a button or an end finds its place; more than three buttons are refused', () => {
  const [p, w] = start(); p.say({ text: 'a', weight: 3, buttons: [{ label: 'Go', run: () => p.say({ text: 'b' }) }], gone: () => p.say({ text: 'c', weight: 4 }) }); p.press(0); assert.equal(w.is(), 'b'); w.go(3000); assert.equal(w.is(), 'c'); assert.throws(() => p.say({ text: 'x', buttons: [yes, yes, yes, yes] }), /three/);
});
