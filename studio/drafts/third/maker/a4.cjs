// the menus: step, drum row, kit, instrument, block, note, section, grid, more, export, song
const { begin } = require('./kit.cjs');
(async () => {
  const t = await begin(), { page } = t;
  await t.newSong('trap'); await page.keyboard.press('Space'); await page.waitForTimeout(400);
  const show = async (what, n) => { await page.waitForTimeout(250); console.log(`\n== ${what}\n` + JSON.stringify(await t.menu())); if (n) await t.shot(`a4-${n}`); await page.keyboard.press('Escape'); await page.waitForTimeout(150); };
  // step in the kick row
  const cell = await page.evaluate(() => { const row = [...document.querySelectorAll('#desk-rack .rr')]; return row.map((r, i) => ({ i, cls: r.className, r: r.dataset.r, name: r.querySelector('.name')?.innerText, steps: r.querySelectorAll('.steps > *').length })); });
  console.log(JSON.stringify(cell));
  const kick = page.locator('#desk-rack .rr').nth(1);
  await kick.locator('.steps > *').nth(0).click({ button: 'right' }); await show('right click on a step', 'step');
  await kick.locator('.name').click({ button: 'right' }); await show('right click on the name of a drum', 'drumname');
  await kick.locator('.more').click(); await show('dots of a drum row', 'drumdots');
  await page.locator('#desk-rack .rr').nth(0).locator('.more').click(); await show('dots of the kit', 'kitdots');
  await page.locator('#desk-rack .rr').nth(6).locator('.more').click(); await show('dots of the 808', '808dots');
  await page.locator('#desk-rack .loop').first().click(); await show('the loop button of the kit', 'loop');
  await page.locator('#desk-rack .tools button', { hasText: '16ths' }).click(); await show('step size', 'size');
  await page.locator('#desk-rack .tools button', { hasText: 'Fill' }).click(); await show('fill', 'fill');
  await page.locator('#desk-rack .tools button', { hasText: 'Ideas' }).click(); await show('ideas', 'ideas');
  await page.locator('#desk-rack .add').click(); await show('add', 'add');
  console.log('errors', t.errors); await t.close();
})();
