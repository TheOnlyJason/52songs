// my own kit: eight files at once. How many clicks until they are a kit in the rack?
const { run, at, withClaude } = require('./kit.cjs'); const fs = require('fs');
run({ init: withClaude }, async (t, page) => {
  await t.newSong('empty'); await page.waitForTimeout(300); t.reset();
  await t.click('#rail [data-v=sounds]'); await page.waitForTimeout(500); const files = fs.readdirSync(__dirname + '/snd/kit').map(f => __dirname + '/snd/kit/' + f);
  const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: 'Add sounds from my device' }).click()]); t.count.clicks++; const from = Date.now(); await fc.setFiles(files); await page.waitForFunction(() => document.querySelectorAll('.sounds li').length >= 8, null, { timeout: 30000 }); console.log('eight files there after', Date.now() - from, 'ms'); await page.waitForTimeout(500); await t.shot('e4-kit');
  console.log(await page.evaluate(() => [...document.querySelectorAll('.sounds li')].map(l => l.innerText.replace(/\n+/g, ' | '))));
  for (let k = 0; k < 8; k++) { const li = page.locator('.sounds li').nth(k); if (!await li.locator('.use').count()) continue; await li.locator('.use').click(); t.count.clicks++; await page.waitForTimeout(350); } console.log(JSON.stringify(await page.evaluate(() => studio.project.tracks.map(k => [k.name, k.rows, k.sounds]))), JSON.stringify(t.count)); await t.shot('e4-used');
  // a kit in the next song?
  await t.newSong('empty'); await page.waitForTimeout(500); console.log('next song', JSON.stringify(await page.evaluate(() => studio.project.tracks.map(k => [k.name, k.rows, k.sounds]))));
});
