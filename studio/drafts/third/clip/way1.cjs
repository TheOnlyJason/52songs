// what the page offers somebody who wants to post a hook: menus, Find anything, section menu, loop region menu
const { open } = require('/tmp/claude-0/s/704629355729/scratchpad/online/studio/test/page.cjs'); const S = '/tmp/claude-0/s/704629355729/scratchpad/third/clip/shots/';
(async () => {
  const t = await open({ width: 1366, height: 768, claude: true, init: () => { window.mockMore = { sample: Object.assign(async () => ({ text: '' }), { limits: async () => ({}) }) }; } }), { page } = t;
  await page.waitForFunction(() => window.studio?.booted && studio.shell.tools.size > 9 && studio.takes, null, { timeout: 30000 }); await page.waitForTimeout(600);
  const items = () => page.evaluate(() => [...document.querySelectorAll('#menu [role^=menuitem], #menu button')].map(b => b.textContent.trim()).filter((x, i, a) => a.indexOf(x) === i));
  await page.click('#export'); await page.waitForTimeout(200); console.log('EXPORT', JSON.stringify(await items())); await page.screenshot({ path: S + 'export-menu.png' }); await page.keyboard.press('Escape');
  // section name on the timeline
  const at = await page.evaluate(() => { const v = studio.views.song, i = studio.project.sections.findIndex(s => s.hook), s = studio.project.sections[i], r = v.over.getBoundingClientRect(); return { x: r.left + v.x(s.t) + 60, y: r.top + 28, top: v.top, i }; });
  console.log(at); await page.mouse.click(at.x, at.y); await page.waitForTimeout(300); console.log('SECTION', JSON.stringify(await items())); await page.screenshot({ path: S + 'section-menu.png' }); await page.keyboard.press('Escape');
  for (const w of ['tiktok', 'video', 'clip', 'reel', 'short', 'post', 'share', 'hook', 'lyrics', 'words', 'cover', 'picture', 'instrumental', 'karaoke', 'mp3 chorus', 'export hook', 'loop', 'teaser', 'snippet']) {
    await page.evaluate(() => document.activeElement?.blur()); await page.keyboard.press('f'); await page.waitForSelector('#find-box[open]'); await page.keyboard.type(w); await page.waitForTimeout(60);
    console.log('FIND', w, JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('#find-list > div')].slice(0, 6).map(d => d.textContent.trim())), null, 0), await page.evaluate(() => document.querySelector('#find-list p')?.textContent || '')); if (w === 'tiktok') await page.screenshot({ path: S + 'find-tiktok.png' }); await page.keyboard.press('Escape'); await page.waitForTimeout(50); if (await page.evaluate(() => document.querySelector('#find-box').open)) await page.keyboard.press('Escape');
  }
  console.log('errors', t.errors); await t.close();
})().catch(e => { console.error(e); process.exit(1); });
