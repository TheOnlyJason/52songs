// a sung note: right click, double click; then the same in a song of one's own: can the hook get words by hand?
const { start } = require('./j.cjs');
(async () => {
  const t = await start({ fresh: false }), { page } = t;
  const menu = () => page.evaluate(() => [...document.querySelectorAll('#menu [role^=menuitem], #menu button')].map(b => b.innerText.replace(/\s+/g, ' ').trim()).filter((x, i, a) => x && a.indexOf(x) === i));
  const at = () => page.evaluate(() => { const v = studio.views.notes, o = v.open, n = o.q.notes[1], r = v.over.getBoundingClientRect(); return { x: r.left + v.x(n.t) + 12, y: r.top + v.y(v.rowOf(o, n)) + v.rowH / 2, w: n.w, count: o.q.notes.length }; });
  let a = await at(); console.log('note', a); await page.mouse.click(a.x, a.y, { button: 'right' }); await page.waitForTimeout(300); console.log('MENU', JSON.stringify(await menu())); await t.shot('05-note-menu'); await page.keyboard.press('Escape'); await page.waitForTimeout(700);
  a = await at(); await page.mouse.dblclick(a.x, a.y); await page.waitForTimeout(700); console.log('after a double click', await at(), await page.evaluate(() => document.querySelector('#say')?.innerText)); await t.shot('05-dbl');
  await page.keyboard.press('Control+z'); await page.waitForTimeout(300); console.log('after undo', await at());
  console.log('errors', t.errors); await t.close();
})();
