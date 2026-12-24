// Joins every script of the built page with those that only it uses: a page may have 512 files at most, and each of them is a request.
//   node tools/studio_join.mjs studio/dist studio/.cache/esbuild
// A script stays a file of its own when something finds it by its address: import(), bring() of arrive.js, a worker, the list of the tools, a test.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const [DIST, ESBUILD] = process.argv.slice(2).map(d => path.resolve(d)), { build, stop } = createRequire(import.meta.url)(path.join(ESBUILD, 'lib/main.js'));
const walk = (dir, keep) => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? keep(e.name) ? walk(path.join(dir, e.name), keep) : [] : [path.join(dir, e.name)]);
const scripts = walk(DIST, d => d !== 'vendor').filter(f => f.endsWith('.js')), text = new Map(scripts.map(f => [f, fs.readFileSync(f, 'utf8')])), known = new Set(scripts);
const SOME = /import\(\s*`[^`]*\$\{/, alone = new Set(), importers = new Map(scripts.map(f => [f, new Set()]));

// tools.js imports every tool by a name put together at run time: the joiner would take all of them into it
const plain = scripts.filter(f => !SOME.test(text.get(f))); for (const f of scripts) if (!plain.includes(f)) { alone.add(f); for (const [, , to] of text.get(f).matchAll(/^\s*(?:import|export)\b[^;'"]*?(['"])(\.[^'"]+)\1/gm)) importers.get(path.resolve(path.dirname(f), to))?.add(f); }
const outside = { name: 'outside', setup(b) { b.onResolve({ filter: /.*/ }, a => a.kind === 'entry-point' ? { path: a.path } : { path: path.resolve(a.resolveDir, a.path), external: true }); } };
const { metafile } = await build({ entryPoints: plain, bundle: true, format: 'esm', write: false, metafile: true, outdir: DIST, absWorkingDir: DIST, plugins: [outside], logLevel: 'error' });
for (const [name, { imports }] of Object.entries(metafile.inputs)) for (const { path: to, kind } of imports) { if (!known.has(to)) continue; if (kind === 'import-statement') importers.get(to).add(path.resolve(DIST, name)); else alone.add(to); }

const tests = walk(path.resolve(DIST, '../test'), d => d !== 'out' && d !== 'node_modules').filter(f => /\.[cm]?js$/.test(f)).map(f => fs.readFileSync(f, 'utf8')).join('\n');
for (const [, , to] of tests.matchAll(/import\(\s*(['"`])\.?\/?([\w/-]+\.js)\1/g)) alone.add(path.join(DIST, to));
for (const f of scripts) { if (!importers.get(f).size || text.get(f).includes('import.meta') || path.basename(f) === 'index.js') alone.add(f); for (const [, , to] of text.get(f).matchAll(/new URL\(\s*(['"`])([^'"`]+\.js)\1/g)) alone.add(path.resolve(path.dirname(f), to)); for (const [, , to] of text.get(f).matchAll(/\bbring\(\s*(['"`])([\w/-]+\.js)\1/g)) alone.add(path.join(DIST, to)); }

const home = new Map(scripts.map(f => [f, f])); for (let moved = true; moved;) {
  moved = false; for (const f of scripts) { if (alone.has(f) || home.get(f) !== f) continue; const users = new Set([...importers.get(f)].map(g => home.get(g))); users.delete(f); const [to] = users; if (users.size !== 1 || SOME.test(text.get(to))) continue; for (const [g, h] of home) if (h === f) home.set(g, to); moved = true; }
}
const groups = Map.groupBy(scripts, f => home.get(f)), made = await Promise.all([...groups].filter(([, l]) => l.length > 1).map(async ([to, l]) => {
  const here = new Set(l), near = p => { const r = path.relative(path.dirname(to), p); return r.startsWith('.') ? r : `./${r}`; };
  const inside = { name: 'inside', setup(b) { b.onResolve({ filter: /.*/ }, a => { if (a.kind === 'entry-point') return { path: a.path }; const p = path.resolve(a.resolveDir, a.path); return here.has(p) ? { path: p } : { path: near(p), external: true }; }); } };
  const { outputFiles: [out] } = await build({ entryPoints: [to], bundle: true, format: 'esm', charset: 'utf8', write: false, outdir: DIST, absWorkingDir: DIST, plugins: [inside], logLevel: 'error' }); return [to, out.text];
}));
for (const [to, code] of made) fs.writeFileSync(to, code); for (const f of scripts) if (home.get(f) !== f) fs.unlinkSync(f);
console.log(`${scripts.length} scripts in ${groups.size} files`); await stop();
