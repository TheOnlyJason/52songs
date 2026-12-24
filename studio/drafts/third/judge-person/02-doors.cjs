// what the menus and Find anything offer for: clip, words, movement, side chain ... in a song of one's own (built from Trap)
const { start } = require('./j.cjs'); const fs = require('fs');
(async () => {
  const t = await start({ fresh: true }), { page } = t;
  await page.getByRole('button', { name: /^Trap/ }).first().click();
  await page.waitForFunction(() => studio.player.playing, null, { timeout: 60000 }); await page.waitForTimeout(1200);
  await page.keyboard.press('Tab'); await page.waitForTimeout(3000);
  await page.getByRole('button', { name: /^Keep idea 1/ }).click(); await page.waitForTimeout(800); await page.keyboard.press('Space'); await page.waitForTimeout(400);
  const menu = () => page.evaluate(() => { const m = document.querySelector('#menu'); return m && !m.hidden ? [...m.querySelectorAll('button, [role=menuitem], h3, .head')].map(b => b.innerText.replace(/\s+/g, ' ').trim()).filter(Boolean) : null; });
  // Export
  await page.getByRole('button', { name: /Export/ }).first().click(); await page.waitForTimeout(400); console.log('EXPORT', JSON.stringify(await menu())); await t.shot('02-export'); await page.keyboard.press('Escape');
  // section menu: right click on Hook 2 in the strip
  const spot = await page.evaluate(() => { const v = studio.views.song, s = studio.project.sections.find(x => x.name === 'Hook 2'), r = v.canvas ? v.canvas.getBoundingClientRect() : v.host.getBoundingClientRect(); return { x: r.left + v.x(s.t + 6), top: r.top, h: r.height, w: r.width }; });
  console.log(JSON.stringify(spot)); 
  for (const y of [207]) { await page.mouse.click(Math.min(spot.x, 1200), y, { button: 'right' }); await page.waitForTimeout(400); console.log('SECTION', JSON.stringify(await menu())); await t.shot('02-section'); await page.keyboard.press('Escape'); await page.waitForTimeout(200); }
  // Find anything
  const words = ['tiktok', 'video', 'clip', 'lyrics', 'words', 'text', 'sidechain', 'automation', 'humanize', 'swing', 'velocity', 'phone', 'record my voice', 'loop', 'reverse', 'template', 'preset', 'tempo', 'pan', 'marker', 'rename section', 'hum', 'export hook', 'share', 'post', 'wider', 'drum kit', 'strum', 'ghost notes', 'quantize'];
  const out = {};
  for (const w of words) {
    await page.keyboard.press('Escape'); await page.waitForTimeout(80); await page.locator('body').press('f').catch(() => {}); await page.waitForTimeout(250);
    if (!(await page.evaluate(() => document.activeElement?.tagName === 'INPUT'))) { await page.getByRole('button', { name: /Find anything/ }).first().click(); await page.waitForTimeout(250); }
    await page.keyboard.type(w, { delay: 5 }); await page.waitForTimeout(260);
    out[w] = await page.evaluate(() => { const i = document.activeElement, box = i.closest('[role=dialog], dialog, .find, #find') || document.querySelector('.find'); return box ? [...box.querySelectorAll('[role=option], li, .hit')].slice(0, 4).map(x => x.innerText.replace(/\s+/g, ' ').trim()) : ['?']; });
    if (w === 'tiktok' || w === 'lyrics') await t.shot('02-find-' + w);
    await page.keyboard.press('Escape');
  }
  for (const [k, v] of Object.entries(out)) console.log(k.padEnd(16), JSON.stringify(v));
  fs.writeFileSync(__dirname + '/built-trap.json', await page.evaluate(() => JSON.stringify(studio.project)));
  console.log('errors', t.errors); await t.close();
})();
