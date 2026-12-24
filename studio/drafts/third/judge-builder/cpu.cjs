// node cpu.cjs SONG.json ...   how much processor the hook of a song takes while it plays, and how long 8 bars take to compute
const { open } = require('/tmp/claude-0/s/704629355729/scratchpad/online/studio/test/page.cjs'), fs = require('fs');
(async () => {
  for (const f of process.argv.slice(2)) {
    const t = await open({ width: 1366, height: 768, claude: true }), { page } = t; await page.waitForFunction(() => window.studio?.booted && studio.songs, null, { timeout: 60000 }); await page.evaluate(() => studio.tools);
    const why = await page.evaluate(async q => { const M = await import('./model.js'); const r = M.checked(JSON.parse(q)); if (!r) return 'refused'; await studio.songs.start(r); return null; }, fs.readFileSync(f, 'utf8')).catch(e => e.message.slice(0, 200)); if (why) console.log('  start:', why);
    await page.waitForFunction(() => /^o/.test(studio.state.week), null, { timeout: 30000 }); await page.waitForTimeout(500);
    const hook = await page.evaluate(() => { const s = studio.project.sections.findLast(x => x.hook) || studio.project.sections[0]; studio.player.setLoop([s.t, s.t + s.len]); studio.player.seek(s.t); return [s.name, s.t, s.len]; });
    const cdp = await t.browser.newBrowserCDPSession(), cpu = async () => (await cdp.send('SystemInfo.getProcessInfo')).processInfo, load = async ms => { const a = await cpu(), at = Date.now(); await page.waitForTimeout(ms); const b = await cpu(), span = (Date.now() - at) / 1000; return b.reduce((x, p) => x + p.cpuTime - (a.find(q => q.id === p.id)?.cpuTime ?? p.cpuTime), 0) / span * 100; };
    await page.evaluate(() => studio.player.play()); await page.waitForFunction(() => studio.player.playing && studio.player.peak > 0.01, null, { timeout: 60000 }); await page.waitForTimeout(3000);
    const on = await load(9000), m = await page.evaluate(() => { const x = studio.player.engine.sc.getMetrics?.() || {}; return Object.fromEntries(Object.entries(x).filter(([k]) => /late|drop|cpu|load|peak|node|synth|under|glitch|avg/i.test(k))); }); await page.evaluate(() => studio.player.stop()); await page.waitForTimeout(1500); const off = await load(3000);
    const r = await page.evaluate(async () => { const { renderParts } = await import('./render.js'), p = studio.project, s = p.sections.findLast(x => x.hook), t0 = performance.now(); await renderParts(p, { from: s.t, to: Math.min(s.t + 8 * p.bar, s.t + s.len), tracks: [] }); return { ms: Math.round(performance.now() - t0), secs: Math.min(8 * p.bar, s.len) * 60 / p.bpm }; });
    console.log(f.split('/').pop(), JSON.stringify(hook), `plays ${Math.round(on)} %, stands ${Math.round(off)} %, ${r.secs.toFixed(1)} s computed in ${r.ms} ms`, JSON.stringify(m).slice(0, 700), 'errors', t.errors.slice(0, 2)); await t.close();
  }
})().catch(e => { console.error(e); process.exit(1); });
