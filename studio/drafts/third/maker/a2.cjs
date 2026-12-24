// everything that "Find anything" offers in an own trap song, plus help window text
const { begin } = require('./kit.cjs');
(async () => {
  const t = await begin(), { page } = t;
  await t.newSong('trap'); await page.keyboard.press('Space'); await page.waitForTimeout(300);
  await page.evaluate(() => studio.shell.go('notes'));
  await page.waitForTimeout(300);
  await page.keyboard.press('f'); await page.waitForTimeout(500); await t.shot('a2-find');
  const src = await page.evaluate(() => [...document.querySelectorAll('dialog[open] *')].filter(e => e.children.length === 0 && e.textContent.trim()).map(e => e.textContent.trim()).slice(0, 200));
  console.log(JSON.stringify(src));
  await page.keyboard.press('Escape');
  await page.keyboard.press('?'); await page.waitForTimeout(400); 
  await page.click('#help').catch(() => {}); await page.waitForTimeout(500); await t.shot('a2-help');
  console.log('HELP', await page.evaluate(() => document.querySelector('dialog[open]')?.innerText));
  console.log('errors', t.errors); await t.close();
})();
