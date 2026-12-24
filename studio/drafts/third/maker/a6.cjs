// the piano roll: buttons, menus, menu of a note, of drums
const { begin } = require('./kit.cjs');
(async () => {
  const t = await begin(), { page } = t;
  await t.newSong('trap'); await page.keyboard.press('Space'); await page.waitForTimeout(400);
  const show = async (what, n) => { await page.waitForTimeout(250); console.log(`\n== ${what}\n` + JSON.stringify(await t.menu())); if (n) await t.shot(`a6-${n}`); await page.keyboard.press('Escape'); await page.waitForTimeout(150); };
  const open = async id => { await page.evaluate(i => { const c = studio.index.lanes.get(i)[0]; studio.shell.go('notes'); studio.select([c.id], c.id); }, id); await page.waitForTimeout(500); };
  await open('lead'); await t.shot('a6-roll');
  console.log(await page.evaluate(() => { const h = studio.views.notes.host || document.querySelector('#roll'); const box = h.closest('.low') || h.parentElement; return [...box.querySelectorAll('button, input, output')].filter(e => e.offsetParent).map(e => `${e.id || e.className} | ${(e.getAttribute('aria-label') || e.textContent).trim()} | ${e.title || ''}`).join('\n'); }));
  const nh = await page.evaluate(() => { const v = studio.views.notes, o = v.open, n = o.q.notes[2], r = v.over.getBoundingClientRect(); return { x: r.left + v.x(n.t) + 8, y: r.top + v.y(v.rowOf(o, n)) + v.rowH / 2 }; });
  await page.mouse.click(nh.x, nh.y); await page.waitForTimeout(200); await t.shot('a6-roll-note'); await page.mouse.click(nh.x, nh.y, { button: 'right' }); await show('right click on a note', 'note');
  await page.mouse.click(nh.x + 300, nh.y + 120, { button: 'right' }); await show('right click on an empty place', 'empty');
  await open('drums'); await t.shot('a6-drums');
  const dh = await page.evaluate(() => { const v = studio.views.notes, o = v.open, n = o.q.notes[2], r = v.over.getBoundingClientRect(); return { x: r.left + v.x(n.t) + 4, y: r.top + v.y(v.rowOf(o, n)) + v.rowH / 2 }; });
  await page.mouse.click(dh.x, dh.y); await page.waitForTimeout(200); await page.mouse.click(dh.x, dh.y, { button: 'right' }); await show('right click on a drum hit', 'hit');
  console.log('errors', t.errors); await t.close();
})();
