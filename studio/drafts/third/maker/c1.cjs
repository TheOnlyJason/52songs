// the mixer: slots, knobs, right click on a knob, what can be a curve
const { run, at, withClaude } = require('./kit.cjs');
run({ init: withClaude }, async (t, page) => {
  await t.newSong('trap'); await page.keyboard.press('Space'); await page.waitForTimeout(300);
  await page.locator('#desks button', { hasText: 'Mixer' }).click(); await page.waitForTimeout(700); await t.shot('c1-mixer');
  console.log(await page.evaluate(() => [...document.querySelectorAll('#desk-mixer button, #desk-mixer input, #desk-mixer select, #desk-mixer [role=slider]')].filter(e => e.offsetParent).map(e => `${e.tagName} ${e.className} | ${(e.getAttribute('aria-label') || e.textContent).trim().replace(/\s+/g, ' ')} | ${e.title || ''}`).join('\n')));
});
