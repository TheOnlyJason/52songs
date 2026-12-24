// Words: a block is selected in the timeline, somebody works on the words, clicks beside a line, and presses arrows / Backspace
const { start, limit } = require('./lib.cjs'); limit(160);
(async () => {
  const s = await start('big'); const { page, ev, shot, wait } = s;
  // the person clicks a block of the lead vocal in the timeline (a real click)
  await s.block('Lead vocal', 1); console.log('selected block', await ev(() => [[...studio.state.sel], studio.index.clips.get(studio.state.clip)?.t, studio.index.pats.get(studio.state.pattern).name]));
  await page.click('#desks [data-v=words]'); await wait(500);
  const line = page.locator('.words .ln .show', { hasText: 'Brand new shoes' }).first(); await line.click(); await wait(300);
  console.log('after click on a line: focus', await ev(() => document.activeElement.className), 'panel', await ev(() => studio.state.panel)); await ev(() => studio.player.pause());
  // a click on the empty part of the page: the line is left
  const box = await page.locator('.words .page').boundingBox(); await page.mouse.click(box.x + box.width - 60, box.y + 20); await wait(200);
  console.log('after click beside: focus', await ev(() => document.activeElement.tagName + '.' + document.activeElement.className), 'cur', await ev(() => studio.words.sheet.cur), 'panel', await ev(() => studio.state.panel), 'sel', await ev(() => [...studio.state.sel]));
  await shot('words1-before');
  for (const k of ['ArrowRight', 'ArrowRight', 'ArrowLeft', 'Shift+ArrowRight', 'Alt+ArrowRight', 'Backspace']) { const was = await ev(() => { const c = studio.index.clips.get(studio.state.clip); return { t: c?.t, len: c?.len, n: studio.project.clips.length, past: studio.model.past.length }; }); await page.keyboard.press(k); await wait(150); console.log(k.padEnd(18), JSON.stringify(was), '->', JSON.stringify(await ev(() => { const c = studio.index.clips.get(studio.state.clip); return { t: c?.t, len: c?.len, n: studio.project.clips.length, past: studio.model.past.length }; })), 'message:', JSON.stringify(await ev(() => say_()))); if (k === 'ArrowRight') await shot('words1-moved'); }
  await shot('words1-after');
  console.log('labels', await ev(() => studio.model.past.map(x => x.label)), s.errors); await s.close(); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
