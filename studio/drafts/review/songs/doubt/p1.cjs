// The Arranger's panel in the page: an R&B loop, "Length of the song: more" pressed once. Prints the length before and after.
const TREE = process.argv[2] || 'tree', { open } = require(`/tmp/claude-0/s/704629355729/scratchpad/review/${TREE}/studio/test/page.cjs`);
(async () => {
  const t = await open({ width: 1366, height: 900 }), { page } = t; try {
    await page.waitForFunction(() => window.studio?.booted, null, { timeout: 30000 });
    for (const style of ['rnb', 'lofi']) {
      await page.evaluate(async style => { await studio.songs.make({ style, title: `Test ${style}` }); }, style); await page.waitForTimeout(400); await page.evaluate(() => studio.shell.show('arrange')); await page.waitForSelector('.arr .rows');
      const now = () => page.evaluate(() => ({ length: [...document.querySelectorAll('.arr .step')].find(e => e.getAttribute('aria-label') === 'Length of the song')?.querySelector('output').textContent, rows: [...document.querySelectorAll('.arr .row')].map(r => `${r.querySelector('b').textContent} ${r.querySelector('small').textContent.split(',')[0]}`).join(', ') }));
      const a = await now(); await page.click('[data-k="secs+"]'); await page.waitForTimeout(200); const b = await now(); console.log(`${TREE}, ${style}: opens at ${a.length}, after "more" ${b.length}\n   ${a.rows}\n   ${b.rows}`);
      if (style === 'rnb' && TREE === 'tree') await page.screenshot({ path: '/tmp/claude-0/s/704629355729/scratchpad/review/songs/doubt/p1.png' });
    }
    console.log('errors', t.errors);
  } finally { await t.close(); }
})().catch(e => { console.error(e); process.exit(1); });
