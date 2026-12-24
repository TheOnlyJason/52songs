// node --test studio/test/tools/arrive.test.mjs   the patience with files that do not come (the browser's part: arrive.cjs, others-arrive.cjs)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Lost, bring, fetched, sorry } from '../../src/arrive.js';
const quick = { quiet: true, waits: [0, 1, 1], stuck: 20, limit: 200 }, good = { ok: true, json: () => 7 }, json = r => r.json(), using = async (answers, how = quick) => { let n = 0; globalThis.fetch = () => answers[Math.min(n++, answers.length - 1)](); return [await fetched('x', json, how).catch(e => e), n]; }, no = () => Promise.reject(new TypeError('Failed to fetch')), yes = async () => good, never = () => new Promise(() => {});
test('lost once or twice: it comes; refused by the server counts as lost, too', async () => { assert.deepEqual(await using([yes]), [7, 1]); assert.deepEqual(await using([no, yes]), [7, 2]); assert.deepEqual(await using([no, async () => ({ ok: false }), yes]), [7, 3]); });
test('no answer: another request beside it, and an end', async () => { assert.deepEqual(await using([never, yes]), [7, 2]); const [e] = await using([never]); assert.ok(e instanceof Lost); });
test('for good: words for a person, and who listens hears of it unless it is quiet', async () => { const told = []; globalThis.dispatchEvent = e => told.push(e.detail); const [e, n] = await using([no]); assert.equal(n, 3); assert.match(e.message, /^This could not be loaded/); assert.equal(told.length, 0); await using([no], { ...quick, quiet: false }); assert.deepEqual(told, ['x']); delete globalThis.dispatchEvent; });
test('a broken module is told, too', () => { const told = []; globalThis.dispatchEvent = e => told.push(e.detail); sorry(new Error('broken')); assert.deepEqual(told, ['broken']); delete globalThis.dispatchEvent; });
test('a module comes once; a broken one says so at once', async () => { assert.equal(await bring('theory.js'), await bring('theory.js')); await assert.rejects(bring('no-such.js', quick), e => !(e instanceof Lost)); });
test('nobody imports after the start without it', () => {
  const src = new URL('../../src/', import.meta.url), found = []; for (const f of fs.readdirSync(src, { recursive: true })) if (f.endsWith('.js') && !/^(arrive|program\/checks|clip\/film)\.js$/.test(f) && /(?<![\w.])import\(/.test(fs.readFileSync(new URL(f, src), 'utf8').replace(/^\s*(\/\/|\*).*$/gm, ''))) found.push(f);
  assert.deepEqual(found.filter(f => !/^(feed|jam)\//.test(f)), []);
});
test('whoever uses it has it, and asks for files that are there', () => {
  const src = new URL('../../src/', import.meta.url), wrong = []; for (const f of fs.readdirSync(src, { recursive: true })) { if (!f.endsWith('.js') || f === 'arrive.js') continue; const text = fs.readFileSync(new URL(f, src), 'utf8'), asked = [...text.matchAll(/(?<![\w.])bring\('([\w/-]+\.js)'/g)].map(m => m[1]); if (asked.length && !/^import \{[^}]*\bbring\b[^}]*\} from '[./]+arrive\.js';/m.test(text)) wrong.push(`${f}: no import`); for (const a of asked) if (!a.startsWith('vendor/') && !fs.existsSync(new URL(a, src))) wrong.push(`${f}: ${a}`); }
  assert.deepEqual(wrong, []);
});
