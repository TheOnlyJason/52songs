// what the Arranger's plan lets a hand do: lengths, names, new parts
const { run, at, withClaude } = require('./kit.cjs');
run({ init: withClaude }, async (t, page) => {
  await t.newSong('trap'); await page.waitForTimeout(500); await page.locator('.next button', { hasText: 'Build' }).click(); await page.waitForTimeout(2500); console.log(await page.evaluate(() => studio.project.sections.map(s => `${s.name} ${s.len / 4}`).join(', '))); await t.shot('l1-built');
  await page.locator('#rail [data-v=arrange]').click(); await page.waitForTimeout(1200); await t.shot('l1-arrange'); console.log(await page.evaluate(() => document.querySelector('#tool').innerText.replace(/\n+/g, ' | ').slice(0, 1600)));
  await page.locator('#tool .row, #tool button', { hasText: /^Verse 1/ }).first().click(); await page.waitForTimeout(600); await t.shot('l1-verse'); console.log('Verse 1 opened:', await page.evaluate(() => document.querySelector('#tool').innerText.replace(/\n+/g, ' | ').slice(300, 1700)));
  console.log(await page.evaluate(() => [...document.querySelectorAll('#tool button, #tool input, #tool select')].filter(e => e.offsetParent).map(e => (e.getAttribute('aria-label') || e.title || e.textContent).trim().replace(/\s+/g, ' ')).slice(0, 70).join(' ; ')));
});
