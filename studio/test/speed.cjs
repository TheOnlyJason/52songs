// node studio/test/speed.cjs [folder=studio/dist] [line ...]: how long until the published page shows, works and sounds (studio/README.md, "Speed")
const h2 = require('http2'), fs = require('fs'), os = require('os'), path = require('path'), zlib = require('zlib'), { execFileSync } = require('child_process');
const { TYPES } = require('./page.cjs'), [dir = path.join(__dirname, '../dist'), ...only] = process.argv.slice(2);
const LINES = { cable: { ms: 15, mbit: 80, cpu: 1 }, slow: { ms: 150, mbit: 1.6, cpu: 1 }, phone: { ms: 80, mbit: 9, cpu: 4, touch: true } }, sleep = ms => new Promise(r => setTimeout(r, ms));
const WARM = /\.(js|css|json|html|txt)$/, PLAIN = Boolean(process.env.PLAIN);   // PLAIN=1: a server that does not compress

function serve(root, line, log) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'speed-')), key = `${d}/k.pem`, cert = `${d}/c.pem`; execFileSync('openssl', ['req', '-x509', '-newkey', 'ec', '-pkeyopt', 'ec_paramgen_curve:prime256v1', '-nodes', '-keyout', key, '-out', cert, '-days', '2', '-subj', '/CN=localhost'], { stdio: 'ignore' });
  const srv = h2.createSecureServer({ key: fs.readFileSync(key), cert: fs.readFileSync(cert) }), packed = new Map(); fs.rmSync(d, { recursive: true }); let free = 0;
  srv.on('stream', async (s, h) => {
    s.on('error', () => {}); const u = decodeURIComponent(h[':path'].split('?')[0]), f = path.join(root, path.normalize(u === '/' ? '/index.html' : u)); await sleep(line.ms); if (s.destroyed) return; if (h[':method'] === 'HEAD') { s.respond({ ':status': 200 }); return s.end(); } if (!fs.existsSync(f)) { s.respond({ ':status': 404 }); return s.end(); }
    if (!packed.has(f)) packed.set(f, WARM.test(f) && !PLAIN ? zlib.gzipSync(fs.readFileSync(f), { level: 6 }) : fs.readFileSync(f)); const b = packed.get(f); log.push([u, b.length]);
    s.respond({ ':status': 200, 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'max-age=600', ...(WARM.test(f) && !PLAIN ? { 'content-encoding': 'gzip' } : {}) });
    for (let i = 0; i < b.length && !s.destroyed; i += 8192) { const c = b.subarray(i, i + 8192); free = Math.max(free, performance.now()) + c.length * 8 / (line.mbit * 1000); const w = free - performance.now(); if (w > 1) await sleep(w); if (!s.destroyed) s.write(c); } s.end();
  });
  return new Promise(ok => srv.listen(0, '127.0.0.1', () => ok({ url: `https://127.0.0.1:${srv.address().port}/`, stop: () => srv.close() })));
}

const watch = () => {
  const t = window.__t = { long: 0 }; new PerformanceObserver(l => { for (const e of l.getEntries()) t.long += e.duration; }).observe({ type: 'longtask', buffered: true });
  const look = () => { const a = window.studio; if (a?.project && !t.song) { t.song = performance.now(); } if (a?.booted && !t.tools) t.tools = performance.now(); if (a?.player.peak > 0.001 && !t.sound) t.sound = performance.now(); if (!t.sound || !t.tools) requestAnimationFrame(look); }; look();
};

async function one(b, name) {
  const line = LINES[name], log = [], s = await serve(dir, line, log), c = await b.newContext({ ignoreHTTPSErrors: true, viewport: line.touch ? { width: 390, height: 780 } : { width: 1366, height: 768 }, hasTouch: !!line.touch, isMobile: !!line.touch }), p = await c.newPage(); await p.route(/fonts\.g/, r => r.abort()); await p.addInitScript(watch);
  if (line.cpu > 1) await (await c.newCDPSession(p)).send('Emulation.setCPUThrottlingRate', { rate: line.cpu });
  await p.goto(s.url, { waitUntil: 'commit' }); await p.waitForFunction(() => window.__t?.song, null, { timeout: 60000 }); const kbSong = log.reduce((a, l) => a + l[1], 0) / 1000;
  const wait = Number(process.env.WAIT || 0); if (wait) await sleep(wait); const t0 = await p.evaluate(() => { const t = performance.now(); document.querySelector('#play').click(); return t; });
  await p.waitForFunction(() => window.__t.sound && window.__t.tools, null, { timeout: 90000 }); const r = await p.evaluate(() => ({ ...window.__t, seen: performance.getEntriesByName('first-contentful-paint')[0]?.startTime })); await c.close(); s.stop();
  return { seen: r.seen, song: r.song, tools: r.tools, 'play to sound': r.sound - t0, 'open to sound': r.sound, 'busy (long tasks)': r.long, 'kB until song': kbSong, 'kB in all': log.reduce((a, l) => a + l[1], 0) / 1000, files: log.length };
}

(async () => {
  const { chromium } = require('playwright'), b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), names = only.length ? only : Object.keys(LINES), runs = Number(process.env.RUNS || 3), all = {};
  await Promise.all(names.map(async n => { const l = []; for (let i = 0; i < runs; i++) l.push(await one(b, n)); all[n] = Object.fromEntries(Object.keys(l[0]).map(k => [k, Math.round(l.map(r => r[k]).sort((a, c) => a - c)[runs >> 1])])); }));
  console.log(`${dir}, middle of ${runs}, ms`); console.table(all); await b.close();
})();
