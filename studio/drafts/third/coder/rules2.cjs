// a rule typed into the Brain by hand: does it reach Claude, also in another song?
const { own } = require('./own.cjs');
(async () => {
  const l = await own(), { page } = l; await page.evaluate(() => studio.select([])); await page.click('#rail [data-v=brain]'); await page.waitForTimeout(600); const f = page.locator('.brain input[aria-label="Something the studio should know about you"]'); await f.scrollIntoViewIfNeeded(); await f.fill('My 808s are always dark, no reverb on drums'); await f.press('Enter'); await page.waitForTimeout(400); console.log('habits now', JSON.stringify(await page.evaluate(() => studio.brain.habits())));
  let r = await l.wish('give me a new bass line', { calls: [], answer: 'x' }); console.log('same song:', /How this person works:\n- .*808s/.test(l.prompt(r)), l.prompt(r).match(/How this person works:[^\n]*\n.*/)?.[0]);
  await page.click('#pick'); await page.waitForTimeout(400); await page.click('#menu button:has-text("Day One")'); await page.waitForFunction(() => studio.project?.title.includes('Day One')); await page.waitForTimeout(800); r = await l.wish('give me a new bass line', { calls: [], answer: 'x' }); console.log('other song:', /808s are always dark/.test(l.prompt(r))); await l.close();
})().catch(e => { console.error(e); process.exit(1); });
