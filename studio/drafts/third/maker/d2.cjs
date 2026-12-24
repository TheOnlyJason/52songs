// layering a melody with a second sound, by hand, and what happens to the layer when the melody changes
const { run, at, withClaude } = require('./kit.cjs');
run({ init: withClaude }, async (t, page) => {
  await t.newSong('trap'); await page.waitForTimeout(300); t.reset();
  const n0 = await page.evaluate(() => studio.project.tracks.length);
  await t.click('#desk-rack .add'); await t.item(/An instrument/); await page.waitForTimeout(400); await t.click('dialog[open] .kinds button:has-text("Bell")'); await page.waitForTimeout(200); await t.click('dialog[open] .found button >> nth=0'); await page.locator('dialog[open]').getByRole('button', { name: 'Add it' }).click(); t.count.clicks++; await page.waitForTimeout(700);
  const id = await page.evaluate(() => studio.project.tracks.at(-1).id); console.log('a second instrument', id, JSON.stringify(t.count));
  // copy the melody's block at the same place, then give the copy to the other instrument
  const p = await at.song(page, 3, 'lead'); await page.mouse.click(p.x, p.y); t.count.clicks++; await t.key('Control+c'); await page.keyboard.press('Home'); t.count.keys++; await t.key('Control+v'); await page.waitForTimeout(300); console.log('after paste:', await t.say());
  await page.mouse.click(p.x, p.y, { button: 'right' }); t.count.clicks++; await page.waitForTimeout(250); await t.item(/Play with another instrument/); await page.waitForTimeout(250); await t.shot('d2-play'); console.log(JSON.stringify(await t.menu())); await page.locator('[role^=menuitem]').last().click(); t.count.clicks++; await page.waitForTimeout(500);
  console.log(JSON.stringify(t.count), await t.say());
  const look = () => page.evaluate(i => ({ lead: studio.index.lanes.get('lead').map(c => c.p), layer: studio.index.lanes.get(i).map(c => c.p) }), id); console.log(JSON.stringify(await look())); await t.shot('d2-layered');
  // or: hold Shift and drag the block onto the other row
  await page.keyboard.press('Control+z'); await page.keyboard.press('Control+z'); await page.waitForTimeout(200); console.log('undone', JSON.stringify(await look())); t.reset();
  const a = await at.song(page, 3, 'lead'), b = await at.song(page, 3, id); await page.mouse.move(a.x, a.y); await page.keyboard.down('Shift'); await page.mouse.down(); await page.mouse.move(b.x, b.y, { steps: 10 }); await page.mouse.up(); await page.keyboard.up('Shift'); t.count.clicks++; await page.waitForTimeout(400); console.log('Shift and drag to the other row:', JSON.stringify(await look()), JSON.stringify(t.count), await t.say());
  // change one note of the melody: does the layer follow?
  await page.mouse.dblclick(a.x, a.y); await page.waitForTimeout(600); const n = await page.evaluate(() => { const o = studio.views.notes.open; return { q: o.q.id, t: o.q.notes[0].t, n: o.q.notes[0].n + o.shift }; }); const g = await at.note(page, n.t + 0.2, n.n); await page.mouse.click(g.x, g.y); await page.keyboard.press('ArrowUp'); await page.waitForTimeout(300);
  console.log('first note of melody and layer now:', JSON.stringify(await page.evaluate(i => ['lead', i].map(k => { const c = studio.index.lanes.get(k)[0]; return studio.index.pats.get(c.p).notes[0].n; }), id)));
});
