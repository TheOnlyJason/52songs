const { open } = require('/tmp/claude-0/s/704629355729/scratchpad/online/studio/test/page.cjs'); const path = require('path');
const PICS = path.join(__dirname, 'pics');
const SIZES = { big: { width: 1366, height: 768 }, low: { width: 1200, height: 660 }, phone: { width: 390, height: 780, touch: true }, side: { width: 844, height: 390, touch: true } };
async function start(size = 'big', more = {}) {
  const t = await open({ ...SIZES[size], claude: true, ...more }), { page } = t;
  await page.waitForFunction(() => window.studio?.booted, null, { timeout: 60000 });
  await page.waitForTimeout(300);
  const ev = (f, a) => page.evaluate(f, a), shot = name => page.screenshot({ path: path.join(PICS, `${name}.png`) });
  await ev(() => {
    window.look = () => JSON.stringify([studio.project.bpm, studio.project.clips, studio.project.patterns.map(q => [q.id, q.notes])]);
    window.say_ = () => { const s = document.querySelector('#say'); return s.classList.contains('on') ? s.textContent : ''; };
    window.block_ = (name, k = 0) => { const v = studio.views.song, r = v.stick.getBoundingClientRect(), row = studio.project.tracks.findIndex(t => t.name === name || t.id === name), id = studio.project.tracks[row].id, c = studio.index.lanes.get(id).filter(c => v.x(c.t) >= v.gutter - 2 && v.x(c.t) <= v.W - 30)[k]; if (!c) return null; const x = v.x(c.t), w = v.x(c.t + c.len) - x; return { id: c.id, t: c.t, x: r.left + x + Math.min(w / 2, 30), y: r.top + v.y(row) + v.rowH * 0.62, l: r.left + x, r: r.left + x + w, top: r.top + v.y(row), h: v.rowH }; };
    window.section_ = k => { const v = studio.views.song, r = v.stick.getBoundingClientRect(), s = studio.project.sections[k], x = Math.max(v.x(s.t), v.gutter) + 20; return { x: r.left + x, y: r.top + v.mini + v.parts / 2, name: s.name }; };
    window.under_ = (x, y) => { const e = document.elementFromPoint(x, y); return e ? `${e.tagName}${e.id ? '#' + e.id : ''}${e.className && e.className.baseVal === undefined ? '.' + String(e.className).trim().replace(/\s+/g, '.') : ''} "${(e.textContent || '').trim().slice(0, 40)}"` : 'nothing'; };
  });
  const block = async (name, k = 0, more = {}) => { const b = await ev(([n, i]) => block_(n, i), [name, k]); if (!b) throw new Error(`no block ${name} ${k} in sight`); await page.mouse.click(b.x, b.y, more); await page.waitForTimeout(120); return b; };
  const section = async (k, more = {}) => { const b = await ev(i => section_(i), k); await page.mouse.click(b.x, b.y, more); await page.waitForTimeout(150); return b; };
  return { block, section, t, page, ev, shot, errors: t.errors, close: t.close, wait: ms => page.waitForTimeout(ms) };
}
const limit = (s = 170) => setTimeout(() => { console.log('TIME LIMIT'); process.exit(2); }, s * 1000).unref();
module.exports = { start, limit, PICS, SIZES };
