// the strip of sections: right click on its name, what does it offer; "Kind of section: Chorus", does name or colour change? a double click on it?
const { run, withClaude } = require('../maker/kit.cjs'); const P = __dirname + '/pics/';
run({ init: withClaude, width: 1366, height: 768 }, async (t, page) => {
  await t.newSong('trap'); await page.keyboard.press('Space'); await page.waitForTimeout(400);
  const at = await page.evaluate(() => { const v = studio.views.song, r = v.over.getBoundingClientRect(); return { x: r.left + v.x(10), top: r.top, rows: v.top }; }); const strip = 147;
  await page.mouse.click(at.x, strip, { button: 'right' }); await page.waitForTimeout(400); console.log('STRIP MENU', JSON.stringify(await t.menu())); await page.screenshot({ path: P + '15-strip.png' });
  const kind = page.locator('[role^=menuitem]', { hasText: /Kind of section/ }); if (await kind.count()) { await kind.first().click(); await page.waitForTimeout(300); console.log('KINDS', JSON.stringify(await t.menu())); await page.locator('[role^=menuitem]', { hasText: /Chorus|Hook/ }).first().click(); await page.waitForTimeout(500); }
  console.log(JSON.stringify(await page.evaluate(() => ({ sections: studio.project.sections, brain: studio.brain.facts.sections.map(s => [s.name, s.kind, s.hook]), say: document.querySelector('#say')?.innerText })))); await page.screenshot({ path: P + '15-kind.png' });
  await page.mouse.dblclick(at.x, strip); await page.waitForTimeout(400); console.log('DOUBLE CLICK', JSON.stringify(await page.evaluate(() => ({ active: document.activeElement?.tagName, sections: studio.project.sections.length, loop: studio.state.loop, menu: !!document.querySelector('#menu:not([hidden]) button') }))));
});
