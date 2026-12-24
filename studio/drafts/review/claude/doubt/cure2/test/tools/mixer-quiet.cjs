const { open } = require('../page.cjs');
(async () => {
  const t = await open({ path: 'test/sound.html?w=01' }), { page } = t; page.setDefaultTimeout(0); await page.waitForFunction(() => window.ready); await page.click('#go'); await page.evaluate(() => window.woke);
  const far = await page.evaluate(async () => {
    const wait = ms => new Promise(r => setTimeout(r, ms)), starts = []; for (const v of [1, 0.4, 0.1]) {
      player.stop(); player.setVolume(v); await wait(700); let top = -99; for (let n = 0; n < 4; n++) { await player.play(20); await wait(700); let on = false; const set = player.session; await rec.start(); await player.play(140); on = player.session !== set; await wait(800); const parts = rec.stop(), x = new Float32Array(parts.length * 128); parts.forEach((o, k) => x.set(o[1], k * 128)); let m = 0; for (let i = Math.max(x.length - 0.72 * 44100 | 0, 0); i < x.length - 0.45 * 44100; i++) m = Math.max(m, Math.abs(x[i])); if (on) top = Math.max(top, 20 * Math.log10(m / v)); } starts.push(top); }
    return [...starts.slice(1).map(v => +(v - starts[0]).toFixed(2)), starts[0]];
  });
  const good = far[2] > -40 && far.slice(0, 2).every(d => d < 1) && !t.errors.length; console.log(good ? `all right${process.env.ALL ? far : ''}` : `FAIL listening quietly, Play begins louder than it goes on: ${JSON.stringify([far, t.errors])}`); await t.close(); process.exit(good ? 0 : 1);
})().catch(e => { console.log('FAIL', e.stack || e); process.exit(1); });
