// node tools/studio_measure.cjs in.json out.json: plays every sound of in.json with the page's engine in Chromium and measures it (studio/src/sounds/measure.js). Called by tools/studio_sounds.py.
// in: {lib: {scale, samples}, list: [{id, voice, notes, ref}]}: the first note gives the features, the others only pitch, peak and ending. Three pages at a time (PAGES=1: one).
const fs = require('fs'), path = require('path'), { open } = require('../studio/test/page.cjs');
(async () => {
  const { lib, list } = JSON.parse(fs.readFileSync(process.argv[2])), out = {}, sets = []; for (let i = 0; i < list.length; i += 15) sets.push(list.slice(i, i + 15));
  await Promise.all([0, 1, 2].slice(0, Math.min(sets.length, +process.env.PAGES || 3)).map(async () => {
    const t = await open({ path: 'test/sound.html?w=01' }); t.page.setDefaultTimeout(120000); await t.page.waitForFunction(() => window.ready);
    for (let set; (set = sets.shift());) Object.assign(out, await t.page.evaluate(async ([list, lib]) => {
      const { play, features, centsOff } = await import('/test/tools/sounds-page.js');
      return play(list, lib, (l, r, rate, n, held) => { const f = features(l, r, rate, { held: held + 0.02, note: n }); if (!f) return { n, silent: 1 }; const m = l.map((x, i) => (x + r[i]) / 2), hz = 440 * 2 ** ((n - 69) / 12), a = Math.round(Math.max(0.05, Math.min(held * 0.4, f.len * 0.25)) * rate), w = Math.round(Math.max(Math.min(held * 0.6, f.len * 0.6), 0.12) * rate); const cents = centsOff(m, rate, a, w, hz), over = centsOff(m, rate, a, w, hz * 2); let last = 0; for (let i = l.length - 200; i < l.length; i++) last = Math.max(last, Math.abs(l[i]), Math.abs(r[i])); return { n, cents, over, last, ...f }; });
    }, [set, lib]));
    if (t.errors.length) console.error(t.errors.slice(0, 5).join('\n')); await t.close();
  })); fs.writeFileSync(process.argv[3], JSON.stringify(out)); process.exit(0);
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
