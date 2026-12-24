// one drum sound: tune it, shorten it, turn it round, start later
const { run, at, withClaude } = require('./kit.cjs');
run({ init: withClaude }, async (t, page) => {
  await t.newSong('trap'); await page.keyboard.press('Space'); await page.waitForTimeout(400);
  await page.locator('#desk-rack .rr').nth(2).locator('.more').click(); await t.item(/Volume and balance/); await page.waitForTimeout(400); console.log('Volume and balance of the clap:', await page.evaluate(() => document.querySelector('dialog[open]')?.innerText.replace(/\n+/g, ' | '))); await t.shot('m1-vol'); await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  await page.locator('#desk-rack .rr').nth(2).locator('.name').click(); await page.waitForTimeout(900); console.log('a click on its name opens:', await page.evaluate(() => (document.querySelector('dialog[open]') || document.querySelector('#tool')).innerText.replace(/\n+/g, ' | ').slice(0, 500))); await t.shot('m1-name');
  const s = page.locator('.sounds summary', { hasText: /Shape/ }); if (await s.count()) { console.log(await s.innerText()); await s.click(); await page.waitForTimeout(300); console.log(await page.evaluate(() => [...document.querySelectorAll('.sounds details input')].filter(e => e.offsetParent).map(e => e.getAttribute('aria-label')))); await t.shot('m1-shape'); }
});
