const { open } = require('../page.cjs');
(async () => {
  const t = await open({ path: 'test/sound.html?w=01' }), { page } = t; page.setDefaultTimeout(0); await page.waitForFunction(() => window.ready); await page.click('#go'); await page.evaluate(() => window.woke);
  const out = await page.evaluate(async () => {
    const F = await import('/mixer/effects.js'), wait = ms => new Promise(r => setTimeout(r, ms)), l = {}, first = model.project, loud = async () => { await rec.start(); await wait(1000); let m = 0; for (const o of rec.stop()) for (const v of o[1]) m = Math.max(m, Math.abs(v)); return +m.toFixed(3); };
    for (const [id, fx, late] of [['mix', 'limiter', 0], ['mix', 'width', 5], ['mix', 'final', 0], ['bass', 'chorus', 0], ['mix', 'crusher', 20], ['mix', 'phaser', 60]]) { player.stop(); await wait(200); model.edit('x', () => first); await wait(200); await player.play(100); await wait(900); model.edit('x', p => F.addEffect(p, id, F.effectNamed(fx))[0]); if (late) await wait(late); player.play(200); await wait(1500); const jump = await loud(); player.stop(); await wait(300); await player.play(200); await wait(700); l[`${id} ${fx} ${late}`] = [jump, await loud()]; }
    return l;
  });
  const good = Object.values(out).flat().every(v => v > 0.1) && !t.errors.length; console.log(good ? `all right${process.env.ALL ? JSON.stringify(out) : ''}` : `FAIL an effect added and a jump at the same moment: silence ${JSON.stringify([out, t.errors])}`); await t.close(); process.exit(good ? 0 : 1);
})().catch(e => { console.log('FAIL', e.stack || e); process.exit(1); });
