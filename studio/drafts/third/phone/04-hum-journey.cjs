// the way that works: a style from the start panel, then Play, Hum it. Pictures and times at every step
const { phone, audit, small, singer } = require('./lib.cjs');
(async () => {
  const t = await phone({ init: singer }), { page } = t; await t.wait(600);
  await t.tap('#desk-start [data-style=pop]'); const s = await t.until(() => watch.sounds() && /^o/.test(studio.state.week)); console.log('pop: ms to sound', Math.round(s)); await t.wait(1200); await t.shot('04-1-pop');
  await t.wait(3000); await t.shot('04-2-pop-later');
  const a = await audit(page); console.log('small on screen:', a.filter(x => x.on && !x.covered && (x.h < 44 || x.w < 40)).length, 'of', a.filter(x => x.on).length); for (const x of a.filter(x => x.on)) console.log(`${x.w}x${x.h} @${x.x},${x.y} ${x.label}${x.covered ? ' COVERED by ' + x.covered : ''}`);
  await t.tap('#rail [data-v=play]'); await t.wait(700); await t.shot('04-3-play-panel'); console.log(JSON.stringify(await t.ev(() => ({ playing: studio.player.playing, hint: studio.player.hint, status: studio.player.status, inst: studio.record.hands.inst?.name, say: document.querySelector('#say.on')?.textContent }))));
  await t.wait(2500); await t.shot('04-4-play-panel-later'); console.log(await t.ev(() => document.querySelector('#tool-body').innerText));
  const b = await page.locator('.tool [data-k=hum]').boundingBox(); console.log('Hum it at', JSON.stringify(b), 'viewport 780, rail begins', await t.ev(() => document.querySelector('#rail').getBoundingClientRect().top));
  console.log('errors', t.errors, 'taps', await t.taps()); await t.close();
})().catch(e => { console.log('FAIL', e.stack); process.exit(1); });
