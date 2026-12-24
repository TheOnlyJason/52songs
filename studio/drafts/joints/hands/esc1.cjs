// Escape: what does it close, what else does it do?
const { start, limit } = require('./lib.cjs'); limit(200);
(async () => {
  const s = await start('big'); const { page, ev, shot, wait } = s;
  const now = () => ev(() => ({ list: !document.querySelector('#pieces')?.hidden && Boolean(studio.takes.open), take: Boolean(studio.takes.open), sel: studio.state.sel.size, panel: studio.state.panel, tool: studio.state.tool, next: document.querySelector('#next').hidden ? null : document.querySelector('.next-text').textContent, learned: localStorage.getItem('52songs-studio/next/learned'), clips: studio.project.clips.length, focus: document.activeElement.id || document.activeElement.className || document.activeElement.tagName }));
  // a song of one's own, made by clicks: New song, a style, Begin; then Tab for steps, then a change with several parts
  await page.click('#new-song'); await wait(900); await shot('esc1-new'); const names = await page.locator('#dialog button').allTextContents(); console.log('new song dialog:', names.join(' | ').slice(0, 400));
  await page.locator('#dialog button', { hasText: /^Trap/ }).first().click(); await wait(400); await page.locator('#dialog .row button.main, #dialog button.main').last().click(); await wait(2500); console.log('own song', await now()); await shot('esc1-own');
  await page.locator('#next .main').click(); await wait(1500); console.log('after the first step', await now()); await shot('esc1-step1');
  for (let i = 0; i < 3; i++) { const t = await page.locator('#next .main').textContent().catch(() => ''); if (await ev(() => (studio.takes.open ? studio.takes.pieces().length : 0) > 1)) break; await page.locator('#next .main').click(); await wait(1800); console.log(`pressed "${t}"`, await now()); }
  await shot('esc1-take'); if (await page.locator('.takes-parts').isVisible()) {
    await s.block('Drums', 0).catch(e => console.log(String(e.message))); const a = await now(); await page.click('.takes-parts'); await wait(300); const b = await now(); await shot('esc1-list'); await page.keyboard.press('Escape'); await wait(300); const c = await now(); await page.keyboard.press('Escape'); await wait(300); const d = await now(); await shot('esc1-list-esc');
    console.log('before', a); console.log('list opened with the mouse', b); console.log('Escape', c); console.log('Escape again', d);
  }
  console.log(s.errors); await s.close(); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
