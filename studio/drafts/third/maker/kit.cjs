const { open } = require('/tmp/claude-0/s/704629355729/scratchpad/online/studio/test/page.cjs');
const DIR = __dirname;
async function begin({ width = 1440, height = 900, fresh = false, init, claude = true, touch = false } = {}) {
  const t = await open({ width, height, claude, fresh, init, touch }), { page } = t;
  page.setDefaultTimeout(8000);
  await page.waitForFunction(() => window.studio?.booted && studio.shell.tools.size > 9 && studio.takes, null, { timeout: 40000 });
  await page.evaluate(() => studio.tools); await page.waitForTimeout(500);
  t.count = { clicks: 0, keys: 0 };
  t.shot = async (n, opt = {}) => { await page.screenshot({ path: `${DIR}/pics/${n}.png`, ...opt }); };
  t.click = async (s, o) => { t.count.clicks++; await page.locator(s).first().click(o); };
  t.key = async k => { t.count.keys++; await page.keyboard.press(k); };
  t.reset = () => { t.count.clicks = 0; t.count.keys = 0; };
  t.menu = () => page.evaluate(() => [...document.querySelectorAll('[role^=menuitem]')].filter(e => e.offsetParent).map(e => e.textContent.replace(/\s+/g, ' ').trim() + (e.getAttribute('aria-disabled') === 'true' || e.disabled ? ' (off)' : '')));
  t.item = async re => { t.count.clicks++; await page.locator('[role^=menuitem]', { hasText: re }).first().click(); };
  t.say = () => page.evaluate(() => document.querySelector('#say')?.textContent || '');
  t.newSong = async (style, more = {}) => {
    await page.click('#new-song'); await page.waitForSelector('.styles'); if (style) await page.click(`.styles [data-v=${style}]`);
    if (more.before) await more.before();
    await page.getByRole('button', { name: 'Make the song' }).click(); await page.waitForFunction(() => /^o/.test(studio.state.week)); await page.waitForTimeout(600);
  };
  return t;
}
module.exports = { begin, DIR };
// coordinates a hand would aim at
module.exports.at = {
  note: (page, beat, pitch) => page.evaluate(([b, n]) => { const v = studio.views.notes, o = v.open, r = v.over.getBoundingClientRect(); return { x: r.left + v.x(b), y: r.top + v.y(108 - (n + 0)) + v.rowH / 2 }; }, [beat, pitch]),
  hit: (page, beat, row) => page.evaluate(([b, n]) => { const v = studio.views.notes, r = v.over.getBoundingClientRect(); return { x: r.left + v.x(b) + 4, y: r.top + v.y(n) + v.rowH / 2 }; }, [beat, row]),
  level: (page, beat, v_) => page.evaluate(([b, l]) => { const v = studio.views.notes, r = v.over.getBoundingClientRect(), h = v.bottom - 9; return { x: r.left + v.x(b) + 1, y: r.top + v.H - 5 - l / 1.6 * h }; }, [beat, v_]),
  song: (page, beat, track) => page.evaluate(([b, id]) => { const v = studio.views.song, i = studio.project.tracks.findIndex(t => t.id === id || t.name === id), r = v.over.getBoundingClientRect(); return { x: r.left + v.x(b), y: r.top + v.y(i) + v.rowH / 2 }; }, [beat, track]),
  head: (page, track) => page.evaluate(id => { const v = studio.views.song, i = studio.project.tracks.findIndex(t => t.id === id || t.name === id), r = v.over.getBoundingClientRect(); return { x: r.left + 40, y: r.top + v.y(i) + 10 }; }, track),
};
module.exports.run = (opt, fn) => (async () => { const t = await begin(opt); let code = 0; try { await fn(t, t.page); } catch (e) { console.log('BROKE', e.message.split('\n').slice(0, 4).join(' | ')); await t.shot('broke').catch(() => {}); code = 1; } console.log('errors on the page', JSON.stringify(t.errors)); await t.close(); process.exit(code); })();
// a stand-in for Claude that only counts, so that the panel and "Ask Claude" are there as in the real page
module.exports.withClaude = () => { window.asked = []; const sample = async (turns, o = {}) => { window.asked.push(JSON.stringify(turns.at(-1)).slice(-300)); return { text: 'I would do that.' }; }; sample.limits = async () => ({ maxPromptBytes: 262144, tools: { maxCount: 16 } }); sample.json = async () => ({}); window.mockMore = { sample }; };
const fs_ = require('fs');
// drop a file on the timeline at a beat
module.exports.drop = async (page, file, name, beat = 0, below = 60) => { const b = fs_.readFileSync(file).toString('base64'); await page.evaluate(async ([b64, name, beat, below]) => { const u = Uint8Array.from(atob(b64), c => c.charCodeAt(0)), f = new File([u], name, { type: 'audio/wav' }), d = new DataTransfer(); d.items.add(f); const v = studio.views.song, r = v.over.getBoundingClientRect(), x = r.left + v.x(beat) + 5, y = r.top + v.top + below; for (const e of ['dragenter', 'dragover', 'drop']) (document.elementFromPoint(x, y) || v.over).dispatchEvent(new DragEvent(e, { bubbles: true, cancelable: true, clientX: x, clientY: y, dataTransfer: d })); }, [b, name, beat, below]); };
// one instrument of the song as a wav
module.exports.toWav = async (page, file, opt) => { const b64 = await page.evaluate(async o => { const { renderParts } = await import('./render.js'), { wav } = await import('./dsp.js'); const p = o.make ? await (0, eval)(o.make)(studio.project) : studio.project; const r = await renderParts(p, { from: o.from, to: o.to, tracks: o.track ? [o.track] : undefined, tail: o.tail ?? 0.2 }); const [l, rr] = o.track ? r.tracks[o.track] : r.mix, w = wav([l, rr], r.rate, 16); let s = ''; const u = new Uint8Array(w.buffer || w); for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); }, opt); fs_.writeFileSync(file, Buffer.from(b64, 'base64')); };
