// Serves the studio (src/, songs/, vendor/ at one root; no build needed) and opens it in Chromium. BUILT=1: serves studio/dist, the page exactly as it is published, with packed sounds and joined style sheets
//   const { open } = require('./page.cjs'); const t = await open({ width: 1200, height: 800, path: 'index.html' }); ... await t.close();
//   node studio/test/page.cjs            only serve, prints the address
const http = require('http'), fs = require('fs'), path = require('path');
// what is measured in milliseconds takes longer while other tests use the machine as well: all.sh sets it, alone the limits hold as they are
const SLACK = +process.env.SLACK || 1;
const ROOT = path.resolve(__dirname, '..'), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.wav': 'audio/wav', '.flac': 'audio/flac', '.txt': 'text/plain' };
const BUILT = Boolean(process.env.BUILT), place = u => u.startsWith('/test/') || !BUILT && /^\/(songs|vendor)\//.test(u) ? path.join(ROOT, u) : path.join(ROOT, BUILT ? 'dist' : 'src', u === '/' ? 'index.html' : u);
const sheets = () => [...fs.readFileSync(path.join(ROOT, 'src/tools.js'), 'utf8').match(/^const FIRST = .*$/m)[0].matchAll(/'(\w+)'/g)].map(m => m[1]).concat('loop').map(n => path.join(ROOT, 'src', n, 'style.css')).filter(f => fs.existsSync(f)).map(f => fs.readFileSync(f, 'utf8')).join('\n');
/** missing: parts of addresses that get no answer; a test may change the list (page.route does not see what an audio worklet loads). mock: the stand-in for database and downloads is in the page, for browsers driven without Playwright */
// WebKit keeps the modules of a page and takes them from there, whatever Cache-Control says: /_1/, /_2/ ... are the same page under addresses it has never seen
function serve(missing = [], mock = false, fresh = false) {
  const srv = http.createServer((q, r) => { q.url = q.url.replace(/^\/_\d+(?=\/)/, ''); if (missing.some(m => q.url.includes(m))) return r.destroy(); if (!BUILT && q.url === '/tools.css') { r.writeHead(200, { 'Content-Type': TYPES['.css'], 'Cache-Control': 'no-store' }); return r.end(sheets()); } const f = path.normalize(place(decodeURIComponent(q.url.split('?')[0]))); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); if (mock && path.basename(f) === 'index.html') r.end(fs.readFileSync(f, 'utf8').replace('<script>', `<script src="./test/claude-mock.js"></script>\n${fresh ? '' : '<script>try { localStorage.setItem("52songs-studio/seen", "1"); } catch {}</script>\n'}<script>`)); else fs.createReadStream(f).pipe(r); });
  return new Promise(ok => srv.listen(0, '127.0.0.1', () => ok({ srv, url: `http://127.0.0.1:${srv.address().port}/` })));
}
/** the tests say Control, and mean the key that is Cmd on a Mac */
const cmd = t => {
  const meta = k => String(k).replace(/\bControl\b/g, 'Meta'), { page } = t, keys = page.keyboard, own = { keyboard: new Proxy(keys, { get: (k, f) => /^(press|down|up)$/.test(f) ? (key, o) => k[f](meta(key), o) : typeof k[f] === 'function' ? k[f].bind(k) : k[f] }), press: (s, key, o) => page.locator(s).press(meta(key), o), click: (s, o) => page.locator(s).first().click(o?.modifiers ? { ...o, modifiers: o.modifiers.map(meta) } : o) };
  return { ...t, page: new Proxy(page, { get: (p, k) => own[k] ?? p[k] }) };
};
async function open({ width = 1200, height = 800, path: p = 'index.html', touch = false, dark = false, scale = 1, claude = false, weigh = false, stops = true, init, missing, fresh = false, plays = fresh, engine } = {}) {   // engine: 'webkit' or 'firefox', as far as driver.cjs can stand in for Playwright; claude: with the stand-in for database and downloads; stops: false = like Firefox, where a file is made by playing the song through
  if (engine) { const t = await require('./driver.cjs').open({ kind: engine, width, height, path: p, init, fresh }), { close } = t; t.close = async () => { await t.collect(); await close(); }; return t; }
  if (process.env.MAC && !touch) return require('./mac.cjs').open({ width, height, path: p, claude, init, missing, fresh, stops, weigh }).then(cmd);   // as an installed program on a Mac
  const { chromium } = require('playwright'), { srv, url } = await serve(missing);
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, deviceScaleFactor: scale, colorScheme: dark ? 'dark' : 'light' });
  if (!plays) await ctx.addInitScript(() => { try { localStorage.getItem('52songs-studio/plays') || localStorage.setItem('52songs-studio/plays', 'no'); localStorage.getItem('52songs-studio/heard/no') || localStorage.setItem('52songs-studio/heard/no', '2'); } catch { /* a page without storage */ } });   // changes that play by themselves and the question before a first file would run through every other test
  if (!fresh) await ctx.addInitScript(() => { try { localStorage.getItem('52songs-studio/seen') || localStorage.setItem('52songs-studio/seen', '1'); } catch { /* a page without storage */ } });   // fresh: somebody who has never been here gets the start panel
  if (claude) await ctx.addInitScript({ path: path.join(__dirname, 'claude-mock.js') });
  if (!weigh) await ctx.addInitScript(() => { const look = setInterval(() => { if (window.studio?.chat) { studio.chat.weighs = false; clearInterval(look); } }, 5); });   // the engine starts four times to measure a change: seconds that no other test is about
  if (init) await ctx.addInitScript(init);
  if (!stops) await ctx.addInitScript(() => { delete OfflineAudioContext.prototype.suspend; });
  const page = await ctx.newPage(), errors = []; page.setDefaultTimeout(5000 * SLACK);
  page.on('pageerror', e => errors.push(`error: ${e.message}`)); page.on('console', m => { if (m.type() === 'error' && !/fonts\.g|ERR_(TUNNEL|NAME|INTERNET|CONNECTION)/.test(m.text() + (m.location().url || ''))) errors.push(`console: ${m.text().slice(0, 300)} ${m.location().url || ''}`); });
  if (touch && width < 700 && height > 500) thumbs(page);
  await page.goto(url + p);
  return { page, errors, url, browser, close: async () => { await browser.close(); srv.close(); } };
}
/** on an upright phone the tools are a sheet, and a tool that has done its work lies low: whoever wants one opens it first */
function thumbs(page) {
  for (const press of ['tap', 'click', 'fill']) {
    const real = page[press].bind(page); page[press] = async (sel, ...more) => {
      if (/^#rail /.test(sel) && !await page.isVisible('#rail')) { await page.locator('#tools').tap(); await page.waitForTimeout(180); }
      else if (!/^#(tool|take|tabs|next)\b/.test(sel) && await page.evaluate(() => document.body.classList.contains('slipped')) && await page.locator(sel).first().evaluate(e => Boolean(e.closest('#tool-body')), null, { timeout: 1500 }).catch(() => false)) { await page.locator('#tool-name').tap(); await page.waitForTimeout(180); }
      return real(sel, ...more);
    };
  }
}
module.exports = { open, serve, thumbs, TYPES, SLACK };
if (require.main === module) serve().then(({ url }) => console.log(url));
