// a line typed, no Enter: "Copy the text", and the menu of the section, "Copy the text"
const { start, limit } = require('./lib.cjs'); limit(100);
(async () => {
  const s = await start('big'); const { page, ev, wait } = s; await page.context().grantPermissions(['clipboard-read', 'clipboard-write']); const clip = () => ev(async () => (await navigator.clipboard.readText()).split('\n').find(l => /Fireworks|zebra/i.test(l)));
  const type = async () => { await page.locator('.words .ln .show', { hasText: /Fireworks|zebra/ }).first().click(); await wait(250); await ev(() => studio.player.pause()); await page.keyboard.type('Yellow zebra in the gutter tonight'); await wait(200); };
  await page.click('#desks [data-v=words]'); await wait(500); await type(); await page.locator('.words .tools button', { hasText: 'Copy the text' }).click(); await wait(600); console.log('button "Copy the text":', await clip(), '| in the song now:', await ev(() => studio.words.lines().filter(l => l.track === 'vocal')[3].text)); await ev(() => { while (studio.model.canUndo) studio.model.undo(); }); await wait(300);
  await type(); await page.locator('.words .sec', { hasText: 'Verse 1' }).first().locator('header .more').click(); await wait(400); await page.locator('#menu button', { hasText: 'Copy the text' }).click(); await wait(600); console.log('menu of Verse 1, "Copy the text":', await clip(), '| in the song now:', await ev(() => studio.words.lines().filter(l => l.track === 'vocal')[3].text), '| on the page:', await ev(() => studio.words.sheet.editing ? studio.words.sheet.field.value : '(not writing)'));
  console.log(s.errors); await s.close(); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
