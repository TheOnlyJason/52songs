// share of the sides in the hook, loss on one loudspeaker, and how many instruments stand in the same place
const { open } = require('/tmp/claude-0/s/704629355729/scratchpad/online/studio/test/page.cjs'), fs = require('fs');
(async () => {
  const t = await open({ width: 900, height: 700, claude: true }), { page } = t; await page.waitForFunction(() => window.studio?.booted, null, { timeout: 60000 }); await page.evaluate(() => studio.tools);
  for (const f of process.argv.slice(2)) {
    const r = await page.evaluate(async q => { const { renderParts } = await import('./render.js'), M = await import('./model.js'), p = M.prepare(JSON.parse(q)), s = p.sections.findLast(x => x.hook), to = Math.min(s.t + 8 * p.bar, s.t + s.len), ids = p.tracks.map(t => t.id), x = await renderParts(p, { from: s.t, to, tracks: ids, tail: 0.1 }); const g = ([l, r]) => { let m = 0, d = 0, a = 0; for (let i = 0; i < l.length; i++) { m += ((l[i] + r[i]) / 2) ** 2; d += ((l[i] - r[i]) / 2) ** 2; a += (l[i] ** 2 + r[i] ** 2) / 2; } return { side: d / (m + d) * 100, mono: 10 * Math.log10(m / a) }; }; const v = verse => { const S = p.sections.find(k => /verse/i.test(k.name)); return S; }; return { mix: g(x.mix), same: ids.filter(id => { const [l, r] = x.tracks[id]; let e = 0, d = 0; for (let i = 0; i < l.length; i += 3) { e += l[i] ** 2; d += (l[i] - r[i]) ** 2; } return e > 1e-6 && d < 1e-6 * e; }) }; }, fs.readFileSync(f, 'utf8'));
    console.log(f.split('/').pop().padEnd(16), `sides ${r.mix.side.toFixed(1)} %, on one loudspeaker ${r.mix.mono.toFixed(2)} dB, left = right: ${r.same.join(' ')}`);
  } await t.close();
})().catch(e => { console.error(e); process.exit(1); });
