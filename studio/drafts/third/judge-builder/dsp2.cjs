// like dsp.cjs, with a light channel (studio_place) where an instrument has only balance, send, ducking or a volume curve
const { open } = require('/tmp/claude-0/s/704629355729/scratchpad/online/studio/test/page.cjs'), fs = require('fs'), O = '/tmp/claude-0/s/704629355729/scratchpad/online/studio/';
const patch = () => { let s = fs.readFileSync(O + 'src/session.js', 'utf8'), a = "return this.shaped(t, t.id) ? ['/s_new', 'studio_strip', id"; if (s.split(a).length !== 2) throw new Error('session.js has changed'); return s.replace(a, "return this.shaped(t, t.id) ? ['/s_new', (t.strip && Object.keys(t.strip).length) || t.lines?.tone?.length ? 'studio_strip' : 'studio_place', id"); };
(async () => {
  for (const light of process.env.ONLY ? [process.env.ONLY === 'light'] : [false, true]) {
    const t = await open({ width: 900, height: 700, claude: true }), { page } = t;
    if (light) { const s = patch(), defs = JSON.stringify({ ...JSON.parse(fs.readFileSync(O + 'vendor/synthdefs.json', 'utf8')), ...JSON.parse(fs.readFileSync(__dirname + '/defs/extra.json', 'utf8')) }), e = fs.readFileSync(O + 'src/engine.js', 'utf8').replace("'studio_strip', 'studio_handover'", "'studio_strip', 'studio_place', 'studio_handover'"); await page.route('**/session.js', r => r.fulfill({ status: 200, contentType: 'text/javascript', body: s })); await page.route('**/engine.js', r => r.fulfill({ status: 200, contentType: 'text/javascript', body: e })); await page.route('**/synthdefs.json', r => r.fulfill({ status: 200, contentType: 'application/json', body: defs })); await page.reload(); }
    await page.waitForFunction(() => window.studio?.booted, null, { timeout: 60000 }); await page.evaluate(() => studio.tools); await page.waitForTimeout(3000);
    const cdp = await t.browser.newBrowserCDPSession(), cpu = async () => (await cdp.send('SystemInfo.getProcessInfo')).processInfo.reduce((a, p) => a + p.cpuTime, 0);
    for (let k = 0; k < (+process.env.N || 3); k++) for (const f of process.argv.slice(2)) {
      const a = await cpu(), r = await page.evaluate(async q => { const { renderParts } = await import('./render.js'), M = await import('./model.js'), p = M.prepare(JSON.parse(q)), s = p.sections.findLast(x => x.hook), to = Math.min(s.t + 16 * p.bar, s.t + s.len), x = await renderParts(p, { from: s.t, to, tracks: [], tail: 0.1 }); let e = 0; for (const c of x.mix) for (let i = 0; i < c.length; i++) e += c[i] ** 2; return [(to - s.t) * 60 / p.bpm, 10 * Math.log10(e / x.mix[0].length / 2)]; }, fs.readFileSync(f, 'utf8')), b = await cpu();
      console.log(light ? 'light' : 'now  ', f.split('/').pop().padEnd(18), `${((b - a)).toFixed(2)} s for ${r[0].toFixed(1)} s`, `${((b - a) / r[0] * 100).toFixed(1)} % of real time, level ${r[1].toFixed(2)} dB`);
    }
    if (t.errors.length) console.log(t.errors.slice(0, 3)); await t.close();
  }
})().catch(e => { console.error(e); process.exit(1); });
