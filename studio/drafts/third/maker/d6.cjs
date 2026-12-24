// files out: is there a stretch, a loop, one instrument? MIDI of one loop?
const { run, at, withClaude } = require('./kit.cjs');
run({ init: withClaude }, async (t, page) => {
  await t.newSong('trap'); await page.keyboard.press('Space'); await page.waitForTimeout(300);
  for (const w of [/^MP3 file/, /^WAV file/, /^Every instrument/]) { await page.click('#export'); await page.waitForTimeout(250); await t.item(w); await page.waitForTimeout(700); console.log(String(w), '->', await page.evaluate(() => document.querySelector('dialog[open]')?.innerText.replace(/\n+/g, ' | ').slice(0, 900))); await t.shot(`d6-${String(w).slice(2, 5)}`); await page.keyboard.press('Escape'); await page.waitForTimeout(300); if (await page.locator('dialog[open]').count()) await page.locator('dialog[open] .x').click().catch(() => {}); await page.waitForTimeout(200); }
  await page.click('#export'); await page.waitForTimeout(250); await t.item(/^MIDI, Sonic Pi/); await page.waitForTimeout(1500); console.log('zip', JSON.stringify(await page.evaluate(() => mock.saved)), await t.say());
});
