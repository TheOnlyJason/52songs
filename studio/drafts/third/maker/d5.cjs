// arranging by hand as in a playlist: blocks behind the end, an empty stretch, room at the front, moving everything after bar 5
const { run, at, withClaude } = require('./kit.cjs');
run({ init: withClaude }, async (t, page) => {
  await t.newSong('trap'); await page.keyboard.press('Space'); await page.waitForTimeout(300);
  const st = () => page.evaluate(() => JSON.stringify({ bars: studio.length / 4, sections: studio.project.sections.map(s => [s.name, s.t / 4, s.len / 4]), lead: studio.index.lanes.get('lead').map(c => [c.t / 4, c.len / 4]) }));
  console.log(await st()); const a = await at.song(page, 10, 'lead'), b = await at.song(page, 42, 'lead');
  await page.mouse.click(a.x, a.y); await page.waitForTimeout(150); await page.keyboard.press('Control+d'); await page.waitForTimeout(400); console.log('Ctrl+D on an 8-bar block:', await st(), await t.say()); await t.shot('d5-dup');
  // is the part behind the end heard? is there a section?
  await page.keyboard.press('Control+z'); await page.waitForTimeout(200);
  // drag a block behind the end with Shift
  await page.mouse.move(a.x, a.y); await page.keyboard.down('Shift'); await page.mouse.down(); await page.mouse.move(b.x > 1360 ? 1360 : b.x, a.y, { steps: 12 }); await page.mouse.up(); await page.keyboard.up('Shift'); await page.waitForTimeout(400); console.log('Shift drag behind the end:', await st()); await page.keyboard.press('Control+z'); await page.waitForTimeout(200);
  // resize the last block over the end
  const e = await at.song(page, 31.95, 'lead'); await page.mouse.move(e.x - 2, e.y); await page.mouse.down(); await page.mouse.move(e.x + 180, e.y, { steps: 10 }); await page.mouse.up(); await page.waitForTimeout(400); console.log('pull the right edge over the end:', await st(), await t.say()); await t.shot('d5-pulled');
});
