// Words, no line chosen: Ctrl V with a lyric in the clipboard, arrows, Ctrl A and Backspace. A block was chosen and copied in the timeline before
const { start, limit } = require('./lib.cjs'); limit(120);
(async () => {
  const s = await start('big'); const { page, ev, shot, wait } = s; await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await s.block('Bass', 1); await page.keyboard.press('Control+c'); await wait(200); await ev(() => navigator.clipboard.writeText('Tuesday, seven a.m., the first of May\nThe neighbours turn their music down')); await page.click('#desks [data-v=words]'); await wait(500);
  const st = () => ev(() => ({ blocks: studio.project.clips.length, chosen: studio.index.clips.get([...studio.state.sel][0])?.t ?? null, line1: studio.words.lines().find(l => l.track === 'vocal' && l.from > 40)?.text, says: say_() })); console.log('Words opened      ', JSON.stringify(await st()));
  await page.keyboard.press('Control+v'); await wait(400); console.log('Ctrl V            ', JSON.stringify(await st())); await shot('words3-paste'); await ev(() => studio.undo()); await wait(300); await s.block('Bass', 1); await page.click('#desks [data-v=notes]'); await page.click('#desks [data-v=words]'); await wait(400);
  for (const k of ['ArrowRight', 'ArrowRight']) { await page.keyboard.press(k); await wait(250); console.log(k.padEnd(18), JSON.stringify(await st())); } await page.keyboard.press('Control+a'); await wait(200); await page.keyboard.press('Backspace'); await wait(400); console.log('Ctrl A, Backspace ', JSON.stringify(await st())); console.log(s.errors); await s.close(); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
