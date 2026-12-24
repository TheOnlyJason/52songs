// the staged songs without a finish, with the curve of the whole mix, then the page's own "Finish the sound" on top
const { open } = require('/tmp/claude-0/s/704629355729/scratchpad/online/studio/test/page.cjs'), fs = require('fs');
(async () => {
  const t = await open({ width: 900, height: 700, claude: true }), { page } = t; await page.waitForFunction(() => window.studio?.booted, null, { timeout: 60000 }); await page.evaluate(() => studio.tools);
  for (const s of ['pop', 'trap', 'house']) { const p = JSON.parse(fs.readFileSync(`proj/${s}-E.json`, 'utf8')), { finish, ...brain } = p.brain || {}, raw = { ...p, brain, mix: { room: p.mix.room, lines: p.mix.lines } };
    const r = await page.evaluate(async q => { const { finish } = await import('./doctor/finishing.js'), M = await import('./model.js'), t0 = performance.now(), f = await finish(M.prepare(q)); return { p: JSON.stringify(M.pack(f.project)), ms: Math.round(performance.now() - t0), mark: JSON.stringify(f.mark || {}).slice(0, 300) }; }, raw); const { unpack } = await import('/tmp/claude-0/s/704629355729/scratchpad/online/studio/src/model.js'); fs.writeFileSync(`proj/${s}-F.json`, JSON.stringify(unpack(JSON.parse(r.p)))); console.log(s, r.ms, 'ms', JSON.stringify(JSON.parse(r.p).mix).slice(0, 420)); }
  await t.close();
})().catch(e => { console.error(e); process.exit(1); });
