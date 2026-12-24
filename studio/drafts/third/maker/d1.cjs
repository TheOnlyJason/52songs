// my own track, by hand: drums with a roll, 808 at its real pitch, bells; every click and key counted
const { run, at, withClaude, toWav } = require('./kit.cjs'); const fs = require('fs');
run({ init: withClaude }, async (t, page) => {
  const row = n => page.locator('#desk-rack .rr').nth(n), step = async (n, k, o) => { t.count.clicks++; await row(n).locator('.steps > *').nth(k).click(o); };
  await page.click('#new-song'); await page.waitForSelector('.styles'); await page.click('.styles [data-v=empty]'); await page.locator('dialog[open] input[type=number]').fill('144'); await page.locator('dialog[open] select').nth(0).selectOption({ label: 'C#' }); await page.getByRole('button', { name: 'Make the song' }).click(); await page.waitForFunction(() => /^o/.test(studio.state.week)); await page.waitForTimeout(500);
  t.reset(); for (const k of [0, 7, 10]) await step(1, k); await step(3, 8); for (let k = 0; k < 16; k += 2) await step(4, k); await step(5, 14); console.log('beat', JSON.stringify(t.count));
  // the roll: 32nds for the last beat of the hats
  t.reset(); await t.click('#desk-rack .tools button:has-text("16ths")'); await t.item(/32nds/); await page.waitForTimeout(300); await t.shot('d1-32'); console.log(await page.evaluate(() => [document.querySelector('#desk-rack .where').textContent, document.querySelectorAll('#desk-rack .rr.drum')[0].querySelectorAll('.steps > *').length]));
  const cells = row(4).locator('.steps > *'), n = await cells.count(); console.log('cells', n);
  await t.click('#desk-rack .tools button:has-text("32nds")'); await t.item(/16ths/); await page.waitForTimeout(200);
  // two bars instead of one: the loop's length
  await t.click('#desk-rack .loop'); await page.waitForTimeout(200); await t.item(/2 bars/); await page.waitForTimeout(300); console.log('after 2 bars', JSON.stringify(await page.evaluate(() => { const q = studio.project.patterns[0]; return [q.len, q.notes.length]; }))); console.log(JSON.stringify(t.count));
  // 808
  t.reset(); await t.click('#desk-rack .add'); await t.item(/An instrument/); await page.waitForTimeout(400); await t.click('dialog[open] [data-id="808-deep"]'); await page.locator('dialog[open]').getByRole('button', { name: 'Add it' }).click(); t.count.clicks++; await page.waitForTimeout(500); await page.getByRole('button', { name: 'Draw its notes' }).click(); t.count.clicks++; await page.waitForTimeout(700); console.log('808 there, open', JSON.stringify(t.count));
  const pull = async (b, p, l) => { const a = await at.note(page, b + 0.05, p), z = await at.note(page, b + l - 0.05, p); await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(z.x, z.y, { steps: 6 }); await page.mouse.up(); t.count.clicks++; await page.waitForTimeout(80); };
  await t.shot('d1-808-open'); await pull(0, 61, 1.5); await page.waitForTimeout(200);
  const ids = await page.evaluate(() => ({ id: studio.project.tracks.at(-1).id, n: studio.project.patterns.at(-1).notes })); console.log(JSON.stringify(ids)); await toWav(page, __dirname + '/snd/808-as-opened.wav', { track: ids.id, from: 0, to: 4 });
  await page.keyboard.press('Shift+ArrowDown'); await page.keyboard.press('Shift+ArrowDown'); await page.keyboard.press('Shift+ArrowDown'); await page.waitForTimeout(300); console.log('three octaves down', JSON.stringify(await page.evaluate(() => studio.project.patterns.at(-1).notes))); await toWav(page, __dirname + '/snd/808-three-down.wav', { track: ids.id, from: 0, to: 4 }); await t.shot('d1-808-down');
});
