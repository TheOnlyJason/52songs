// The main things a person does, in Firefox and in WebKit, the engine of Safari and of every browser on an iPhone (ui.cjs knows only Chromium):
//   bash tools/setup_browsers.sh                      once per container
//   node studio/test/others.cjs webkit | firefox      about half a minute each
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path'), { spawn } = require('child_process'), { serve } = require('./serve2.cjs');
const wait = ms => new Promise(r => setTimeout(r, ms)), CACHE = '/home/user/52songs/studio/.cache', dir = fs.mkdtempSync(path.join(os.tmpdir(), 'others-')), started = [], kind = process.argv[2], webkit = kind === 'webkit';
const start = (cmd, args, env = {}) => { const p = spawn(cmd, args, { env: { ...process.env, ...env }, stdio: 'ignore' }); started.push(p); p.on('error', () => {}); return p; };
let n = 0, bad = 0; const check = (name, ok, info) => { n++; if (!ok) bad++; if (!ok || process.env.ALL) console.log(ok ? 'ok  ' : 'FAIL', name, ok || info === undefined ? '' : JSON.stringify(info).slice(0, 600)); };

// ---------------------------------------------------------------- the browser, over WebDriver
const port = 7300 + process.pid % 500 * 2;
const ask = (method, place, body) => new Promise((ok, no) => {
  const text = body === undefined ? '' : JSON.stringify(body), q = http.request({ host: '127.0.0.1', port, method, path: place, headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(text) } }, r => {
    let s = ''; r.on('data', d => { s += d; }); r.on('end', () => { let v; try { v = JSON.parse(s).value; } catch { return no(new Error(s.slice(0, 300))); } if (v?.error) no(new Error(`${v.error}: ${String(v.message).slice(0, 500)}`)); else ok(v); }); });
  q.on('error', no); q.setTimeout(60000, () => q.destroy(new Error('no answer'))); q.end(text);
});
const KEYS = { Enter: '\uE007', Escape: '\uE00C', Delete: '\uE017', ArrowUp: '\uE013', ArrowRight: '\uE014', Control: '\uE009', Tab: '\uE004' };
async function browser(width, height) {
  start('pulseaudio', ['-n', '--exit-idle-time=-1', '--daemonize=no', '-L', 'module-null-sink', '-L', `module-native-protocol-unix auth-anonymous=1 socket=${dir}/sound`], { HOME: dir, XDG_RUNTIME_DIR: dir });   // a sound card that only keeps time
  const env = { PULSE_SERVER: `unix:${dir}/sound`, HOME: dir, NO_AT_BRIDGE: '1' };
  if (webkit) { start('Xvfb', [`:${port}`, '-screen', '0', `${width + 40}x${height + 140}x24`, '-nolisten', 'tcp']); await wait(700); start('WebKitWebDriver', [`--port=${port}`], { ...env, DISPLAY: `:${port}`, GDK_BACKEND: 'x11', WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS: '1', WEBKIT_DISABLE_COMPOSITING_MODE: '1' }); }
  else start(path.join(CACHE, 'firefox/bin/geckodriver'), ['--port', String(port), '--websocket-port', String(port + 1)], { ...env, MOZ_HEADLESS_WIDTH: String(width), MOZ_HEADLESS_HEIGHT: String(height + 86) });
  await wait(1000);
  const options = webkit ? { browserName: 'MiniBrowser', 'webkitgtk:browserOptions': { binary: '/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser', args: ['--automation'] } } : { browserName: 'firefox', 'moz:firefoxOptions': { binary: path.join(CACHE, 'firefox/bin/FirefoxApp/firefox'), args: ['-headless'] } };
  const { sessionId, capabilities } = await ask('POST', '/session', { capabilities: { alwaysMatch: options } }), S = `/session/${sessionId}`; if (webkit) await ask('POST', `${S}/window/rect`, { width, height });
  const js = (f, ...args) => ask('POST', `${S}/execute/sync`, { script: `return (${f}).apply(null, arguments)`, args }), point = steps => ask('POST', `${S}/actions`, { actions: [{ type: 'pointer', id: 'mouse', parameters: { pointerType: 'mouse' }, actions: steps }] });
  const to = (x, y, duration = 0) => ({ type: 'pointerMove', duration, x: Math.round(x), y: Math.round(y), origin: 'viewport' }), DOWN = { type: 'pointerDown', button: 0 }, UP = { type: 'pointerUp', button: 0 }, rest = duration => ({ type: 'pause', duration });
  const b = { capabilities, js, go: url => ask('POST', `${S}/url`, { url }), shot: async file => fs.writeFileSync(file, Buffer.from(await ask('GET', `${S}/screenshot`), 'base64')), close: () => ask('DELETE', S),
    until: async (f, ms = 15000, ...args) => { for (const end = Date.now() + ms; Date.now() < end; await wait(100)) if (await js(f, ...args)) return true; return false; },
    click: (p, ms = 40) => point([to(p.x, p.y), DOWN, rest(ms), UP]), twice: p => point([to(p.x, p.y), DOWN, UP, rest(60), DOWN, UP]), drag: (a, z) => point([to(a.x, a.y), DOWN, rest(60), to(a.x + (z.x - a.x) / 4, a.y + (z.y - a.y) / 4, 80), to((a.x + z.x) / 2, (a.y + z.y) / 2, 80), to(z.x, z.y, 120), rest(120), UP]),
    key: (k, ...mods) => ask('POST', `${S}/actions`, { actions: [{ type: 'key', id: 'keys', actions: [...mods.map(m => ({ type: 'keyDown', value: KEYS[m] })), { type: 'keyDown', value: KEYS[k] || k }, { type: 'keyUp', value: KEYS[k] || k }, ...mods.map(m => ({ type: 'keyUp', value: KEYS[m] }))] }] }),
    press: async (sel, text = '', ms = 40) => { const p = await js((s, t) => { const e = [...document.querySelectorAll(s)].find(o => o.getBoundingClientRect().width && o.textContent.includes(t)), r = e?.getBoundingClientRect(); return e ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null; }, sel, text); if (!p) throw new Error(`not there: ${sel} ${text}`); await b.click(p, ms); } };
  return b;
}
/** inside the page: places on the canvases, errors */
const HELP = () => {
  window.wrong = []; addEventListener('error', e => wrong.push(e.message)); addEventListener('unhandledrejection', e => wrong.push(String(e.reason?.message || e.reason)));
  const late = Object.getOwnPropertyDescriptor(AudioContext.prototype, 'outputLatency'); window.asked = 0; if (late) Object.defineProperty(AudioContext.prototype, 'outputLatency', { configurable: true, get() { asked++; return late.get.call(this); } });
  const at = (v, x, y) => { const r = v.stick.getBoundingClientRect(); return { x: r.left + x, y: r.top + y }; }, song = () => studio.views.song, notes = () => studio.views.notes;
  window.T = { clip: id => { const v = song(), c = studio.index.clips.get(id); return at(v, v.x(c.t) + 16, v.y(v.rowOfClip(id)) + v.rowH * 0.7); }, beats: k => k * song().zx,
    note: i => { const v = notes(), o = v.open, m = o.q.notes.find(q => q.i === i); return at(v, v.x(m.t) + m.l * v.zx * 0.4, v.y(v.rowOf(o, m)) + v.rowH / 2); }, open: () => notes().open.q };
};

async function run(main, { fresh = false } = {}) {
  try {
    const { srv, url, missing, late, log } = await serve([], true, fresh), b = await browser(1200, 800); console.log(kind, b.capabilities.browserVersion); await b.go(url);
    const booted = async () => { const ok = await b.until(() => window.studio?.booted, 20000); await b.js(HELP); return ok; };
    await main(b, booted, url, { missing, late, log, sessions: n => ask(n) }); const wrong = await b.js(() => window.wrong); check('no page errors', !wrong.length, wrong); if (bad) await b.shot(path.join(__dirname, `shots/${kind}.png`)).catch(() => {}); await b.close(); srv.close();
  } catch (e) { bad++; console.log('FAIL', e.message); }
  console.log(`${n - bad} of ${n} checks passed`); for (const p of started.reverse()) p.kill(); await wait(300); fs.rmSync(dir, { recursive: true, force: true }); process.exit(bad ? 1 : 0);
}
module.exports = { run, check, wait, webkit };

