// blocks: two next to each other as one, slip, group, colour, unique, layer order; menu with two selected
const { run, at, withClaude } = require('./kit.cjs');
run({ init: withClaude }, async (t, page) => {
  await t.newSong('trap'); await page.keyboard.press('Space'); await page.waitForTimeout(300);
  const st = () => page.evaluate(() => JSON.stringify(studio.index.lanes.get('lead').map(c => [c.p, c.t, c.len, c.off || 0]))); const a = await at.song(page, 6, 'lead');
  await page.mouse.click(a.x, a.y); await page.evaluate(() => studio.player.seek(16)); await page.waitForTimeout(150); await page.keyboard.press('s'); await page.waitForTimeout(300); console.log('split', await st());
  // delete a bar from the first piece to have something to glue: pull its right edge to bar 3
  const b = await at.song(page, 24, 'lead'); await page.mouse.click(a.x, a.y); await page.keyboard.down('Shift'); await page.mouse.click(b.x, b.y); await page.keyboard.up('Shift'); await page.waitForTimeout(200); await page.mouse.click(b.x, b.y, { button: 'right' }); await page.waitForTimeout(250); console.log('menu with two selected', JSON.stringify(await t.menu())); await page.keyboard.press('Escape');
  for (const k of ['Alt', 'Control', 'Meta', 'Shift']) { await page.mouse.click(b.x, b.y); await page.waitForTimeout(100); const was = await st(); await page.keyboard.down(k); await page.mouse.move(b.x, b.y); await page.mouse.down(); await page.mouse.move(b.x + 60, b.y, { steps: 6 }); await page.mouse.up(); await page.keyboard.up(k); await page.waitForTimeout(250); console.log(`${k} and drag`, was, '->', await st()); await page.keyboard.press('Control+z'); await page.waitForTimeout(150); }
  // pulling the left edge: the notes stay where they are (trim). Then moving it: two moves for a slip
  await page.mouse.click(b.x, b.y, { button: 'middle' }); await page.waitForTimeout(200); console.log('middle click', await st());
});
