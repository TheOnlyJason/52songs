// hands from FL: keys, copy to the next song, humming into an empty song, a kit that should come along
const { run, withClaude } = require('../maker/kit.cjs'); const P = __dirname + '/pics/';
run({ init: withClaude, width: 1366, height: 768 }, async (t, page) => {
  await t.newSong('trap'); await page.keyboard.press('Space'); await page.waitForTimeout(300);
  const st = () => page.evaluate(() => ({ bpm: studio.project.bpm, blocks: studio.project.clips.length, muted: studio.project.clips.filter(c => c.mute).length, sel: studio.state.sel?.size, say: document.querySelector('#say')?.innerText }));
  const pos = await page.evaluate(() => { const v = studio.views.song, k = studio.project.tracks.findIndex(x => x.name === 'Keys'), r = v.over.getBoundingClientRect(); return { x: r.left + v.x(9), y: r.top + v.y(k) + v.rowH / 2 }; });
  await page.mouse.click(pos.x, pos.y); await page.waitForTimeout(200); console.log('start', JSON.stringify(await st()));
  for (const k of ['Alt+s', 'Alt+m', 'Control+b', 'Alt+u']) { await page.keyboard.press(k); await page.waitForTimeout(250); console.log(k, JSON.stringify(await st())); }
  await page.locator('[role=tab][data-v=notes]:visible').first().click(); await page.waitForTimeout(300);
  for (let i = 0; i < 5; i++) { await page.keyboard.press('t'); await page.waitForTimeout(420); } await page.waitForTimeout(1500); console.log('T five times', JSON.stringify(await st()));
  for (let i = 0; i < 12; i++) await page.keyboard.press('Control+z'); await page.waitForTimeout(300);
  // copy a block, open another song, paste
  await page.mouse.click(pos.x, pos.y); await page.keyboard.press('Control+c'); await page.waitForTimeout(250); console.log('copy', (await st()).say);
  await t.newSong('house'); await page.keyboard.press('Space'); await page.waitForTimeout(300); await page.evaluate(() => studio.views.song.scroll.focus()); await page.keyboard.press('Control+v'); await page.waitForTimeout(400); console.log('paste in the next song', JSON.stringify(await st()));
  // humming into an empty song
  await t.newSong('empty'); await page.keyboard.press('Space'); await page.waitForTimeout(200); await page.locator('#rail [data-v=play]').click(); await page.waitForTimeout(700); console.log('EMPTY, Play:', await page.evaluate(() => document.querySelector('#tool').innerText.replace(/\s+/g, ' ').slice(0, 420))); await page.screenshot({ path: P + '10-empty-play.png' });
});
