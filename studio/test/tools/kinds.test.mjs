import test from 'node:test'; import assert from 'node:assert/strict';
import * as M from '../../src/model.js'; import { build } from '../../src/rack/styles.js'; import { calledKind, setKind } from '../../src/brain/corrections.js'; import { facts } from '../../src/brain/facts.js'; import { sized } from '../../src/sized.js';
const one = M.prepare(build({ style: 'trap', week: 'oabcdefg' })), names = p => p.sections.map(s => s.name).join(', '), again = (p, i) => M.prepare(M.counted(M.repeatSection(p, i), p.sections[i].name)), kind = (p, i, k, word) => M.prepare(calledKind(p, i, k, word));
test('copies count in the order in which they stand, and what is said gives the name, the colour and the hook', () => {
  let p = again(again(again({ ...one, sections: one.sections.map(s => ({ ...s, name: 'Part 1' })) }, 0), 0), 1); assert.equal(names(p), 'Part 1, Part 2, Part 3, Part 4'); p = kind(p, 1, 'verse'); assert.equal(names(p), 'Part 1, Verse, Part 2, Part 3'); p = kind(p, 2, 'hook', 'Drop'); assert.equal(names(p), 'Part 1, Verse, Drop, Part 2'); assert.deepEqual([p.sections[2].hook, facts(p).sections[2].kind], [true, 'hook']); assert.match(sized(p), /, one drop$/);
  p = again(p, 1); assert.equal(names(p), 'Part 1, Verse 1, Verse 2, Drop, Part 2'); p = kind(p, 3, 'bridge'); assert.equal(p.sections[3].name, 'Bridge'); assert.ok(!p.sections[3].hook);
});
test('a part that somebody has named keeps its name; a finished song keeps its own', () => {
  const mine = { ...one, sections: one.sections.map(s => ({ ...s, name: 'Kitchen' })) }; let p = kind(mine, 0, 'hook'); assert.equal(names(p), 'Kitchen'); assert.ok(p.sections[0].hook); p = again(again(p, 0), 0); assert.equal(names(p), 'Kitchen, Kitchen (2), Kitchen (3)');
  const week = { ...one, week: '01' }; assert.deepEqual(calledKind(week, 0, 'intro').sections, setKind(week, 0, 'intro').sections);
});
test('a copy of a copy is what the person said of that copy, not what the first of them all is', () => {
  let p = kind(again(kind({ ...one, sections: one.sections.map(s => ({ ...s, name: 'Part 1' })) }, 0, 'intro'), 0), 1, 'hook', 'Drop'); p = again(again(p, 1), 1); assert.equal(names(p), 'Intro 1, Drop 1, Drop 2, Drop 3'); assert.deepEqual(facts(p).sections.map(s => s.kind), ['intro', 'hook', 'hook', 'hook']); assert.match(sized(p), /, three drops$/);
});
