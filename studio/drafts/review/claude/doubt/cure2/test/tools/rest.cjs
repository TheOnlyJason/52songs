const { open } = require('../page.cjs'); let bad = 0; const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) bad++; };
const LONGEST = 25000;   // what a tool works out when it is first opened (Sound Finder measures the song's sounds) has to end by then
const count = () => {
  const n = window.work = { frames: 0, timers: 0, paints: 0, styles: 0 }, raf = window.requestAnimationFrame.bind(window), st = window.setTimeout.bind(window), si = window.setInterval.bind(window);
  window.requestAnimationFrame = f => raf(t => { n.frames++; f(t); }); window.setTimeout = (f, ...a) => st((...x) => { n.timers++; typeof f === 'function' && f(...x); }, ...a); window.setInterval = (f, ...a) => si((...x) => { n.timers++; f(...x); }, ...a);
  const clear = CanvasRenderingContext2D.prototype.clearRect, fill = CanvasRenderingContext2D.prototype.fillRect; CanvasRenderingContext2D.prototype.clearRect = function (...a) { n.paints++; return clear.apply(this, a); }; CanvasRenderingContext2D.prototype.fillRect = function (...a) { n.paints++; return fill.apply(this, a); };
  addEventListener('DOMContentLoaded', () => new MutationObserver(l => { n.styles += l.length; }).observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true }));
};
const PAGES = 3;
(async () => {
  const t = await open({ width: 1366, height: 768, claude: true }), ready = async page => { await page.addInitScript(count); await page.reload(); await page.waitForFunction(() => window.studio?.booted); await page.evaluate(async () => { (await import('/ui.js')).hush(); }); return page; };
  const look = (page, ms) => page.evaluate(async ms => { await new Promise(r => setTimeout(r, 300)); Object.keys(work).forEach(k => { work[k] = 0; }); await new Promise(r => setTimeout(r, ms)); return { ...work, timers: work.timers - 1 }; }, ms), still = w => w.frames + w.paints + w.styles === 0 && w.timers <= 3;
  const rest = async (page, what, ms = 1200) => { const t0 = Date.now(); let w; do w = await look(page, ms); while (!still(w) && Date.now() - t0 < LONGEST); ok(still(w), `${what}: at rest after ${((Date.now() - t0 - ms) / 1000).toFixed(1)} s (${JSON.stringify(w)})`); };
  const first = await ready(t.page), ids = await first.evaluate(() => [...studio.shell.tools.keys(), ...studio.shell.desks.keys()]), more = await Promise.all(Array.from({ length: PAGES - 1 }, async () => { const p = await t.page.context().newPage(); await p.goto(t.url); return ready(p); }));
  await Promise.all([first, ...more].map(async (page, i) => {
    if (!i) { await page.waitForTimeout(1500); await rest(page, 'the open song'); }
    for (const id of ids.filter((_, k) => k % PAGES === i)) { await page.evaluate(k => studio.shell.tools.has(k) ? (studio.shell.show(k), k === 'clip' && setTimeout(() => studio.player.pause(), 2500)) : (studio.shell.hide(), studio.shell.go(k)), id); await rest(page, id); }
    if (i === 1) { await page.evaluate(() => { studio.shell.hide(); studio.do.song.play(); }); await page.waitForFunction(() => studio.player.peak > 0.001, null, { timeout: 9000 }); await page.evaluate(() => studio.do.song.stop()); await page.waitForTimeout(1500); await rest(page, 'after playing'); }
  }));
  await t.close(); console.log(bad ? `${bad} failed` : 'all passed'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
