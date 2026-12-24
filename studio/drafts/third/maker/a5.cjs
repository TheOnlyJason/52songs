// menus of the timeline and the note editor
const { begin } = require('./kit.cjs');
(async () => {
  const t = await begin(), { page } = t;
  await t.newSong('trap'); await page.keyboard.press('Space'); await page.waitForTimeout(400);
  const show = async (what, n) => { await page.waitForTimeout(250); console.log(`\n== ${what}\n` + JSON.stringify(await t.menu())); if (n) await t.shot(`a5-${n}`); await page.keyboard.press('Escape'); await page.waitForTimeout(150); };
  const clipAt = async (track, i = 0) => page.evaluate(([tr, i]) => { const v = studio.views.song, p = studio.project, c = studio.index.lanes.get(tr)[i], r = v.over.getBoundingClientRect(), row = v.rowOfClip(c.id); return { x: r.left + v.x(c.t + Math.min(c.len, 6) / 2), y: r.top + v.y(row) + v.rowH / 2, row }; }, [track, i]);
  const a = await clipAt('lead'); console.log(a);
  await page.mouse.click(a.x, a.y); await page.waitForTimeout(400); await t.shot('a5-lead');
  await page.mouse.click(a.x, a.y, { button: 'right' }); await show('right click on a block', 'block');
  // section
  const s = await page.evaluate(() => { const v = studio.views.song, r = v.over.getBoundingClientRect(); return { x: r.left + v.x(2), top: r.top, r: [r.left, r.top, r.width, r.height], h: v.headH ?? v.top ?? null }; }); console.log(s);
  await page.mouse.click(s.x, 186, { button: 'right' }); await show('right click on a section', 'section');
  await page.mouse.click(s.x + 50, 209, { button: 'right' }); await show('right click on the bar numbers', 'bars');
  await page.mouse.click(60, 298, { button: 'right' }); await show('right click on an instrument name', 'instrument');
  await page.click('button:has-text("Grid: Auto") >> nth=0'); await show('Grid menu', 'grid');
  await page.locator('#more, [aria-label="More"]').first().click().catch(e => console.log('no more')); await show('more menu', 'more');
  await page.locator('button', { hasText: 'Export' }).first().click(); await show('export', 'export');
  await page.click('#pick'); await show('song menu', 'songmenu');
  // the note editor
  const nh = await page.evaluate(() => { const v = studio.views.notes, o = v.open, n = o.q.notes[2], r = v.over.getBoundingClientRect(); return { x: r.left + v.x(n.t) + 8, y: r.top + v.y(v.rowOf(o, n)) + v.rowH / 2 }; });
  await page.mouse.click(nh.x, nh.y); await page.waitForTimeout(200); await page.mouse.click(nh.x, nh.y, { button: 'right' }); await show('right click on a note', 'note');
  await t.shot('a5-notes');
  console.log(await page.evaluate(() => [...document.querySelectorAll('#desk-notes button, #notes button, #roll button, .low button')].filter(e => e.offsetParent).map(e => (e.getAttribute('aria-label') || e.textContent).trim() + ' | ' + (e.title || ''))));
  console.log('errors', t.errors); await t.close();
})();
