// can any knob move over the song? an effect's knob, the equalizer, the shape of a sound: right button, menu, moving while it plays
const { run, at, withClaude } = require('./kit.cjs');
run({ init: withClaude }, async (t, page) => {
  await t.newSong('trap'); await page.waitForTimeout(300);
  await page.locator('#desks button', { hasText: 'Mixer' }).click(); await page.waitForTimeout(500);
  await page.locator('#desk-mixer button.nm', { hasText: 'Melody' }).click(); await page.waitForTimeout(200); await page.locator('#desk-mixer button', { hasText: 'Add effect' }).click(); await page.waitForTimeout(300); console.log('effects', JSON.stringify(await t.menu()));
  await t.item(/^Delay/); await page.waitForTimeout(500); await t.shot('c2-delay');
  console.log(await page.evaluate(() => [...document.querySelectorAll('#desk-mixer .det button, #desk-mixer .det input, #desk-mixer .det output, #desk-mixer .det [role=slider], #desk-mixer aside *')].filter(e => e.offsetParent && /BUTTON|INPUT|OUTPUT|SELECT/.test(e.tagName)).map(e => `${e.tagName}.${e.className} | ${(e.getAttribute('aria-label') || e.textContent).trim()} | ${e.title || ''}`).join('\n')));
  const k = page.locator('#desk-mixer input[aria-label*="Amount"], #desk-mixer [role=slider][aria-label*="Amount"]').first(); console.log('knob', await k.count());
  if (await k.count()) { await k.click({ button: 'right' }); await page.waitForTimeout(250); console.log('right click on an effect knob:', JSON.stringify(await t.menu())); await page.keyboard.press('Escape'); }
  // move it while the song plays, two seconds, as when recording a knob
  const before = await page.evaluate(() => JSON.stringify([studio.project.tracks.map(k => k.lines || null), studio.player.playing])); const b = await k.boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); for (let i = 0; i < 20; i++) { await page.mouse.move(b.x + b.width * (0.2 + 0.03 * i), b.y + b.height / 2); await page.waitForTimeout(80); } await page.mouse.up(); await page.waitForTimeout(300);
  console.log('curves before', before, 'after', await page.evaluate(() => JSON.stringify([studio.project.tracks.map(k => k.lines || null), studio.project.tracks.find(k => k.id === 'lead').rack])));
  // fader right click
  await page.locator('#desk-mixer .fd').nth(3).click({ button: 'right' }); await page.waitForTimeout(250); console.log('right click on a fader:', JSON.stringify(await t.menu())); await page.keyboard.press('Escape');
  await page.locator('#desk-mixer button.nm', { hasText: 'Melody' }).click({ button: 'right' }); await page.waitForTimeout(250); console.log('right click on a channel name:', JSON.stringify(await t.menu())); await page.keyboard.press('Escape');
  await page.locator('#desk-mixer button[aria-label="Copy, paste and remove settings"]').click(); await page.waitForTimeout(250); console.log('dots:', JSON.stringify(await t.menu())); await page.keyboard.press('Escape');
  await page.locator('#desk-mixer button', { hasText: 'Settings by name' }).click(); await page.waitForTimeout(300); console.log('settings by name:', JSON.stringify(await t.menu())); await t.shot('c2-names'); await page.keyboard.press('Escape');
  await page.locator('#desk-mixer button', { hasText: 'Equalizer' }).click(); await page.waitForTimeout(400); await t.shot('c2-eq'); await page.locator('#desk-mixer button', { hasText: 'Compressor' }).click(); await page.waitForTimeout(400); await t.shot('c2-comp');
});
