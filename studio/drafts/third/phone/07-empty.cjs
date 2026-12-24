// my melody first: Empty from the start panel, Hum it, then the line "Next" until there is a song. Pictures, times, taps
const { phone, singer, audit } = require('./lib.cjs');
(async () => {
  const t = await phone({ init: singer }), { page } = t; await t.wait(600); const t0 = Date.now(), since = () => ((Date.now() - t0) / 1000).toFixed(1);
  await t.tap('#desk-start .more'); await t.wait(400); await t.shot('07-01-more-styles'); const e = page.locator('#desk-start [data-style=empty]'); await e.scrollIntoViewIfNeeded(); await t.shot('07-02-empty-tile'); await t.tap(e); await page.waitForFunction(() => /^o/.test(studio.state.week)); await t.wait(2500); await t.shot('07-03-empty-song');
  console.log(since(), JSON.stringify(await t.ev(() => ({ key: studio.project.key, bpm: studio.project.bpm, tracks: studio.project.tracks.map(k => k.name), bars: studio.project.length / 4, playing: studio.player.playing, say: document.querySelector('#say.on')?.textContent, next: document.querySelector('.next')?.innerText }))));
  await t.tap('#rail [data-v=play]'); await page.waitForFunction(() => studio.player.status === 'ready' && studio.player.hint === 'interactive', null, { timeout: 40000 }); await t.wait(1200); await t.shot('07-04-play'); console.log(since(), 'instruments', JSON.stringify(await t.ev(() => [...document.querySelectorAll('.tool select')][0] && [...[...document.querySelectorAll('.tool select')].find(s => s.offsetParent).options].map(o => o.textContent))));
  console.log('has Hum it:', await page.locator('.tool [data-k=hum]:visible').count(), await t.ev(() => [...document.querySelectorAll('.tool [data-k=hum]')].map(b => b.textContent).join()));
  await t.close(); console.log('errors', t.errors);
})().catch(e => { console.log('FAIL', e.stack); process.exit(1); });
