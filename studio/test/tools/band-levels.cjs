// Measures the instruments of the other bands of a style (src/fresh/bands.js) against the same part of the band it was mixed with, and writes src/fresh/band-levels.js. Run it after a change to a band or a sound: node test/tools/band-levels.cjs all, or the styles. Without a word it does nothing, for the test run starts every file here
const { open } = require('../page.cjs'), fs = require('fs'), FILE = `${__dirname}/../../src/fresh/band-levels.js`;
if (process.argv.length < 3) process.exit(0);
(async () => {
  const { BANDS } = await import('../../src/fresh/bands.js'), only = process.argv.slice(2).filter(a => a !== 'all'), ids = Object.keys(BANDS).filter(id => !only.length || only.includes(id)), out = JSON.parse(fs.readFileSync(FILE, 'utf8').replace(/^[^{]*/, '').replace(/;\s*$/, ''));
  for (const id of ids) {
    const t = await open({}); await t.page.waitForFunction(() => window.studio?.booted, null, { timeout: 20000 }); t.page.setDefaultTimeout(300000);
    out[id] = await t.page.evaluate(async id => {
      const [{ build, styleOf }, { fresh }, { BANDS }, { renderParts }, { loudnessOf }] = await Promise.all(['rack/styles.js', 'fresh/index.js', 'fresh/bands.js', 'render.js', 'doctor/loud.js'].map(f => import(`/${f}`))), style = styleOf(id), mean = l => l.reduce((a, b) => a + b, 0) / l.length, heard = async (band, plain) => {
        const sums = {}, roles = {}; for (const seed of [11, 222, 3333]) { const own = fresh(style, seed, { band }), p = build({ style: id, own: plain ? { ...own, gain: undefined } : own }), r = await renderParts(p, { from: 0, to: p.length }); for (const k of p.tracks) { const l = loudnessOf(r.tracks[k.id], r.rate); if (!Number.isFinite(l) || l < -60) continue; (sums[k.name] ||= []).push(l); roles[k.name] = k.role; } } return Object.entries(sums).map(([name, l]) => ({ name, role: roles[name], l: mean(l) }));
      };
      // where the usual band has no such part: this much quieter than its tune
      const usual = await heard(null), at = role => usual.find(x => x.role === role)?.l, tune = at('lead'), NONE = { chords: 4, keys: 7, pad: 8, backing: 8, bass: 0 }, want = role => at(role) ?? tune - NONE[role], table = {};
      for (const b of BANDS[id]) table[b.id] = Object.fromEntries((await heard(b.id, true)).map(x => [x.name, +Math.min(10 ** ((want(x.role) - x.l) / 20), 4).toFixed(2)])); return table;
    }, id); console.log(id, JSON.stringify(out[id])); await t.close(); fs.writeFileSync(FILE, `// measured by test/tools/band-levels.cjs: the factor that makes an instrument as loud as the same part of the band the style was mixed with\nexport const BAND_LEVELS = ${JSON.stringify(out, null, 1).replace(/\n {3,}/g, ' ').replace(/\n {2}\}/g, ' }')};\n`);
  } process.exit(0);
})().catch(e => { console.log(`FAIL ${e.stack}`); process.exit(1); });
