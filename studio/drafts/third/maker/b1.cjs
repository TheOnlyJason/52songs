// a track of my own by hand, part 1: drums in the rack, count of clicks
const { begin, at } = require('./kit.cjs');
(async () => {
  const t = await begin({ fresh: true }), { page } = t; t.reset();
  await t.click('#new-song'); await page.waitForSelector('.styles'); await t.click('.styles [data-v=empty]');
  // tempo 140, F# minor
  const f = await page.evaluate(() => [...document.querySelectorAll('dialog[open] input, dialog[open] select')].map(e => [e.id, e.type, e.value, e.getAttribute('aria-label')])); console.log(f);
  await page.locator('dialog[open] input[type=number], dialog[open] input[inputmode]').first().fill('140'); await page.locator('dialog[open] select').nth(0).selectOption({ label: 'F#' }).catch(e => console.log(e.message.split('\n')[0]));
  await t.shot('b1-dialog'); await page.getByRole('button', { name: 'Make the song' }).click(); await page.waitForFunction(() => /^o/.test(studio.state.week)); await page.waitForTimeout(700);
  console.log('song', await page.evaluate(() => [studio.project.bpm, studio.project.key, studio.player.playing]));
  const row = n => page.locator('#desk-rack .rr').nth(n), step = (n, k, o) => row(n).locator('.steps > *').nth(k).click(o);
  t.reset();
  for (const k of [0, 7, 10]) await step(1, k); for (const k of [8]) await step(3, k);   // kick, clap (half time)
  // hats: drag over the row
  const a = await row(4).locator('.steps > *').nth(0).boundingBox(), b = await row(4).locator('.steps > *').nth(15).boundingBox();
  await page.mouse.move(a.x + 10, a.y + 10); await page.mouse.down(); await page.mouse.move(b.x + 10, b.y + 10, { steps: 20 }); await page.mouse.up();
  await page.waitForTimeout(300); await t.shot('b1-hats');
  console.log('hats by one pull:', await page.evaluate(() => studio.project.patterns[0].notes.filter(n => studio.project.tracks[0].voices[n.x || 0].row === 3).length));
  // right click on a step: loud, soft
  await step(4, 3, { button: 'right' }); await page.waitForTimeout(150); console.log('right click once', await page.evaluate(() => studio.project.patterns[0].notes.filter(n => studio.project.tracks[0].voices[n.x || 0].row === 3 && Math.abs(n.t - 0.75) < 0.01).map(n => n.v)));
  await step(4, 3, { button: 'right' }); await page.waitForTimeout(150); console.log('right click twice', await page.evaluate(() => studio.project.patterns[0].notes.filter(n => studio.project.tracks[0].voices[n.x || 0].row === 3 && Math.abs(n.t - 0.75) < 0.01).map(n => n.v)));
  // shift or ctrl or wheel on a step?
  await row(4).locator('.steps > *').nth(6).hover(); await page.mouse.wheel(0, -100); await page.waitForTimeout(200);
  console.log('wheel on a step', await page.evaluate(() => studio.project.patterns[0].notes.filter(n => studio.project.tracks[0].voices[n.x || 0].row === 3 && Math.abs(n.t - 1.5) < 0.01).map(n => n.v)));
  await step(4, 7, { modifiers: ['Shift'] }); await page.waitForTimeout(150); await t.shot('b1-shift');
  console.log('errors', t.errors); await t.close();
})();
