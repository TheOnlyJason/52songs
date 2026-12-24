const { own } = require('./own.cjs');
(async () => {
  const l = await own(), { page } = l; const t0 = Date.now(); await page.evaluate(() => { const i = studio.project.sections.findIndex(s => s.name === 'Hook 2'); studio.views.song.sectionMenu(i).find(x => x?.label === 'Three other takes on this section').run(); }); await page.waitForFunction(() => studio.takes.open, null, { timeout: 15000 }); console.log('ms', Date.now() - t0); await page.waitForTimeout(500);
  console.log(await page.evaluate(() => document.querySelector('#take').innerText.replace(/\s+/g, ' '))); console.log(JSON.stringify(await page.evaluate(async () => { const { hunks } = await import('/takes/diff.js'), t = studio.takes.open; const base = t.lines[0].project; return t.versions.map((v, i) => ({ title: v.title, note: v.note, pieces: hunks(base, t.lines[i + 1].project).map(h => h.text) })); }), null, 1)); await l.shot('three.png'); await l.close();
})().catch(e => { console.error(e); process.exit(1); });
