// "A combination that is not listed never changes the song", says the window All keys. Which ones do, and are they in its table?
const { start, limit } = require('./lib.cjs'); limit(120);
(async () => {
  const s = await start('big'); const { page, ev, wait } = s; await page.click('#help'); await page.click('#all-keys'); await wait(200); const table = (await page.locator('.keys-table td:not(:first-child)').allTextContents()).join(' | '); console.log('the window says:', JSON.stringify(await page.locator('#dialog .body p').first().textContent())); await page.keyboard.press('Escape'); await wait(200);
  const NAMES = { 'Shift+s': 'Shift S', 'Shift+m': 'Shift M', 'Control+Shift+d': 'Ctrl Shift D', 'Control+Shift+x': 'Ctrl Shift X', 'Alt+]': 'Alt ]', ']': ']', n: 'N', 'Shift+n': 'Shift N' };
  for (const fl of [false, true]) for (const [k, name] of Object.entries(NAMES)) {
    await ev(v => { studio.flKeys.fl = v; studio.flKeys.done = true; }, fl); await s.block('Bass', 1); await ev(() => { const c = studio.index.clips.get(studio.state.clip); studio.player.seek(c.t + 2); }); if (/n$/.test(k)) await page.click('#desks [data-v=notes]'); await wait(150);
    const was = await ev(() => look()); await page.keyboard.press(k); await wait(250); console.log(`FL keys ${fl ? 'on ' : 'off'}  ${name.padEnd(13)} ${await ev(w => look() !== w, was) ? `changes the song: "${await ev(() => studio.model.past.at(-1)?.label)}"` : 'nothing'}, ${new RegExp(`(^|[\\s,|])${name.replace(/[\]\[]/g, '\\$&')}($|[\\s,|])`).test(table) ? 'listed' : 'not listed'}`); await ev(() => { while (studio.model.canUndo) studio.model.undo(); studio.unmenu(); studio.set({ panel: 'song' }); }); await wait(100);
  }
  console.log(s.errors); await s.close(); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
