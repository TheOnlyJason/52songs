// sections and bars by hand: make the 8 bars longer, new section, name it, markers, insert empty bars, tempo and meter
const { run, at, withClaude } = require('./kit.cjs');
run({ init: withClaude }, async (t, page) => {
  await t.newSong('trap'); await page.keyboard.press('Space'); await page.waitForTimeout(300);
  const sec = () => page.evaluate(() => { const v = studio.views.song, r = v.over.getBoundingClientRect(); return studio.project.sections.map(s => ({ name: s.name, x: r.left + v.x(s.t) + 20, y: r.top + v.mini + v.parts / 2, bars: s.len / studio.project.bar })); });
  let s = await sec(); await page.mouse.click(s[0].x, s[0].y); await page.waitForTimeout(250); console.log('section', JSON.stringify(await t.menu())); await t.item(/Kind of section/); await page.waitForTimeout(250); console.log('kind', JSON.stringify(await t.menu())); await t.shot('d3-kind'); await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
  // copy it, then make the first an intro
  await page.mouse.click(s[0].x, s[0].y); await page.waitForTimeout(200); await t.item(/Add a copy right after/); await page.waitForTimeout(500); s = await sec(); console.log(JSON.stringify(s)); await t.shot('d3-two');
  await page.mouse.click(s[0].x, s[0].y); await page.waitForTimeout(200); await t.item(/Kind of section/); await page.waitForTimeout(200); await t.item(/^Intro/).catch(() => {}); await page.waitForTimeout(400); console.log('after "Intro":', JSON.stringify((await sec()).map(x => x.name)), await t.say());
  // double click on the section's name, to type one
  s = await sec(); await page.mouse.dblclick(s[0].x, s[0].y); await page.waitForTimeout(400); console.log('double click on a section:', JSON.stringify(await t.menu()), await page.evaluate(() => document.activeElement?.tagName + ' ' + (document.activeElement?.id || ''))); await page.keyboard.press('Escape');
  // the song's end: can I pull it longer?
  console.log('length', await page.evaluate(() => studio.length / 4)); const e = await page.evaluate(() => { const v = studio.views.song, r = v.over.getBoundingClientRect(); return { x: r.left + v.x(studio.length), y: r.top + v.mini + v.parts + v.bars / 2, y2: r.top + v.mini + v.parts / 2 }; }); for (const y of [e.y, e.y2]) { await page.mouse.move(e.x, y); await page.mouse.down(); await page.mouse.move(e.x + 100, y, { steps: 5 }); await page.mouse.up(); await page.waitForTimeout(300); } console.log('length after pulling the end', await page.evaluate(() => studio.length / 4));
  // a loop put behind the end makes the song longer?
  const g = await page.evaluate(() => { const v = studio.views.song, r = v.over.getBoundingClientRect(); return { x: r.left + v.x(studio.length + 1), y: r.top + v.y(2) + 10 }; }); await page.mouse.dblclick(g.x, g.y); await page.waitForTimeout(400); console.log('double click behind the end', JSON.stringify(await t.menu())); await page.keyboard.press('Escape');
  // tempo and key: click on them
  await page.click('#keyname'); await page.waitForTimeout(500); await t.shot('d3-key'); console.log(await page.evaluate(() => (document.querySelector('dialog[open]') || document.querySelector('#tool')).innerText.replace(/\n+/g, ' | ').slice(0, 900))); await page.keyboard.press('Escape');
});
