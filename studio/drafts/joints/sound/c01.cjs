// Clip plays, then "Five tunes for this hook" from the menu of the section: does the hook go round?
const { start, show, run, sectionMenu } = require('./lib.cjs');
run(async () => {
  const s = await start(), { t, page, ev, snap, listen, wait, close, sounds } = s;
  const hook = await ev(() => studio.project.sections.findIndex(x => x.hook)); show('sections', await ev(() => studio.project.sections.map(x => [x.name, x.t, x.len, x.hook].join(' ')).join('; ')));
  if (process.argv[2] !== 'plain') { await page.click('#rail [data-v=clip]'); await page.waitForFunction(() => studio.clip.panel?.live.playing); await sounds(); await wait(1500); show('clip', await snap()); if (process.argv[2] === 'paused') { await page.keyboard.press('Space'); await wait(300); } }
  show('menu', await sectionMenu(s, hook)); await page.click('#menu >> text=Five tunes for this hook'); await wait(800); show('after the press', await snap()); show('dialog', await ev(() => document.querySelector('.ghost-tunes-say')?.textContent || 'none'));
  if (!await ev(() => Boolean(studio.tunes.stage))) return close();
  await page.waitForFunction(() => studio.player.playing, null, { timeout: 20000 }); const a = []; for (let i = 0; i < 16; i++) { await wait(1000); const x = await snap(); a.push(`${x.pos}${x.on ? '' : ' (silent)'}`); } show('positions, one each second', a.join(' ')); show('now', await snap()); show('peak', await listen(500));
  await page.keyboard.press('Escape'); await wait(500); show('closed', await snap()); show('peak', await listen(500)); show('errors', t.errors); await close();
});
