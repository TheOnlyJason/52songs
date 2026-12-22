// The main things a person does, in Firefox and in WebKit, the engine of Safari and of every browser on an iPhone (ui.cjs knows only Chromium):
//   bash tools/setup_browsers.sh                      once per container
//   node studio/test/others.cjs webkit | firefox      about half a minute each
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path'), { spawn } = require('child_process'), { serve } = require('./page.cjs');
const wait = ms => new Promise(r => setTimeout(r, ms)), CACHE = path.join(__dirname, '../.cache'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'others-')), started = [], kind = process.argv[2], webkit = kind === 'webkit';
const start = (cmd, args, env = {}) => { const p = spawn(cmd, args, { env: { ...process.env, ...env }, stdio: 'ignore' }); started.push(p); p.on('error', () => {}); return p; };
let n = 0, bad = 0; const check = (name, ok, info) => { n++; if (!ok) bad++; if (!ok || process.env.ALL) console.log(ok ? 'ok  ' : 'FAIL', name, ok || info === undefined ? '' : JSON.stringify(info).slice(0, 600)); };

// ---------------------------------------------------------------- the browser, over WebDriver
const port = 7300 + process.pid % 500 * 2;
const ask = (method, place, body) => new Promise((ok, no) => {
  const text = body === undefined ? '' : JSON.stringify(body), q = http.request({ host: '127.0.0.1', port, method, path: place, headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(text) } }, r => {
    let s = ''; r.on('data', d => { s += d; }); r.on('end', () => { let v; try { v = JSON.parse(s).value; } catch { return no(new Error(s.slice(0, 300))); } if (v?.error) no(new Error(`${v.error}: ${String(v.message).slice(0, 500)}`)); else ok(v); }); });
  q.on('error', no); q.setTimeout(60000, () => q.destroy(new Error('no answer'))); q.end(text);
});
const KEYS = { Enter: '\uE007', Escape: '\uE00C', Delete: '\uE017', ArrowUp: '\uE013', ArrowRight: '\uE014', Control: '\uE009' };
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
    click: p => point([to(p.x, p.y), DOWN, rest(40), UP]), twice: p => point([to(p.x, p.y), DOWN, UP, rest(60), DOWN, UP]), drag: (a, z) => point([to(a.x, a.y), DOWN, rest(60), to(a.x + (z.x - a.x) / 4, a.y + (z.y - a.y) / 4, 80), to((a.x + z.x) / 2, (a.y + z.y) / 2, 80), to(z.x, z.y, 120), rest(120), UP]),
    key: (k, ...mods) => ask('POST', `${S}/actions`, { actions: [{ type: 'key', id: 'keys', actions: [...mods.map(m => ({ type: 'keyDown', value: KEYS[m] })), { type: 'keyDown', value: KEYS[k] || k }, { type: 'keyUp', value: KEYS[k] || k }, ...mods.map(m => ({ type: 'keyUp', value: KEYS[m] }))] }] }),
    press: async (sel, text = '') => { const p = await js((s, t) => { const e = [...document.querySelectorAll(s)].find(o => o.getBoundingClientRect().width && o.textContent.includes(t)), r = e?.getBoundingClientRect(); return e ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null; }, sel, text); if (!p) throw new Error(`not there: ${sel} ${text}`); await b.click(p); } };
  return b;
}
/** inside the page: places on the canvases, errors */
const HELP = () => {
  window.wrong = []; addEventListener('error', e => wrong.push(e.message)); addEventListener('unhandledrejection', e => wrong.push(String(e.reason?.message || e.reason)));
  const at = (v, x, y) => { const r = v.stick.getBoundingClientRect(); return { x: r.left + x, y: r.top + y }; }, song = () => studio.views.song, notes = () => studio.views.notes;
  window.T = { clip: id => { const v = song(), c = studio.index.clips.get(id); return at(v, v.x(c.t) + 16, v.y(v.rowOfClip(id)) + v.rowH * 0.7); }, beats: k => k * song().zx,
    note: i => { const v = notes(), o = v.open, m = o.q.notes.find(q => q.i === i); return at(v, v.x(m.t) + m.l * v.zx * 0.4, v.y(v.rowOf(o, m)) + v.rowH / 2); }, open: () => notes().open.q };
};

