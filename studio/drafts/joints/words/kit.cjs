// what all page scripts here share: open the page as somebody who has been here, begin a song, press things that can be seen
const path = require('path'), ROOT = '/tmp/claude-0/s/704629355729/scratchpad/online/studio', OUT = __dirname;
const { open } = require(`${ROOT}/test/page.cjs`);
const claude = () => { window.asked = []; const sample = async () => ({ text: '' }); sample.limits = async () => ({ maxPromptBytes: 262144, tools: { maxCount: 16 } }); sample.json = async (turns, o) => { const q = turns[0].content; window.asked.push(q); await new Promise(r => setTimeout(r, window.slow ?? 200)); return typeof window.reply === 'function' ? window.reply(q) : window.reply || { lines: ['We climbed the stairs with our shoes in our hands', 'the door was never locked', 'you brought the wrong song', 'and I sang along'] }; }; window.mockMore = { sample }; };
class Page {
  constructor(t) { this.t = t; this.page = t.page; }
  ev(f, a) { return this.page.evaluate(f, a); }
  wait(ms) { return this.page.waitForTimeout(ms); }
  until(f, a, ms = 20000) { return this.page.waitForFunction(f, a, { timeout: ms }); }
  shot(n) { return this.page.screenshot({ path: path.join(OUT, `${n}.png`) }); }
  async press(text, within = 'body') { const l = this.page.locator(`${within} button, ${within} [role^=menuitem], ${within} [role=option], ${within} [role=tab]`, { hasText: text }); for (let k = 0; k < 40; k++) { for (let i = 0, n = Math.min(await l.count(), 20); i < n; i++) if (await l.nth(i).isVisible()) { await l.nth(i).click(); return true; } await this.wait(100); } throw new Error(`nothing to press: ${text}`); }
  async style(style) { await this.page.click('#pick'); await this.press(/^New song/, '#menu'); await this.page.click(`.styles [data-v=${style}]`); await this.page.getByRole('button', { name: 'Make the song' }).click(); await this.until(() => /^o/.test(studio.state.week) && studio.state.desk === 'rack'); await this.wait(500); if (await this.ev(() => studio.player.playing)) await this.ev(() => studio.do.song.stop()); }
  /** the line Next below the panels: pressed as it stands there */
  async next(id) { await this.until(k => { const s = studio.ghost.next.step; return s && !s.wait && (!k || s.id.startsWith(k)); }, id); const text = await this.ev(() => document.querySelector('#next').innerText.replace(/\s+/g, ' ')); await this.wait(700); await this.page.click('#next button.main'); await this.wait(500); return text; }
  async keep() { await this.wait(1000); if (await this.ev(() => Boolean(studio.takes.open))) { await this.page.click('.takes-keep'); await this.until(() => !studio.takes.open); } }
  async song() { const s = await this.next('song'); await this.until(() => studio.project.sections.length > 3); await this.keep(); if (await this.ev(() => studio.player.playing)) await this.ev(() => studio.do.song.stop()); return s; }
  say() { return this.ev(() => document.querySelector('#say').innerText.replace(/\s+/g, ' ')); }
  sections() { return this.ev(() => studio.project.sections.map(s => `${s.name}${s.hook ? '*' : ''} ${s.t / studio.project.bar + 1}-${(s.t + s.len) / studio.project.bar}`).join(', ')); }
  /** the first one that can be seen */
  async tap(sel) { const l = this.page.locator(sel); for (let k = 0; k < 50; k++) { for (let i = 0, n = Math.min(await l.count(), 12); i < n; i++) if (await l.nth(i).isVisible()) return l.nth(i).click(); await this.wait(100); } throw new Error(`not to be seen: ${sel}`); }
  async wordsPage() { await this.tap('[role=tab][data-v=words]'); await this.wait(500); if (await this.ev(() => Boolean(studio.state.tool))) { const c = this.page.locator('#tool-close'); if (await c.isVisible().catch(() => false)) await c.click(); } await this.wait(200); }
  /** what the page Words shows, section by section, as a person reads it */
  read(only) { return this.ev(only => [...document.querySelectorAll('.words .sec')].map(s => ({ name: s.querySelector('h3').textContent, lines: [...s.querySelectorAll('.ln')].map(l => (l.querySelector('.show')?.textContent || l.textContent).replace(/\s+/g, ' ').trim()) })).filter(s => !only || only.test?.(s.name) || s.name.includes(only)), only); }
  /** clicks the first line of a section and types line after line, Enter after each */
  async write(section, lines) {
    const i = await this.ev(n => studio.project.sections.findIndex(s => s.name === n), section); const row = this.page.locator(`.words .sec[data-i="${i}"] .ln .show`).first(); await row.scrollIntoViewIfNeeded(); await row.click(); await this.wait(250); const out = [];
    if (!await this.ev(() => studio.words.sheet.editing)) { await this.page.keyboard.press('Enter'); await this.wait(100); }
    for (const l of lines) { const n = await this.ev(() => studio.words.sheet.editing && studio.words.sheet.line ? studio.words.sheet.line.syl.length : 0); if (!n) break; await this.page.keyboard.type(l); await this.wait(80); await this.page.keyboard.press('Enter'); await this.wait(200); out.push([l, await this.ev(() => document.querySelector('.words .told')?.textContent || '')]); }
    await this.page.keyboard.press('Escape'); await this.wait(100); return out;
  }
  async sectionMenu(name, item) { await this.ev(n => { const v = studio.views.song, i = studio.project.sections.findIndex(s => s.name === n); studio.menu(v.sectionMenu(i), 400, 200); }, name); await this.wait(150); if (item) await this.press(item, '#menu'); }
}
async function start(o = {}) { const t = await open({ width: 1366, height: 800, claude: true, init: claude, ...o }); t.page.setDefaultTimeout(9000); await t.page.route(/fonts\.(googleapis|gstatic)/, r => r.abort()); await t.page.waitForFunction(() => window.studio?.booted && studio.words && studio.takes && studio.ghost && studio.clip && studio.tunes && studio.sing && studio.feed, null, { timeout: 40000 }); await t.page.waitForTimeout(300); return new Page(t); }
module.exports = { start, Page, OUT };
