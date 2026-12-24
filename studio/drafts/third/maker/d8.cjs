// one hat step: pitch, pan, a roll with a ramp, by hand and counted
const { run, at, withClaude } = require('./kit.cjs');
run({ init: withClaude }, async (t, page) => {
  await t.newSong('trap'); await page.keyboard.press('Space'); await page.waitForTimeout(300); t.reset();
  // from the rack to the notes of the drums
  await t.click('#desks button:has-text("Notes")'); await page.waitForTimeout(500); console.log('open now:', await page.evaluate(() => studio.views.notes.open?.t.name)); if (await page.evaluate(() => studio.views.notes.open?.t.id !== 'drums')) { const c = await at.song(page, 2, 'drums'); await page.mouse.click(c.x, c.y); t.count.clicks++; await page.waitForTimeout(400); }
  const h = await page.evaluate(() => { const o = studio.views.notes.open, n = o.q.notes.filter(n => o.t.rows[o.t.voices[n.x || 0].row || 0] === 'Hat')[2]; return { t: n.t, i: n.i, row: o.t.rows.indexOf('Hat') }; });
  const p = await at.hit(page, h.t, h.row); await page.mouse.click(p.x, p.y); t.count.clicks++; await page.waitForTimeout(150); for (let k = 0; k < 3; k++) await t.click('#note-up'); await page.waitForTimeout(200); await t.shot('d8-pitch'); console.log('hat +3:', JSON.stringify(await page.evaluate(i => studio.views.notes.open.q.notes.find(n => n.i === i), h.i)), JSON.stringify(t.count));
  t.reset(); await page.mouse.click(p.x, p.y, { button: 'right' }); t.count.clicks++; await page.waitForTimeout(200); await t.item(/Cut into equal parts/); await page.waitForTimeout(200); await t.item(/^4 parts/); await page.waitForTimeout(300); const roll = await page.evaluate(() => [...studio.state.notes].map(i => studio.views.notes.open.q.notes.find(n => n.i === i)).map(n => [n.t, n.n, n.v ?? 1])); console.log('roll of four:', JSON.stringify(roll), JSON.stringify(t.count)); await t.shot('d8-roll');
  const a = await at.level(page, roll[0][0], 0.3), b = await at.level(page, roll[3][0], 1.2); await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(b.x, b.y, { steps: 10 }); await page.mouse.up(); await page.waitForTimeout(300); console.log('ramp drawn:', JSON.stringify(await page.evaluate(() => [...studio.state.notes].map(i => studio.views.notes.open.q.notes.find(n => n.i === i)).map(n => [n.t, n.n, n.v ?? 1]))));
  // is there anything for the balance of these hits?
  await page.mouse.click(p.x, p.y, { button: 'right' }); await page.waitForTimeout(200); console.log(JSON.stringify((await t.menu()).filter(x => /bal|pan|left|right|side/i.test(x))), await page.evaluate(() => [...document.querySelectorAll('#notes button, #notes input')].filter(e => /pan|balance/i.test((e.title || '') + (e.getAttribute('aria-label') || ''))).length)); await page.keyboard.press('Escape');
  // Level: does the label open other lanes?
  const lv = await page.evaluate(() => { const v = studio.views.notes, r = v.over.getBoundingClientRect(); return { x: r.left + 30, y: r.top + v.H - v.bottom / 2 - 8 }; }); await page.mouse.click(lv.x, lv.y); await page.waitForTimeout(300); console.log('a click on "Level":', JSON.stringify(await t.menu()), 'folded', await page.evaluate(() => studio.views.notes.folded)); await t.shot('d8-lane');
  // slides panel for drum hits
  await page.mouse.click(lv.x, lv.y);
});
