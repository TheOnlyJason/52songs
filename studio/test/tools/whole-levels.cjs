// The second half of whole-songs.mjs: node test/tools/whole-levels.cjs FOLDER renders every song, measures the loudness of its sections and how long the end rings on, and writes the sheets
const { open } = require('../page.cjs'), fs = require('fs'), path = require('path');
if (process.argv.length < 3) process.exit(0);   // the test run starts every file here
(async () => {
  const dir = path.resolve(process.argv[2]), { sheet } = await import('./whole-songs.mjs'), M = await import('../../src/model.js'), left = fs.readdirSync(dir).filter(f => /^[A-Z]\.json$/.test(f)).map(f => f[0]).sort(), work = async () => {
    for (let c; (c = left.shift());) {
      const raw = JSON.parse(fs.readFileSync(`${dir}/${c}.json`)), t = await open({}); t.page.setDefaultTimeout(400000); await t.page.waitForFunction(() => window.studio?.booted, null, { timeout: 30000 });
      const r = await t.page.evaluate(async raw => {
        const [M, { renderSong }, { loudnessOf }] = await Promise.all(['/model.js', '/render.js', '/doctor/loud.js'].map(f => import(f))), p = M.prepare(M.unpack(raw)), a = await renderSong(p), spb = 60 / p.bpm, cut = (x, from, to) => x.subarray(Math.round(from * spb * a.rate), Math.round(to * spb * a.rate));
        const levels = [...p.sections].sort((x, y) => x.t - y.t).map(s => loudnessOf([cut(a.left, s.t, s.t + s.len), cut(a.right, s.t, s.t + s.len)], a.rate)), end = Math.round(M.lengthOf(p) * spb * a.rate), n = Math.round(a.rate / 20); let last = end; for (let i = end; i + n < a.left.length; i += n) { let e = 0; for (let k = i; k < i + n; k++) e += a.left[k] ** 2 + a.right[k] ** 2; if (e / n > 1e-5) last = i + n; } return { levels, rings: (last - end) / a.rate };
      }, raw); fs.writeFileSync(`${dir}/${c}.md`, sheet(M.prepare(M.unpack(raw)), `Song ${c}`, r.levels, r.rings)); console.log(c, r.levels.map(x => x.toFixed(1)).join(' '), 'rings', r.rings.toFixed(1)); await t.close();
    }
  }; await Promise.all([work(), work(), work()]); process.exit(0);
})().catch(e => { console.log(`FAIL ${e.stack}`); process.exit(1); });
