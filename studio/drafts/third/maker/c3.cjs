// the instrument's own panel in the timeline; the Sound Finder: knobs, own sounds, favourites, saving a sound of one's own
const { run, at, withClaude } = require('./kit.cjs');
run({ init: withClaude }, async (t, page) => {
  await t.newSong('trap'); await page.keyboard.press('Space'); await page.waitForTimeout(300);
  await page.click('#track-lead'); await page.waitForTimeout(400); await t.shot('c3-trackpanel'); console.log('panel of an instrument:', await page.evaluate(() => [...document.querySelectorAll('dialog[open] button')].map(b => (b.getAttribute('aria-label') || b.textContent).trim())));
  await page.locator('dialog[open] button', { hasText: 'Another sound' }).click(); await page.waitForTimeout(900); await t.shot('c3-sounds');
  console.log(await page.evaluate(() => [...document.querySelectorAll('#tool button, #tool input, #tool select, #tool summary')].filter(e => e.offsetParent).slice(0, 80).map(e => `${e.tagName}.${e.className} | ${(e.getAttribute('aria-label') || e.textContent || e.placeholder).trim().replace(/\s+/g, ' ').slice(0, 90)} | ${e.title || ''}`).join('\n')));
  // right click on a result
  await page.locator('.sounds li').first().click({ button: 'right' }).catch(() => {}); await page.waitForTimeout(300); console.log('right click on a result', JSON.stringify(await t.menu())); await page.keyboard.press('Escape');
  const shape = page.locator('.sounds summary, .sounds button', { hasText: 'Shape' }).first(); if (await shape.count()) { await shape.click(); await page.waitForTimeout(400); await t.shot('c3-shape'); }
});
