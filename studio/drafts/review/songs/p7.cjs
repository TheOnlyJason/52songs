// In the page: a line with the word Canada is typed on a tune, then the line is opened again. What stands there?
const TREE = process.argv[2] || 'tree', { open } = require(`/tmp/claude-0/s/704629355729/scratchpad/review/${TREE}/studio/test/page.cjs`);
const init = () => { const sample = async () => ({ text: '' }); sample.limits = async () => ({}); sample.json = async () => ({}); window.mockMore = { sample }; };
(async () => {
  const t = await open({ width: 1366, height: 900, claude: true, init }), { page } = t; page.setDefaultTimeout(20000); try {
    await page.waitForFunction(() => window.studio?.booted && studio.words && studio.ghost, null, { timeout: 60000 }); await page.evaluate(() => studio.songs.make({ style: 'pop', title: 'Words' })); await page.waitForTimeout(500);
    await page.evaluate(async () => { studio.words.show({ section: 0, write: true }); await new Promise(r => setTimeout(r, 1200)); }); await page.evaluate(() => studio.words.sheet.field.select()); await page.keyboard.type('nada on the road to Canada'); await page.keyboard.press('Enter'); await page.waitForTimeout(400); await page.keyboard.press('Escape'); await page.waitForTimeout(200);
    const shown = await page.evaluate(() => { const s = studio.words.sheet, l = s.all[0]; const rows = [...document.querySelectorAll('.words .show')].map(e => e.textContent.trim()).filter(Boolean).slice(0, 2); s.write(l); return { rows, text: l.text }; }); await page.waitForTimeout(300); console.log(TREE, 'typed "nada on the road to Canada"; the page shows', JSON.stringify(shown.rows), '; opened again the field says', JSON.stringify(await page.evaluate(() => studio.words.sheet.field?.value)), 'errors', t.errors);
  } finally { await t.close(); }
})().catch(e => { console.error(e); process.exit(1); });
