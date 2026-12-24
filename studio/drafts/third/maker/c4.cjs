// the dots of a result; the Pitch panel, time effects, recordings: what a dropped drum loop can become
const { run, at, withClaude } = require('./kit.cjs');
const fs = require('fs');
run({ init: withClaude }, async (t, page) => {
  await t.newSong('trap'); await page.keyboard.press('Space'); await page.waitForTimeout(300);
  await page.locator('#rail [data-v=sounds]').click(); await page.waitForTimeout(700);
  await page.locator('#sounds-words').fill('dark pad'); await page.waitForTimeout(700); await page.locator('.sounds .opt').first().click(); await page.waitForTimeout(300); console.log('dots of a result', JSON.stringify(await t.menu())); await t.shot('c4-opt'); await page.keyboard.press('Escape');
  // my own file: a drum loop, 4 bars at 100 BPM, made with sox beforehand
  const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: 'Add sounds from my device' }).click()]); await fc.setFiles(__dirname + '/snd/zork drum loop.wav'); await page.waitForTimeout(3500); await t.shot('c4-own');
  console.log(await page.evaluate(() => document.querySelector('#tool').innerText.slice(0, 1500)));
  await page.locator('.sounds .opt').first().click(); await page.waitForTimeout(300); console.log('dots of my own loop', JSON.stringify(await t.menu())); await t.shot('c4-ownopt');
});
