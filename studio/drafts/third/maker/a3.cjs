// all menus of the right mouse button in an own trap song
const { begin } = require('./kit.cjs');
(async () => {
  const t = await begin(), { page } = t;
  await t.newSong('trap'); await page.keyboard.press('Space'); await page.waitForTimeout(400);
  await t.shot('a3-trap-rack');
  // the rack: right click on a step, on a row's name, dots of a row, dots of the instrument
  const info = await page.evaluate(() => { const r = studio.rack; return { rows: r.rows.map(x => ({ kind: x.kind, name: x.name, track: x.track?.id || x.track, row: x.row })) }; });
  console.log('rows', JSON.stringify(info));
  const html = await page.evaluate(() => document.querySelector('#desk-rack')?.outerHTML.slice(0, 6000) || [...document.querySelectorAll('.rack')].map(e => e.outerHTML.slice(0, 6000)).join('\n'));
  console.log(html);
  console.log('errors', t.errors); await t.close();
})();
