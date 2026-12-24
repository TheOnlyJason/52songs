// side chain in how many clicks; what the page offers
const { run, at, withClaude } = require('./kit.cjs');
run({ init: withClaude }, async (t, page) => {
  await t.newSong('trap'); await page.keyboard.press('Space'); await page.waitForTimeout(300); console.log('ducks already?', JSON.stringify(await page.evaluate(() => studio.project.tracks.map(k => [k.name, k.duck || null]))));
  t.reset(); await t.click('#desks button:has-text("Mixer")'); await page.waitForTimeout(300); await t.click('#desk-mixer button.nm:has-text("Dark choir")'); await t.click('#desk-mixer button:has-text("Make room")'); await page.waitForTimeout(400); await t.shot('e1-room'); console.log(await page.evaluate(() => [...document.querySelectorAll('#desk-mixer .det button, #desk-mixer .det input, #desk-mixer .det select')].filter(e => e.offsetParent).map(e => `${e.tagName} ${(e.getAttribute('aria-label') || e.textContent).trim()}`).join(' | ')));
  const b = page.locator('#desk-mixer .det button.field').first(); if (await b.count()) { await b.click(); t.count.clicks++; await page.waitForTimeout(250); console.log(JSON.stringify(await t.menu())); await t.item(/Kick/); await page.waitForTimeout(400); console.log(JSON.stringify(t.count), JSON.stringify(await page.evaluate(() => studio.project.tracks.find(k => k.name === 'Dark choir').duck))); await page.waitForTimeout(1500); await t.shot('e1-ducked'); }
});
