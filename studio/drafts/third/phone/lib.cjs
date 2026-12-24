// shared helpers: the page as a phone sees it (390x780, touch, processor four times slower), a finger, pictures, an audit of what lies under the thumb
const { open } = require('/tmp/claude-0/s/704629355729/scratchpad/online/studio/test/page.cjs'), path = require('path'), fs = require('fs');
const SHOTS = path.join(__dirname, 'shots');
const watch = () => {
  const w = window.watch = { at: 0, presses: 0, taps: [] };
  for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, e => { if (e.isTrusted) { w.at = performance.now(); if (ev === 'pointerdown') { w.presses++; w.ys = [...(w.ys || []), Math.round(e.clientY)]; w.pts = [...(w.pts || []), [Math.round(e.clientX), Math.round(e.clientY)]]; const b = e.target.closest?.('button,label,input,canvas,a,summary,textarea'); w.taps.push(`${b?.getAttribute?.('aria-label') || b?.textContent?.trim().slice(0, 30) || b?.tagName || e.target.tagName}`); } } }, true);
  w.until = (fn, most = 30000) => new Promise(ok => { const from = performance.now(), look = () => { let r = false; try { r = fn(); } catch {} if (r) ok(performance.now() - w.at); else if (performance.now() - from > most) ok(null); else setTimeout(look, 4); }; look(); });
  w.sounds = () => studio.player.playing && studio.player.peak > 0.01;
};
/** what the page gets online: Claude answers after a while; nothing of it is real here */
const claudeThere = () => { window.asked = []; const sample = async (turns, o = {}) => { window.asked.push(turns.at(-1)); await new Promise(r => setTimeout(r, 1500)); return { text: window.answer || 'I would keep it as it is.' }; }; sample.limits = async () => ({ maxPromptBytes: 262144, tools: { maxCount: 16 } }); sample.json = async () => ({}); window.mockMore = { ...window.mockMore, sample, ...(window.noDictation ? {} : { dictation: { active: () => false, start: async () => {}, stop: async () => {}, onPartial() {}, onFinal() {}, onState() {} } }) }; };
const singer = () => { navigator.mediaDevices.getUserMedia = async () => { await studio.player.wake(); const { ctx } = studio.player, out = ctx.createMediaStreamDestination(), calm = ctx.createConstantSource(); calm.offset.value = 1e-5; calm.connect(out); calm.start(); window.singer = async notes => { const { sing } = await import('/test/tools/singer.js'), v = sing(notes), b = ctx.createBuffer(1, v.x.length, v.rate), s = ctx.createBufferSource(); b.copyToChannel(v.x, 0); s.buffer = b; s.connect(out); const R = studio.record.rec, heard = R.delay?.s || 0, beat = R.phase === 'count' || R.phase === 'on' ? ctx.currentTime + R.t0 - studio.player.engine.now() + heard : 0; s.start(Math.max(beat, 0)); return Math.max(beat - ctx.currentTime, 0) + v.x.length / v.rate; }; return out.stream; }; };
async function phone({ width = 390, height = 780, fresh = true, slow = 4, scale = 2, init, wait = true, more, path: p = 'songs/none', keepStorage } = {}) {
  const t = await open({ width, height, touch: true, claude: true, fresh, scale, path: p }), { page } = t; page.setDefaultTimeout(12000);
  await page.addInitScript(watch); await page.addInitScript(claudeThere); if (init) for (const i of [].concat(init)) await page.addInitScript(i); if (more) await page.addInitScript(more);
  const c = await page.context().newCDPSession(page); t.cdp = c; t.slow = rate => c.send('Emulation.setCPUThrottlingRate', { rate }); if (slow > 1) await t.slow(slow);
  t.from = Date.now(); await page.goto(`${t.url}index.html`);
  if (wait) { await page.waitForFunction(() => window.studio?.booted, null, { timeout: 60000 }); t.booted = Date.now() - t.from; await page.evaluate(() => studio.tools); t.tools = Date.now() - t.from; }
  t.errors.length = 0; t.n = 0; t.log = [];
  t.shot = async name => { const f = path.join(SHOTS, `${name}.png`); await page.screenshot({ path: f }); return f; };
  t.tap = async (s, o = {}) => { const l = typeof s === 'string' ? page.locator(s).first() : s; await l.tap({ timeout: 8000, ...o }); };
  t.text = async (re, scope = 'body') => page.locator(`${scope} button:visible, ${scope} [role^=menuitem]:visible, ${scope} label:visible`).filter({ hasText: re }).first();
  t.ev = (f, a) => page.evaluate(f, a);
  t.say = () => page.evaluate(() => document.querySelector('#say.on')?.textContent || '');
  t.wait = ms => page.waitForTimeout(ms);
  t.until = (fn, most) => page.evaluate(([f, m]) => watch.until(eval(`(${f})`), m), [String(fn), most]);
  t.taps = () => page.evaluate(() => watch.presses);
  return t;
}
/** a song of one's own that was made before, the page opened again as on the next day: it lies in the browser, nothing is new */
async function withSong(file, o = {}) {
  const p = fs.readFileSync(path.join(__dirname, file), 'utf8'), t = await phone({ fresh: false, ...o, slow: 1 }), { page } = t;
  await page.evaluate(async q => { const M = await import('./model.js'); const r = M.checked(JSON.parse(q)); await studio.songs.start(r); }, p); await page.waitForFunction(() => /^o/.test(studio.state.week)); await page.waitForTimeout(900);
  if (o.slow !== 1) await t.slow(o.slow || 4); t.from = Date.now(); await page.reload(); await page.waitForFunction(() => window.studio?.booted, null, { timeout: 60000 }); t.booted = Date.now() - t.from; await page.evaluate(() => studio.tools); t.tools = Date.now() - t.from; t.errors.length = 0; return t;
}
/** everything a finger can press, as it stands on the screen now: size, whether something lies over it, whether it is out of sight */
const audit = page => page.evaluate(() => {
  const W = innerWidth, H = innerHeight, out = [];
  for (const e of document.querySelectorAll('button, input, select, textarea, a[href], summary, [role=button], [role=slider], [role^=menuitem], [role=tab], [role=option]')) {
    if (!e.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true })) continue; const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1) continue;
    const label = (e.getAttribute('aria-label') || e.textContent || e.placeholder || e.title || e.tagName).trim().replace(/\s+/g, ' ').slice(0, 40);
    const cx = Math.min(Math.max(r.left + r.width / 2, 0), W - 1), cy = Math.min(Math.max(r.top + r.height / 2, 0), H - 1), on = r.left < W && r.right > 0 && r.top < H && r.bottom > 0, top = on ? document.elementFromPoint(cx, cy) : null;
    const lab = e.closest('label'); out.push({ label, w: Math.round(r.width), h: Math.round(r.height), x: Math.round(r.left), y: Math.round(r.top), on, covered: on && top && !(e === top || e.contains(top) || top.contains(e) || lab?.contains(top)) ? (top.id || top.className || top.tagName) : '', dis: e.disabled || undefined, id: e.id || e.dataset.v || e.dataset.k || '' });
  } return out;
});
const small = list => list.filter(x => x.on && (x.h < 44 || x.w < 44) && !x.covered);
module.exports = { phone, withSong, audit, small, singer, watch, SHOTS };
