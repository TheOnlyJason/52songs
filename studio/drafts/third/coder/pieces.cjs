const { own } = require('./own.cjs'); const F = require('./scenes/festB.js').steps[0].calls;
(async () => {
  const l = await own(), { page } = l; await page.evaluate(() => studio.select([])); await l.wish('make the hook hit like a festival', { calls: [F[2]], answer: 'The hooks now have wide synth stabs, a riser before them and one beat of silence before the drop.\nNext: More bass | Only the last hook' });
  await page.click('#take button:has-text("What changed")'); await page.waitForTimeout(500); await l.shot('pieces-1.png'); console.log(await page.evaluate(() => [...document.querySelectorAll('#take [role=switch], #take input[type=checkbox], .takes-pieces li, .pieces *')].map(e => e.innerText || e.getAttribute('aria-label')).filter(Boolean).slice(0, 40)));
  console.log(await page.evaluate(() => { const a = [...document.querySelectorAll('body *')].filter(e => e.offsetParent && /Drums: tone/i.test(e.innerText || '') && e.children.length < 6); return a.map(e => `${e.tagName}.${e.className}: ${e.innerText.slice(0, 80)}`).slice(0, 6); }));
  // switch the pieces off one by one with real clicks, and time it
  const n = await page.evaluate(() => document.querySelectorAll('#take [aria-pressed], #take [role=checkbox], #take [role=switch]').length); console.log('switches', n); await l.close();
})().catch(e => { console.error(e); process.exit(1); });
