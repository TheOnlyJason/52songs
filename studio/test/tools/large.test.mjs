import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path';
const src = new URL('../../src/', import.meta.url).pathname, sheets = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? sheets(path.join(d, e.name)) : /\.css$/.test(e.name) ? [path.join(d, e.name)] : []);
test('no style counts in vh or vw itself: on a large screen the page is enlarged and they would be too much. calc(40 * var(--vh)) is the same everywhere', () => {
  const bad = sheets(src).flatMap(f => fs.readFileSync(f, 'utf8').split('\n').filter(l => !/--vh: 1vh/.test(l)).flatMap(l => l.match(/[^;{]*[\d.]d?v[hw]\b[^;}]*/g) || []).map(l => `${path.relative(src, f)}: ${l.trim()}`)); assert.deepEqual(bad, []);
});
