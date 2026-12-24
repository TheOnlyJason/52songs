// my own server and browser: the reviewed page at /, the older one at /old/ (same origin), files that do not arrive or come late
const http = require('http'), fs = require('fs'), path = require('path');
const O = process.env.STUDIO || '/tmp/claude-0/s/704629355729/scratchpad/online/studio', OLD = '/tmp/claude-0/s/704629355729/scratchpad/joints/world/old/studio';
const { TYPES } = require('/tmp/claude-0/s/704629355729/scratchpad/online/studio/test/page.cjs');
const wait = ms => new Promise(r => setTimeout(r, ms));
const place = u => { if (u.startsWith('/old/')) { const v = u.slice(4); return v.startsWith('/songs/') ? path.join(OLD, v) : v.startsWith('/vendor/') ? path.join(O, v) : path.join(OLD, 'src', v === '/' ? 'index.html' : v); } return u.startsWith('/songs/') || u.startsWith('/vendor/') || u.startsWith('/test/') ? path.join(O, u) : path.join(O, 'src', u === '/' ? 'index.html' : u); };
async function serve({ missing = [], late = [], log = [] } = {}) {
  const srv = http.createServer(async (q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0]); log.push(u); for (const [m, ms] of late) if (u.includes(m)) await wait(ms); if (missing.some(m => u.includes(m))) return r.destroy();
    const f = path.normalize(place(u)); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); fs.createReadStream(f).pipe(r);
  });
  await new Promise(ok => srv.listen(0, '127.0.0.1', ok)); return { srv, url: `http://127.0.0.1:${srv.address().port}/`, missing, late, log };
}
/** one browser with one storage; win() opens another window of it */
async function world({ width = 1280, height = 800, touch = false, claude = true, shared = true, init, seen = true, missing, late, args = [], ctxMore = {} } = {}) {
  const { chromium } = require('playwright'), s = await serve({ missing, late }), browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', ...args] });
  const context = async (more = {}) => {
    const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, ...ctxMore, ...more.ctx });
    if (seen) await ctx.addInitScript(() => { try { localStorage.getItem('52songs-studio/seen') || localStorage.setItem('52songs-studio/seen', '1'); } catch {} });
    if (shared && claude) await ctx.addInitScript(() => { try { localStorage.setItem('mock-shared', '1'); } catch {} });
    if (claude) await ctx.addInitScript({ path: O + '/test/claude-mock.js' }); for (const f of [init, more.init]) if (f) await ctx.addInitScript(f); return ctx;
  };
  const ctx = await context(), wins = [];
  const win = async (at = 'index.html', { boot = true, c = ctx, before } = {}) => {
    const page = await c.newPage(), errors = []; page.setDefaultTimeout(9000); page.on('pageerror', e => errors.push(`error: ${e.message}`)); page.on('console', m => { if (m.type() === 'error' && !/fonts\.g/.test(m.text() + (m.location().url || ''))) errors.push(`console: ${m.text().slice(0, 300)} ${m.location().url || ''}`); }); await page.route(/fonts\.g/, r => r.abort()); if (before) await before(page);
    await page.goto(s.url + at); if (boot) await page.waitForFunction(() => window.studio?.booted, null, { timeout: 30000 }); const w = { page, errors, ev: (f, a) => page.evaluate(f, a), said: () => page.evaluate(() => document.querySelector('#say')?.textContent || ''), until: (f, a, ms = 9000) => page.waitForFunction(f, a, { timeout: ms }).then(() => true, () => false) }; wins.push(w); return w;
  };
  return { ...s, browser, ctx, context, win, close: async () => { await browser.close(); s.srv.close(); } };
}
const wav = (f, secs = 2, rate = 44100) => { const n = Math.round(secs * rate), b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40); for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, f(i / rate, i))) * 32767), 44 + i * 2); return b; };
/** a loop of 4 bars in A minor at 100 BPM: chords and a kick on every beat */
const loopWav = (bpm = 100, bars = 4) => { const beat = 60 / bpm, secs = bars * 4 * beat, roots = [57, 53, 48, 55], hz = n => 440 * 2 ** ((n - 69) / 12); let s = 1; const rnd = () => { s = (s * 16807) % 2147483647; return s / 1073741823 - 1; }; return wav(t => { const bar = Math.floor(t / (4 * beat)) % 4, r = roots[bar], minor = bar === 0, b = t % beat, tb = t % (4 * beat); let v = 0; for (const d of [0, minor ? 3 : 4, 7]) v += Math.sin(2 * Math.PI * hz(r + d) * t) * 0.12 * Math.min(tb * 50, 1); v += Math.sin(2 * Math.PI * 55 * b) * Math.exp(-b * 18) * 0.7; if (b > beat / 2) { const c = b - beat / 2; v += rnd() * Math.exp(-c * 90) * 0.25; } return v * Math.min((secs - t) * 200, 1); }, secs); };
module.exports = { world, serve, wait, wav, loopWav, O, OLD, W: '/tmp/claude-0/s/704629355729/scratchpad/joints/world' };