(async () => {
  const { srv, url } = await serve([], true), b = await browser(1200, 800), { js } = b; console.log(kind, b.capabilities.browserVersion); await b.go(url);
  const booted = async () => { const ok = await b.until(() => window.studio?.booted, 20000); await js(HELP); return ok; };
  check('the page opens', await booted()); check('with week 1', await js(() => studio.project.week) === '01'); await wait(1500);
  // what is drawn now looks the same when it is drawn again: fonts that came late are there
  const picture = () => js(() => studio.views.song.back.toDataURL()), one = await picture(); await js(() => studio.views.song.lettering()); await wait(300); check('the names on the blocks are drawn in the font of the page', await picture() === one);

  await b.press('#play'); check('Play plays', await b.until(() => studio.player.playing, 20000)); await wait(1500); const pos = await js(() => [studio.player.position, studio.player.peak]); check('the playhead runs', pos[0] > 137, pos); check('sound comes out', pos[1] > 0.01, pos);
  await js(() => studio.player.seek(300)); await wait(700); const later = await js(() => studio.player.position); check('a jump', later > 300 && later < 304, later); await b.press('#mode button', 'Loop'); await wait(900); check('loop mode plays the open loop', await js(() => studio.player.playing && studio.player.position < T.open().len)); await b.press('#mode button', 'Song'); await b.press('#play'); check('and pauses', !await js(() => studio.player.playing));

  const id = await js(() => studio.state.clip), clip = k => js((i, key) => studio.index.clips.get(i)?.[key], id, k), t0 = await clip('t'); await js(i => { const v = studio.views.song; v.scroll.scrollLeft = studio.index.clips.get(i).t * v.zx - 100; }, id); await wait(300);
  const p = await js(i => T.clip(i), id), by = await js(() => T.beats(8)); await b.drag(p, { x: p.x + by, y: p.y }); await wait(300); check('a block pulled two bars to the right', Math.abs(await clip('t') - t0 - 8) < 0.01, await clip('t')); await b.key('z', 'Control'); await wait(200); check('undo', await clip('t') === t0, await clip('t'));
  await b.key('ArrowUp'); await wait(200); check('arrow key: a semitone up', await clip('tr') === 1, await clip('tr')); check('the button shows it', /\+1/.test(await js(() => document.querySelector('#block-pitch').textContent)));
  await b.twice(await js(i => T.clip(i), id)); await wait(500); const k = await js(() => { const v = studio.views.notes, q = T.open().notes.filter(m => T.note(m.i).x > v.gutter + 20 && T.note(m.i).x < v.W - 100); return q[1]?.i ?? q[0].i; }), note = key => js((i, w) => T.open().notes.find(m => m.i === i)?.[w], k, key), n0 = await note('n'), row = await js(() => studio.views.notes.rowH);
  await js(() => { studio.set({ key: false }); }); const q = await js(i => T.note(i), k); await b.drag(q, { x: q.x, y: q.y - 2 * row }); await wait(300); check('a note pulled two rows up', await note('n') === n0 + 2, [n0, await note('n')]); const count = await js(() => T.open().notes.length); await b.key('Delete'); await wait(200); check('and deleted', await js(() => T.open().notes.length) === count - 1);

  // a loop with a sideways bar after one that fits, and the divider
  const spot = sel => js(s => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, sel), others = await js(() => { const x = studio.index, seen = new Set([studio.state.pattern]); return studio.project.clips.filter(c => !seen.has(c.p) && seen.add(c.p) && x.pats.get(c.p).len <= 16).slice(0, 2).map(c => c.id); });
  for (const i of others) { await js(k => studio.select([k]), i); await wait(300); for (let j = 0; j < 3; j++) await b.press('#notes-in'); await wait(200); check('zoomed in: a sideways bar', await js(() => { const s = studio.views.notes.scroll; return s.scrollWidth > s.clientWidth + 5 && (s.offsetHeight - s.clientHeight > 5 || !CSS.supports('selector(::-webkit-scrollbar)')); }), await js(() => { const s = studio.views.notes.scroll; return [s.scrollWidth, s.clientWidth, s.offsetHeight, s.clientHeight]; })); for (let j = 0; j < 6; j++) await b.press('#notes-out'); await wait(150); }
  const s0 = await spot('#split'), h0 = await js(() => studio.views.song.H); await b.drag(s0, { x: s0.x - 90, y: s0.y + 70 }); await wait(200); check('the divider pulled down: more timeline, no text selected', await js(() => studio.views.song.H) > h0 + 40 && await js(() => !String(getSelection()).trim()), await js(() => [studio.views.song.H, String(getSelection()).slice(0, 80)])); await b.drag(await spot('#split'), s0); await js(i => studio.select([i]), id); await wait(300);

  await b.press('#help'); await wait(300); check('help opens', await js(() => document.querySelector('#dialog').open)); await b.key('Escape'); await wait(200); await b.key(' '); check('after a dialog Space plays again', await b.until(() => studio.player.playing, 5000)); await b.key(' ');
  check('saved', await b.until(() => /^Saved/.test(document.querySelector('#save').textContent) && mock.writes > 0, 6000), await js(() => document.querySelector('#save').textContent)); await b.go(`${url}?again`); check('the page opens again', await booted()); await b.until(() => studio.model.changed, 4000); check('with what was changed', await clip('tr') === 1, await clip('tr'));

  await js(() => { while (studio.project.sections.length > 1) studio.do.sections.remove(studio.project.sections.length - 1); }); const name = async item => { const had = await js(() => mock.saved.length); await b.press('#export'); await wait(200); await b.press('#menu button', item); return had; };
  let had = await name('MIDI, Sonic Pi'); check('the zip with MIDI and Sonic Pi', await b.until(c => mock.saved.length > c, 10000, had) && await js(() => { const f = mock.saved.at(-1); return /\.zip$/.test(f.filename) && f.head.join() === '80,75,3,4'; }), await js(() => [document.querySelector('#say').textContent, mock.saved.at(-1)]));
  had = await name('MP3 file'); const done = await b.until(c => mock.saved.length > c || document.querySelector('#dialog .main')?.textContent.includes('Save'), 60000, had); if (done && await js(c => mock.saved.length === c, had)) await b.press('#dialog .main'); check('the MP3', await b.until(c => mock.saved.length > c, 5000, had) && await js(() => { const f = mock.saved.at(-1); return /\.mp3$/.test(f.filename) && f.size > 50000; }), await js(() => [document.querySelector('#dialog').innerText.slice(0, 200), mock.saved.at(-1)]));
  await b.key('Escape'); await js(() => document.querySelector('#pick').click()); await b.press('#menu button', 'Week 12'); check('the other song', await b.until(() => studio.project.week === '12', 5000)); await js(() => studio.player.seek(64)); await b.press('#play'); check('plays', await b.until(() => studio.player.playing && studio.player.peak > 0.005, 20000), await js(() => [studio.player.status, studio.player.peak])); await b.press('#play');
  const wrong = await js(() => window.wrong); check('no page errors', !wrong.length, wrong); if (bad) await b.shot(path.join(__dirname, `out/${kind}.png`)).catch(() => {}); await b.close(); srv.close();
})().catch(e => { bad++; console.log('FAIL', e.message); }).finally(async () => { console.log(`${n - bad} of ${n} checks passed`); for (const p of started.reverse()) p.kill(); await wait(300); fs.rmSync(dir, { recursive: true, force: true }); process.exit(bad ? 1 : 0); });
