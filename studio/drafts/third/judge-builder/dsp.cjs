// node dsp.cjs SONG.json ...   processor seconds that one second of music costs in the engine (offline, so nothing is drawn), three runs each
const { open } = require('/tmp/claude-0/s/704629355729/scratchpad/online/studio/test/page.cjs'), fs = require('fs');
(async () => {
  const t = await open({ width: 900, height: 700, claude: true }), { page } = t; await page.waitForFunction(() => window.studio?.booted, null, { timeout: 60000 }); await page.evaluate(() => studio.tools); await page.waitForTimeout(3000);
  const cdp = await t.browser.newBrowserCDPSession(), cpu = async () => (await cdp.send('SystemInfo.getProcessInfo')).processInfo.reduce((a, p) => a + p.cpuTime, 0);
  for (let k = 0; k < (+process.env.N || 3); k++) for (const f of process.argv.slice(2)) {
    const a = await cpu(), r = await page.evaluate(async q => { const { renderParts } = await import('./render.js'), M = await import('./model.js'), p = M.prepare(JSON.parse(q)), s = p.sections.findLast(x => x.hook), to = Math.min(s.t + 16 * p.bar, s.t + s.len); await renderParts(p, { from: s.t, to, tracks: [], tail: 0.1 }); return (to - s.t) * 60 / p.bpm; }, fs.readFileSync(f, 'utf8')), b = await cpu();
    console.log(f.split('/').pop().padEnd(18), `${r.toFixed(1)} s of music`, `${((b - a)).toFixed(2)} s processor`, `${((b - a) / r * 100).toFixed(1)} % of real time`);
  }
  await t.close();
})().catch(e => { console.error(e); process.exit(1); });
