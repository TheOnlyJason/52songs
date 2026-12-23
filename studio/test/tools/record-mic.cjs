// node studio/test/tools/record-mic.cjs   recording: what was sung lands on its beat. The microphone is the engine itself, a known time later (loop), or a file that Chromium plays as its microphone
const { open } = require('../page.cjs'), { ok, shelf, ready, failed, HELP } = require('./record.cjs'); const near = (a, b, e) => Math.abs(a - b) <= e;
/** getUserMedia gives what the engine plays, `ms` later and `gain` as loud, with the person's own sounds in it: window.sing(beats) */
const loop = page => page.addInitScript(() => { window.way = { ms: 87, gain: 1 }; navigator.mediaDevices.getUserMedia = async c => { window.asked = c; const pl = studio.player; await pl.wake(); const { ctx } = pl, d = ctx.createDelay(1), g = ctx.createGain(), out = ctx.createMediaStreamDestination(); d.delayTime.value = way.ms / 1000; g.gain.value = way.gain; pl.engine.sc.node.connect(d); d.connect(g).connect(out); window.air = out; return out.stream; }; });
(async () => {
  const t = await open({ width: 1366, height: 800, claude: true }), { page } = t, ev = (f, a) => page.evaluate(f, a); await loop(page); await shelf(page); await page.reload(); await ready(page);
  // a song of clicks, recorded back
  const r = await ev(async () => {
    const { rec, mic } = studio.record, out = {}; await mic.open({}); out.mic = mic.state; const b0 = rec.bridge.bind(rec); rec.bridge = g => { const a = b0(g); window.heard = a; return a; }; const c = await rec.measure(); { const s = heard?.song, m = heard?.mic[0]; const ix = (x, th) => { const o = []; let q = 0; for (let i = 0; i < x.length && o.length < 14; i++) { if (Math.abs(x[i]) > th) { if (q > 60 || !o.length) o.push([i, +x[i].toExponential(1)]); q = 0; } else q++; } return o; }; out.dbg = heard && { n: s.length, sm: ix(s, 1e-6), mm: ix(m, 1e-3), two: heard.rate }; } out.test = c; out.delay = rec.delay; return out;
  }); console.log(JSON.stringify(r)); ok(r.test.kind === 'clicks' && r.test.n >= 7, `the test finds its clicks (${JSON.stringify(r.test)})`);
  await t.close(); console.log(failed() ? `${failed()} failed` : 'all passed'); process.exit(failed() ? 1 : 0);
})().catch(e => { console.log('FAIL', e.stack || e); process.exit(1); });
