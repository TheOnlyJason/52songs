// part 3: from the added 808 to notes with a slide, by hand, counted; painting, right click, Ctrl+B, F keys
const { run, at } = require('./kit.cjs');
const notes = page => page.evaluate(() => { const q = studio.index.pats.get(studio.state.pattern); return q ? { id: q.id, len: q.len, n: q.notes.map(n => [n.t, n.n, n.l, n.v ?? 1, n.s ? JSON.stringify(n.s) : ''].join(' ')) } : null; });
run({}, async (t, page) => {
  await t.newSong('empty');
  await page.click('#desk-rack .add'); await t.item(/An instrument/); await page.waitForTimeout(500);
  await page.locator('dialog[open] [data-id="808-deep"]').click(); await page.locator('dialog[open]').getByRole('button', { name: 'Add it' }).click(); await page.waitForTimeout(700);
  t.reset();
  await page.getByRole('button', { name: 'Draw its notes' }).click(); t.count.clicks++; await page.waitForTimeout(700); await t.shot('b3-draw');
  console.log('opened', JSON.stringify(await page.evaluate(() => ({ desk: studio.state.desk, panel: studio.state.panel, draw: studio.state.draw, say: document.querySelector('#say').textContent, clips: studio.project.clips.map(c => [c.p, c.t, c.len]) }))), JSON.stringify(await notes(page)));
  // draw: click at beat 0, pull to 1.5 beats
  const v = await page.evaluate(() => { const v = studio.views.notes; return { from: v.beatAt(v.gutter), to: v.beatAt(v.W), top: 108 - v.rowAt(v.top), bot: 108 - v.rowAt(v.H - v.bottom), rowH: v.rowH, zx: v.zx, usual: v.usual(v.open) }; }); console.log('view', v);
  const lo = Math.round((v.top + v.bot) / 2);
  const pull = async (b, n, l) => { const a = await at.note(page, b + 0.05, n), z = await at.note(page, b + l - 0.05, n); await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(z.x, z.y, { steps: 6 }); await page.mouse.up(); t.count.clicks++; await page.waitForTimeout(80); };
  await pull(0, lo, 1.5); await pull(1.75, lo, 0.75); await pull(2.5, lo + 3, 1.5); await page.waitForTimeout(200); console.log('drawn', JSON.stringify(await notes(page)), t.count); await t.shot('b3-drawn');
  // does pulling with the pencil across pitches paint several notes?
  // right click deletes with the pencil on
  const r = await at.note(page, 1.9, lo); await page.mouse.click(r.x, r.y, { button: 'right' }); await page.waitForTimeout(200); console.log('after a right click with the pencil on', JSON.stringify(await notes(page)), JSON.stringify(await t.menu()));
  // slide: G and pull a note
  t.reset(); await t.key('g'); await page.waitForTimeout(200); const g = await at.note(page, 3.2, lo + 3), g2 = await at.note(page, 3.8, lo + 10); await page.mouse.move(g.x, g.y); await page.mouse.down(); await page.mouse.move(g2.x, g2.y, { steps: 8 }); await page.mouse.up(); await page.waitForTimeout(300); console.log('slide', JSON.stringify(await notes(page))); await t.shot('b3-slide'); await t.key('g');
  // FL's hands: Ctrl+B
  await page.keyboard.press('Control+a'); await page.waitForTimeout(100); const n0 = (await notes(page)).n.length; await page.keyboard.press('Control+b'); await page.waitForTimeout(200); const n1 = (await notes(page)).n.length; await page.keyboard.press('Control+d'); await page.waitForTimeout(200); const n2 = await notes(page); console.log('Ctrl+B', n0, '->', n1, 'Ctrl+D ->', n2.n.length, await t.say());
  for (const k of ['F5', 'F6', 'F7', 'F9', 'F8']) { const before = await page.evaluate(() => [studio.state.panel, studio.state.desk, studio.state.tool]); await page.keyboard.press(k === 'F5' ? 'F6' : k); await page.waitForTimeout(150); console.log(k, JSON.stringify(before), JSON.stringify(await page.evaluate(() => [studio.state.panel, studio.state.desk, studio.state.tool]))); }
});
