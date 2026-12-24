// where the time goes: drawing, handing over, encoding, sound; page thread against worker; 1080 against 720
const { open } = require('/tmp/claude-0/s/704629355729/scratchpad/online/studio/test/page.cjs'), serve = require('./serve.cjs'), os = require('os');
(async () => {
  const t = await open({ width: 1000, height: 700, claude: true }), { page } = t; await serve(page); page.setDefaultTimeout(600000); await page.waitForFunction(() => window.studio?.booted && studio.shell.tools.size > 9 && studio.takes, null, { timeout: 30000 }); console.log('load', os.loadavg().map(x => x.toFixed(1)).join(' '));
  const r = await page.evaluate(async () => {
    const { fonts, sceneOf, soundOf } = await import('/clip/make.mjs'), { painter } = await import('/clip/paint.mjs'); await fonts(); const p = studio.project, from = 136, to = 136 + 68, scene = sceneOf(p, { from, to, say: 'me, every monday' }), frame = painter(scene), out = {}, N = 60, now = () => performance.now();
    for (const [w, h] of [[1080, 1920], [720, 1280]]) {
      const c = new OffscreenCanvas(w, h), g0 = c.getContext('2d', { alpha: false }), g = w === 1080 ? g0 : new Proxy(g0, { get(o, k) { if (k === 'setTransform') return (a, b, cc, d, e, f) => o.setTransform(a * w / 1080, b, cc, d * w / 1080, e * w / 1080, f * w / 1080); const v = o[k]; return typeof v === 'function' ? v.bind(o) : v; }, set(o, k, v) { o[k] = v; return true; } });
      let t0 = now(); for (let i = 0; i < N; i++) { frame(g, from + 4 + i * 0.1); g0.getImageData(0, 0, 1, 1); } out[`${w} draw and raster ms/frame`] = +((now() - t0) / N).toFixed(1);
      for (const [name, conf] of [['avc quality', { codec: 'avc1.640028', latencyMode: 'quality' }], ['avc realtime', { codec: 'avc1.640028', latencyMode: 'realtime' }], ['avc main', { codec: 'avc1.4d0028', latencyMode: 'quality' }], ['vp8', { codec: 'vp8', latencyMode: 'realtime' }]]) {
        let bytes = 0, done = 0; const enc = new VideoEncoder({ output: k => { bytes += k.byteLength; done++; }, error: e => { out[name + ' error'] = e.message; } }); enc.configure({ width: w, height: h, bitrate: 9e6, framerate: 30, ...conf }); t0 = now(); let hand = 0;
        for (let i = 0; i < N; i++) { frame(g, from + 4 + i / 30 / scene.spb); const a = now(), f = new VideoFrame(c, { timestamp: i * 33333, duration: 33333 }); hand += now() - a; enc.encode(f, { keyFrame: i === 0 }); f.close(); while (enc.encodeQueueSize > 4) await new Promise(ok => { enc.addEventListener('dequeue', ok, { once: true }); setTimeout(ok, 20); }); } await enc.flush(); out[`${w} ${name} ms/frame, all`] = +((now() - t0) / N).toFixed(1); out[`${w} ${name} KB/frame`] = Math.round(bytes / N / 1000); enc.close(); }
    }
    let t0 = now(); await soundOf(p, from, to); out['sound of 24.3 s, ms'] = Math.round(now() - t0); t0 = now(); await soundOf(p, from, from + 28); out['sound of 10 s, ms'] = Math.round(now() - t0); return out;
  }); console.log(JSON.stringify(r, null, 1)); console.log('load', os.loadavg().map(x => x.toFixed(1)).join(' ')); await t.close();
})().catch(e => { console.error(e); process.exit(1); });
