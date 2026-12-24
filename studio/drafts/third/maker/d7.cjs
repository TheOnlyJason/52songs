// from song to song: a block, notes, mixer settings, a shaped sound
const { run, at, withClaude } = require('./kit.cjs');
run({ init: withClaude }, async (t, page) => {
  await t.newSong('trap'); await page.keyboard.press('Space'); await page.waitForTimeout(300);
  // shape the melody, give it a delay, copy its settings and its block and notes
  await page.locator('#desks button', { hasText: 'Mixer' }).click(); await page.waitForTimeout(400); await page.locator('#desk-mixer button.nm', { hasText: 'Melody' }).click(); await page.waitForTimeout(200); await page.locator('#desk-mixer button', { hasText: 'Add effect' }).click(); await t.item(/^Delay/); await page.waitForTimeout(300); await page.locator('#desk-mixer button[aria-label="Copy, paste and remove settings"]').click(); await page.waitForTimeout(200); await t.item(/Copy these settings/); await page.waitForTimeout(200); console.log(await t.say());
  const a = await at.song(page, 3, 'lead'); await page.mouse.click(a.x, a.y); await page.keyboard.press('Control+c'); await page.waitForTimeout(200); console.log(await t.say());
  await page.keyboard.press('Enter'); await page.waitForTimeout(500); await page.keyboard.press('Control+a'); await page.keyboard.press('Control+c'); await page.waitForTimeout(200); console.log(await t.say());
  // next song
  await t.newSong('house'); await page.keyboard.press('Space'); await page.waitForTimeout(500); console.log('song', await page.evaluate(() => studio.project.title));
  const b = await at.song(page, 3, 'lead'); await page.mouse.click(b.x, b.y); await page.keyboard.press('Control+v'); await page.waitForTimeout(300); console.log('paste a block in the next song:', await t.say());
  await page.keyboard.press('Enter'); await page.waitForTimeout(600); await page.keyboard.press('Control+v'); await page.waitForTimeout(300); console.log('paste notes in the next song:', await t.say());
  await page.locator('#desks button', { hasText: 'Mixer' }).click(); await page.waitForTimeout(400); await page.locator('#desk-mixer button.nm').nth(3).click(); await page.waitForTimeout(200); await page.locator('#desk-mixer button[aria-label="Copy, paste and remove settings"]').click(); await page.waitForTimeout(200); console.log('mixer dots', JSON.stringify(await t.menu())); await t.item(/Paste settings/).catch(() => {}); await page.waitForTimeout(400); console.log(JSON.stringify(await page.evaluate(() => studio.project.tracks.filter(k => k.rack).map(k => [k.name, k.rack])))); await page.keyboard.press('Escape');
  // after a reload?
  await page.reload(); await page.waitForFunction(() => window.studio?.booted && studio.shell.tools.size > 9); await page.waitForTimeout(800); await page.locator('#desks button', { hasText: 'Mixer' }).click(); await page.waitForTimeout(400); await page.locator('#desk-mixer button.nm').nth(3).click(); await page.waitForTimeout(200); await page.locator('#desk-mixer button[aria-label="Copy, paste and remove settings"]').click(); await page.waitForTimeout(200); console.log('mixer dots after a reload', JSON.stringify(await t.menu()));
  await page.keyboard.press('Escape'); await page.click('#pick'); await page.waitForTimeout(300); console.log('song menu', JSON.stringify(await t.menu()));
});
