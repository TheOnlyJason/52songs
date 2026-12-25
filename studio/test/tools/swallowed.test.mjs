import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const at = new URL('../../src/', import.meta.url), files = readdirSync(at, { recursive: true }).filter(f => f.endsWith('.js')), CODE = /\) \{|=> |; \w+\(|await \w|\.then\(|\}\)|;\s*$/;
export const swallowed = line => { const m = /\s\/\/ (.*)$/.exec(line); return m && CODE.test(m[1]) && !/'[^']*\/\/|"[^"]*\/\//.test(line.slice(0, m.index + 3)) ? m[1] : null; };
// The lines here are long: a comment put into the middle of one takes everything behind it along, and nothing else tells
test('no comment swallows the rest of its line', () => {
  assert.ok(swallowed("  store.came = key;   // known only later if (fresh) await bring('start.js');")); assert.equal(swallowed('  const a = 1;   // why it is one'), null);
  assert.deepEqual(files.flatMap(f => readFileSync(new URL(f, at), 'utf8').split('\n').flatMap((l, i) => swallowed(l) ? [`${f}:${i + 1} ${swallowed(l).slice(0, 80)}`] : [])), []);
});
test('nor in the tools that make the sounds and the songs', () => {
  const root = new URL('../../../', import.meta.url), tools = readdirSync(new URL('tools/', root), { recursive: true }).filter(f => /\.(py|rb)$/.test(f)).map(f => `tools/${f}`), taken = line => /\S\s+# .*?; ((?:\w[\w., \[\]]* [-+*/]?= |\w[\w.]*\(|(?:return|for|if|while|raise|puts) ).*)$/.exec(line)?.[1] ?? null;
  assert.match(taken('    tries = arange(0, per, 0.1)   # a loop of a few waves keeps its length; best = min(tries); b = b + best'), /^best = /); assert.equal(taken('    a = 1   # why it is one; and no more'), null); assert.ok(tools.length > 10);
  assert.deepEqual(tools.flatMap(f => readFileSync(new URL(f, root), 'utf8').split('\n').flatMap((l, i) => taken(l) ? [`${f}:${i + 1} ${taken(l).slice(0, 80)}`] : [])), []);
});
