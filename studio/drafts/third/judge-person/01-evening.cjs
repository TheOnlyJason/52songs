const { start } = require('./j.cjs');
(async () => {
  const style = process.argv[2] || 'Trap', t = await start(), { page } = t;
  await t.shot('01-0-start');
  await page.getByRole('button', { name: new RegExp('^' + style) }).first().click();
  await page.waitForFunction(() => studio.player.playing, null, { timeout: 60000 }).catch(() => console.log('not playing'));
  console.log(t.at(), 'plays', await page.evaluate(() => ({ title: studio.project.title, tracks: studio.project.tracks.map(x => x.name), len: studio.project.length, bpm: studio.project.bpm, key: studio.project.key })));
  await page.waitForTimeout(1500); await t.shot('01-1-style');
  const line = () => page.evaluate(() => { const n = document.querySelector('.next, .ghost-next, [class*=next]'); return n ? n.innerText.replace(/\s+/g, ' ').slice(0, 200) : null; });
  for (let i = 0; i < 14; i++) {
    const before = await line(); await page.keyboard.press('Tab'); await page.waitForTimeout(2600);
    const s = await page.evaluate(() => ({ len: studio.project.length, sec: studio.project.sections.map(x => x.name).join(','), tr: studio.project.tracks.map(x => x.name).join(','), playing: studio.player.playing, take: studio.takes.open?.title || null }));
    console.log(t.at(), 'line:', before, '->', JSON.stringify(s).slice(0, 420)); await t.shot('01-2-tab' + i);
    if (!before) break;
  }
  require('fs').writeFileSync('/tmp/claude-0/s/704629355729/scratchpad/third/judge-person/song-' + style.toLowerCase() + '.json', await page.evaluate(() => JSON.stringify(studio.project)));
  console.log('errors', t.errors); await t.close();
})();
