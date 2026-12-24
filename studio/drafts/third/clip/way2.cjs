// the way to a posted hook today: the Arranger's clip for week 1, week 12, a style; MP3 of it; with a stopwatch
const { open } = require('/tmp/claude-0/s/704629355729/scratchpad/online/studio/test/page.cjs'); const S = '/tmp/claude-0/s/704629355729/scratchpad/third/clip/shots/';
(async () => {
  const t = await open({ width: 1366, height: 768, claude: true }), { page } = t; page.setDefaultTimeout(20000);
  await page.waitForFunction(() => window.studio?.booted && studio.shell.tools.size > 9 && studio.takes, null, { timeout: 30000 }); await page.waitForTimeout(600);
  await page.click('#rail [data-v=arrange]'); await page.waitForSelector('.tool.arrange'); await page.waitForTimeout(800); await page.screenshot({ path: S + 'arrange-w01.png' });
  console.log('ARRANGE TEXT', (await page.evaluate(() => document.querySelector('.tool.arrange').innerText)).slice(0, 2500));
  await t.close();
})().catch(e => { console.error(e); process.exit(1); });
