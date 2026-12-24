const { start } = require('./lib.cjs');
(async () => { const t = await start(), { page, say } = t; const z = () => page.evaluate(() => JSON.stringify({ song: +studio.views.song.zx.toFixed(2), notes: studio.views.notes ? +studio.views.notes.zx.toFixed(2) : null, panel: studio.state.panel }));
  for (const d of ['rack', 'mixer', 'words', 'notes']) { await page.evaluate(d => studio.shell.go(d), d); await page.waitForTimeout(300); const a = await z(); const r = await say('zoom in'); await page.waitForTimeout(200); console.log(d, a, '->', r.text, await z()); const r2 = await say('zoom out'); console.log('   ', r2.text, await z()); }
  await page.evaluate(() => { studio.shell.go('mixer'); studio.set({ snap: 'auto' }); }); console.log(await say('set the grid to 16').then(r => r.text), await page.evaluate(() => [studio.state.snap, studio.state.rsnap, studio.views.rack?.res ?? studio.state.res].join()));
  await t.close(); })().catch(e => { console.error(e); process.exit(1); });
