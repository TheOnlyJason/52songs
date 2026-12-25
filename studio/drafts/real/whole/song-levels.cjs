// how loud everybody is in songs that bring a band of their own (`players`): node song-levels.cjs SONGS.json   writes `level` into the file, for a song with a named band only that of the drums. The measure is the usual band of the style; where few play, each of them carries more
const { open } = require('../../../test/page.cjs'), fs = require('fs'), FILE = process.argv[2];
(async () => {
  const songs = JSON.parse(fs.readFileSync(FILE)), t = await open({}), { page } = t; await page.waitForFunction(() => window.studio?.booted, null, { timeout: 20000 }); page.setDefaultTimeout(300000);
  for (const w of songs.filter(w => process.argv[3] ? process.argv[3].split(',').includes(w.id) : w.players)) {
    const was = w.level, now = await page.evaluate(async w => {
      const [{ build, styleOf }, { fresh }, { wholeOf }, { renderParts }, { loudnessOf }] = await Promise.all(['rack/styles.js', 'fresh/index.js', 'fresh/whole.js', 'render.js', 'doctor/loud.js'].map(f => import(`/${f}`))), mean = l => l.reduce((a, b) => a + b, 0) / l.length, heard = async p => { const r = await renderParts(p, { from: 0, to: p.length }); return p.tracks.map(k => ({ name: k.name, role: k.role, l: loudnessOf(r.tracks[k.id], r.rate) })).filter(x => Number.isFinite(x.l) && x.l > -60); };
      const usual = (await Promise.all([11, 222].map(async n => heard(build({ style: w.style, own: fresh(styleOf(w.style), n) }))))).flat(), at = role => { const l = usual.filter(x => x.role === role).map(x => x.l); return l.length ? mean(l) : null; }, tune = at('lead'), NONE = { chords: 4, keys: 7, pad: 8, backing: 8, bass: 0, drums: 0 };
      const beat = { ...w.beat, hook: w.beat.last || w.beat.hook }, mine = await heard(build({ style: w.style, own: wholeOf({ ...w, beat, level: undefined }) })), few = Math.max(0, 5 - (w.players || [1, 1, 1, 1, 1]).length) * 1.3; return Object.fromEntries(mine.map(x => [x.role === 'drums' ? 'Drums' : x.name, +Math.min(10 ** (((at(x.role) ?? tune - NONE[x.role]) + (['chords', 'keys', 'pad'].includes(x.role) ? few : 0) - x.l) / 20), 5).toFixed(2)]));
    }, w); w.level = w.players ? now : { ...was, Drums: now.Drums }; console.log(w.title, JSON.stringify(w.level));
  } fs.writeFileSync(FILE, JSON.stringify(songs, null, 1)); await t.close(); process.exit(0);
})().catch(e => { console.log(`FAIL ${e.stack}`); process.exit(1); });
