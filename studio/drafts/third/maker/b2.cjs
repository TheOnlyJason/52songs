// part 2: an 808 with slides, by hand
const { run, at } = require('./kit.cjs');
run({}, async (t, page) => {
  await t.newSong('empty');
  t.reset();
  await t.click('#desk-rack .add'); await page.waitForTimeout(200); await t.item(/An instrument/); await page.waitForTimeout(700); await t.shot('b2-picker');
  const f = page.locator('dialog[open] input').first(); await f.fill('808 long'); await page.waitForTimeout(500);
  console.log(await page.evaluate(() => { const d = document.querySelector('dialog[open]'); return d.outerHTML.slice(0, 3500); }));
  await page.locator('dialog[open]').getByText('Deep 808').first().click(); await page.waitForTimeout(600); await t.shot('b2-picked');
  await page.locator('dialog[open]').getByRole('button', { name: 'Add it' }).click(); await page.waitForTimeout(900); await t.shot('b2-added');
  console.log(await page.evaluate(() => ({ tracks: studio.project.tracks.map(k => [k.id, k.name, k.sound]), pats: studio.project.patterns.map(q => [q.id, q.track, q.len, q.notes.length]), desk: studio.state.desk, panel: studio.state.panel, draw: studio.state.draw })));
});
