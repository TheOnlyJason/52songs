const { open } = require('../page.cjs'); let bad = 0; const ok = (c, name, more = '') => { if (!c) bad++; if (!c || process.env.ALL) console.log(`${c ? 'ok  ' : 'FAIL'} ${name} ${JSON.stringify(more)}`); };
(async () => {
  const t = await open({ width: 1366, height: 768 }), { page } = t; await page.waitForFunction(() => window.studio?.booted); const r = await page.evaluate(async () => {
    const wait = ms => new Promise(r => setTimeout(r, ms)), P = studio.player, own = AudioBuffer.prototype.getChannelData, out = {}; let asked = 0; AudioBuffer.prototype.getChannelData = function (k) { asked++; return own.call(this, k); };
    await P.play(0); await wait(500); out.asked = asked; P.stop(); await wait(300); P.retire(); await P.quick(); await wait(300); const nodes = P.engine.alloc.nextNode; await P.play(140); await wait(900); out.on = P.playing; out.peak = P.peak ?? null; out.nodes = nodes; const m = P.meter, w = new Float32Array(2048); let top = 0; for (let i = 0; i < 20; i++) { m.getFloatTimeDomainData(w); for (const v of w) top = Math.max(top, Math.abs(v)); await wait(20); } out.top = top; P.stop(); return out;
  });
  ok(r.asked < 2000, 'the browser is not asked for every single sample of a sound', r.asked); ok(r.on && r.top > 0.01, 'after a change to the quick engine the song sounds', r); ok(!t.errors.length, 'and nothing of the old one is sent to the new one', t.errors); console.log(bad ? `${bad} wrong` : 'all right'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL', e.stack || e); process.exit(1); });
