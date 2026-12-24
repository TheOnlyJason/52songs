// would the page's own Mix Doctor have caught what Claude's change did to the mix? before and after the festival wish
const { own } = require('./own.cjs'); const F = require('./scenes/festB.js').steps[0].calls;
(async () => {
  const l = await own(), { page } = l; await page.evaluate(() => studio.select([]));
  const check = async () => { const t0 = Date.now(); await page.evaluate(() => { studio.shell.show('doctor'); }); await page.waitForTimeout(300); await page.evaluate(() => studio.doctor.listen()); await page.waitForFunction(() => studio.doctor.result && !['busy', 'fixing', 'mending'].includes(studio.doctor.state), null, { timeout: 180000 }); const r = await page.evaluate(() => ({ state: studio.doctor.state, found: studio.doctor.result.found.map(f => `${f.kind}: ${f.title} | fix: ${f.fix?.title || '-'}`) })); return { s: (Date.now() - t0) / 1000, ...r }; };
  console.log('BEFORE', JSON.stringify(await check(), null, 1));
  await l.wish('make the hook hit like a festival', { calls: [F[2]], answer: 'Done.' }); await page.waitForTimeout(500);
  console.log('AFTER CLAUDE', JSON.stringify(await check(), null, 1)); await l.shot('doctor-after.png'); console.log((await page.evaluate(() => document.querySelector('.doctor')?.innerText || '')).slice(0, 1800)); console.log('errors', l.errors); await l.close();
})().catch(e => { console.error(e); process.exit(1); });
