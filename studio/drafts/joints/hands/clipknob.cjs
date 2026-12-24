// The clip plays (bars 109 on), somebody pulls a fader in the Mixer and keeps the movement; and Page Down, pasting, splitting while the clip plays
const { start, limit } = require('./lib.cjs'); limit(170);
(async () => {
  const s = await start('big'); const { page, ev, shot, wait } = s;
  await page.click('#desks [data-v=mixer]'); await wait(400); await page.click('#rail [data-v=clip]'); await page.waitForFunction(() => studio.clip.panel?.live.playing, null, { timeout: 15000 }); await wait(1500);
  const pos = () => ev(() => ({ shown: document.querySelector('#pos').textContent, clip: studio.clip.panel.live.playing }));
  console.log('before', await pos()); const b = await page.locator('.mixer .ch', { hasText: 'Guitars' }).first().locator('.fd .th').boundingBox(); const x = b.x + b.width / 2, at = b.y + b.height / 2; await shot('clipknob-0');
  await page.mouse.move(x, at); await page.mouse.down(); for (let i = 1; i <= 24; i++) { await page.mouse.move(x, at + i * 3); await wait(70); } console.log('while pulling', await pos()); await page.mouse.up(); await wait(900);
  console.log('volume now', await ev(() => studio.project.tracks.find(t => t.id === 'guitar').vol), 'says', JSON.stringify(await ev(() => say_()))); await shot('clipknob-1'); const btn = page.locator('#say button'); if (await btn.count()) { await btn.first().click(); await wait(600); console.log('curve of the bass (beats)', JSON.stringify(await ev(() => studio.project.tracks.find(t => t.id === 'guitar').lines)), 'bars', JSON.stringify(await ev(() => studio.project.tracks.find(t => t.id === 'guitar').lines?.vol?.map(p => Math.floor(p[0] / studio.project.bar) + 1)))); } console.log('after', await pos()); await shot('clipknob-2');
  // Page Down while it plays
  await ev(() => studio.clip.panel.live.playing || document.querySelector('.clip .clip-play').click()); await wait(1200); const was = await pos(); await ev(() => studio.set({ panel: 'song' })); await page.keyboard.press('PageDown'); await wait(300); console.log('Page Down: from', was, 'to', await ev(() => document.querySelector('#pos').textContent));
  console.log(s.errors); await s.close(); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
