// node studio/test/tools/place-words.cjs   a program has no browser: "on this Mac"; and a page that gave no room for recordings at first is asked again
const { open, SLACK } = require('../page.cjs'), { ok, ready, drop, shelf, tone, failed } = require('./record.cjs');
(async () => {
  for (const own of [true, false]) {
    const t = await open({ width: 1366, height: 768, claude: true }), { page } = t, ev = (f, a) => page.evaluate(f, a); page.setDefaultTimeout(15000 * SLACK); await shelf(page);
    await page.addInitScript(own => { Object.defineProperty(navigator, 'platform', { get: () => 'MacIntel' }); const real = setInterval; window.setInterval = (f, ms, ...a) => real(f, ms === 60000 ? 1500 : ms, ...a); const { assets } = window.mockMore; window.mockMore = { desktop: own ? { Menu: { setApplicationMenu: async () => {} }, window: new Proxy({}, { get: () => async () => null }), install: { state: async () => 'installed' } } : null, get assets() { return window.awake ? assets : null; } }; }, own);
    await page.reload(); await ready(page); await ev(() => { studio.set({ side: 'mine' }); studio.views.song.home(studio.project.sections[0]); }); await page.waitForTimeout(200); const [x, y] = await ev(() => place(4, 1)); await drop(page, [tone], x, y); await ev(() => until(() => mine().length)); await ev(() => studio.shell.show('record')); const text = () => ev(() => document.querySelector('#tool-body').innerText);
    await page.waitForFunction(() => /(browser|Mac) only/.test(document.querySelector('#tool-body').innerText)); ok(own ? /On this Mac only/.test(await text()) && !/browser/i.test(await text()) : /In this browser only/.test(await text()), `${own ? 'program' : 'browser'}: where a recording is`);
    await ev(async () => { const { say } = await import('./ui.js'); say('This browser does not keep the new sound'); }); ok(await ev(own => document.querySelector('#say').textContent.startsWith(own ? 'This Mac does' : 'This browser does'), own), 'messages, too');
    await ev(() => { window.awake = true; }); await page.waitForFunction(() => /Saved with the song/.test(document.querySelector('#tool-body').innerText)).catch(() => {}); ok(/Saved with the song/.test(await text()), 'asked again, and the recording is kept with the song'); await t.close();
  }
  process.exit(failed() ? 1 : 0);
})().catch(e => { console.log('FAIL', e.stack); process.exit(1); });
