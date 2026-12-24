// words for arranging by hand, in "Find anything"; and a new section name through the Brain
const { run, at, withClaude } = require('./kit.cjs');
run({ init: withClaude }, async (t, page) => {
  await t.newSong('trap'); await page.waitForTimeout(400);
  for (const w of ['insert bars', 'add bars', 'empty bars', 'new section', 'rename section', 'name this section', 'cut section', 'split section', 'marker', 'beat switch', 'tempo change', 'glue', 'merge', 'group', 'slip', 'bounce', 'resample', 'freeze', 'save sound', 'my sounds', 'template', 'add melody loop', 'midi file', 'import']) { await page.keyboard.press('f'); await page.waitForTimeout(70); await page.locator('#find-field').fill(w); await page.waitForTimeout(70); console.log(`${w}:`, JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('#find-list [role=option]')].slice(0, 3).map(e => `${e.children[1].textContent} [${e.children[2].textContent}]`)))); await page.keyboard.press('Escape'); await page.waitForTimeout(25); }
  await page.locator('#rail [data-v=brain]').click(); await page.waitForTimeout(700); const b = page.locator('.tool.brain button', { hasText: 'Part 1' }).first(); if (await b.count()) { await b.click(); await page.waitForTimeout(400); } await t.shot('g6-brain'); console.log(await page.evaluate(() => document.querySelector('#tool').innerText.replace(/\n+/g, ' | ').slice(0, 700)));
});
