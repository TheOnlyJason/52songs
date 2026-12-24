// Week 1: try another direction, give the pad another sound there, then take a chorus from that direction into the first one
const { open } = require('/tmp/claude-0/s/704629355729/scratchpad/online/studio/test/page.cjs');
(async () => {
  const t = await open({ width: 1366, height: 1000, claude: true }), { page } = t; const said = () => page.evaluate(() => document.querySelector('#say.on')?.textContent || '');
  try {
    await page.waitForFunction(() => window.studio?.booted, null, { timeout: 30000 }); await page.evaluate(async () => { await studio.takes.ready; await studio.sounds.ready; });
    await page.evaluate(() => studio.shell.show('takes')); await page.click('.takes-start'); await page.waitForTimeout(300); console.log('1', await said());
    // another sound for "Synth chords", in the Sound Finder
    await page.evaluate(() => { const c = studio.index.lanes.get('pad')[0]; studio.select([c.id], c.id); }); await page.evaluate(() => studio.sounds.open({ track: 'pad' })); await page.waitForTimeout(500);
    const field = page.locator('.tool.sounds input[type=search], .tool.sounds input').first(); await field.fill('warm pad'); await page.waitForTimeout(600); console.log('first result:', (await page.locator('.tool.sounds li b').first().textContent())); await page.waitForTimeout(500); await page.screenshot({ path: 'b_dir_1.png' });
    const use = page.locator('.tool.sounds .use').first(); await use.click(); await page.waitForTimeout(700); console.log('2', await said(), '| the pad is now', await page.evaluate(() => studio.index.tracks.get('pad').sound)); await page.evaluate(() => studio.player.stop());
    await page.evaluate(() => studio.shell.show('takes')); await page.waitForTimeout(300); await page.click('.takes-ways .seg button:nth-child(1), .takes-two .seg button:nth-child(1)').catch(() => {}); await page.waitForTimeout(500); console.log('direction on the screen', await page.evaluate(() => studio.takes.directions.two.shown + 1), '| pad', await page.evaluate(() => studio.index.tracks.get('pad').sound || 'its own'));
    const row = page.locator('.takes-rows li').filter({ hasText: 'Chorus 1' }).first(); console.log('3', (await row.textContent()).slice(0, 200)); const was = await page.evaluate(() => JSON.stringify(studio.project).length); await row.locator('[data-do=take]').click(); await page.waitForTimeout(400); console.log('4 pressed "Take the other one":', await said(), '| changed:', was !== await page.evaluate(() => JSON.stringify(studio.project).length)); await page.screenshot({ path: 'b_dir_2.png' });
  } catch (e) { console.log('STOPPED', e.message.slice(0, 900)); await page.screenshot({ path: 'b_dir_err.png' }); }
  console.log('errors', t.errors.slice(0, 3)); await t.close();
})();
