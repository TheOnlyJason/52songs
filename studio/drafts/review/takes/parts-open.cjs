// node parts-open.cjs [tree|before]: eight changes in week 1; in the panel Changes the parts of N older ones are open. How long does the page stand still each time something changes?
const WHICH = process.argv[2] || 'tree', { open } = require(`/tmp/claude-0/s/704629355729/scratchpad/review/${WHICH}/studio/test/page.cjs`);
(async () => {
  const t = await open({ width: 1366, height: 768 }), { page } = t; await page.waitForFunction(() => window.studio?.booted, null, { timeout: 20000 }); await page.evaluate(async () => { window.O = await import('/ops.js'); await studio.sounds.ready; await studio.takes.ready; if (studio.brain) studio.brain.audition = null; });
  await page.evaluate(async () => { const tune = ['Bass', 'Guitars', 'Harmony', 'Synth chords']; for (let i = 0; i < 8; i++) { const v = (...o) => ({ project: O.apply(studio.project, o).project }); studio.takes.propose({ tool: 'arrange', title: `Change ${i}`, versions: [v({ op: 'transpose', tracks: tune[i % 4], bars: studio.project.sections[i].name, by: 2 }, { op: 'level', tracks: tune[(i + 1) % 4], db: -2 }, { op: 'clear', tracks: 'Drums', bars: `${20 + i}-${22 + i}` })] }); await new Promise(r => setTimeout(r, 30)); studio.takes.keep(); await new Promise(r => setTimeout(r, 30)); } });
  await page.waitForTimeout(3500); console.log('folded:', await page.evaluate(() => studio.takes.list.filter(t => t.folded).length), 'of', await page.evaluate(() => studio.takes.list.length)); await page.click('#rail [data-v=takes]'); await page.waitForTimeout(300);
  for (const n of [0, 1, 2, 3, 4, 6]) {
    await page.evaluate(n => { const li = [...document.querySelectorAll('.takes-all li')].reverse(); li.forEach((e, i) => { const b = e.querySelector('[data-do=parts]'); if ((b.getAttribute('aria-expanded') === 'true') !== i < n) b.click(); }); }, n).catch(e => console.log(e.message));
    // the list is drawn anew with every press, so the buttons are looked up one by one
    await page.evaluate(async n => { for (let i = 0; i < studio.takes.list.length; i++) { const id = studio.takes.list[i].id, b = document.querySelector(`.takes-all li[data-id="${id}"] [data-do=parts]`); if ((b.getAttribute('aria-expanded') === 'true') !== i < n) b.click(); } }, n);
    const ms = await page.evaluate(() => { const l = []; for (let i = 0; i < 7; i++) { const t0 = performance.now(); studio.takes.tell(); l.push(performance.now() - t0); } return Math.round(l.sort((a, b) => a - b)[3]); }); console.log(`${WHICH}: parts of ${n} older changes open (${await page.evaluate(() => document.querySelectorAll('.takes-what-all').length)} lists): ${ms} ms for every message to the list`);
  }
  console.log('errors:', t.errors.slice(0, 3)); await t.close(); process.exit(0);
})().catch(e => { console.log(`FAIL ${e.stack}`); process.exit(1); });
