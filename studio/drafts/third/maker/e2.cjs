// a filter sweep over the keys drawn on the timeline; seen afterwards?
const { run, at, withClaude } = require('./kit.cjs');
run({ init: withClaude }, async (t, page) => {
  await t.newSong('trap'); await page.keyboard.press('Space'); await page.waitForTimeout(300); t.reset();
  await t.click('#track-keys'); await page.waitForTimeout(300); await t.click('dialog[open] button:has-text("Draw its balance or filter")'); await page.waitForTimeout(500);
  const pt = async (b, f) => { const p = await page.evaluate(([b, f]) => { const v = studio.views.song, i = studio.project.tracks.findIndex(t => t.id === 'keys'), r = v.over.getBoundingClientRect(), y = v.y(i) + 3, h = v.rowH - 7; return { x: r.left + v.x(b), y: r.top + y + h * (1 - f / 2) }; }, [b, f]); await page.mouse.click(p.x, p.y); t.count.clicks++; await page.waitForTimeout(200); };
  await pt(0.3, 0.3); await pt(16, 1); await t.shot('e2-curve'); console.log(JSON.stringify(await page.evaluate(() => studio.project.tracks.find(k => k.id === 'keys').lines)), JSON.stringify(t.count));
  console.log(await page.evaluate(() => [...document.querySelectorAll('.curvebar button')].map(b => b.textContent))); await page.locator('.curvebar button', { hasText: 'Done' }).click(); await page.waitForTimeout(400); await t.shot('e2-done');
});
