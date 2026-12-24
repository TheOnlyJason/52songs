// Sound Finder: a sound is tried, used, and then the person goes on with the song: click on another bar, Repeat, Loop, Space
const { start, show, run, pick, ruler } = require('./lib.cjs');
const few = x => JSON.stringify(pick(x, 'on', 'whose', 'pos', 'at', 'loop', 'stateLoop', 'looping', 'mode', 'button', 'say'));
const look = ev => ev(() => ({ heard: document.querySelector('.sounds li.on b')?.textContent || null, repeat: document.querySelector('#repeat').getAttribute('aria-pressed') }));
const scenes = {
  async use(s) {
    const { page, ev, snap, wait, sounds } = s; await ruler(s, 40); await wait(300); show('playhead put to bar 11', few(await snap())); await ev(() => studio.select([studio.index.lanes.get('bass')[1].id])); await page.click('#rail [data-v=sounds]'); await wait(800); await page.fill('#sounds-words', 'dark bass'); await wait(500);
    await page.click('.sounds li >> nth=1 >> .hear'); await sounds(); await wait(700); show('a sound is tried', few(await snap())); show('', await look(ev)); if (process.argv[3] === 'use') { await page.click('.sounds li >> nth=1 >> .use'); await wait(700); show('used', few(await snap())); show('', await look(ev)); }
    await ruler(s, 204); await wait(900); show('a click on bar 52 while it plays', few(await snap())); { const { sectionMenu } = require('./lib.cjs'); await ev(() => studio.set({ follow: false })); await wait(300); show('menu', (await sectionMenu(s, 4)).slice(0, 60)); await page.click('#menu >> text=Play from here'); await wait(900); show('Play from here, in the menu of Verse 2 (bar 52)', few(await snap())); } await wait(2500); show('2.5 s later', few(await snap())); show('', await look(ev)); await page.keyboard.press('Space'); await wait(400); show('Space', few(await snap())); await page.keyboard.press('Space'); await wait(900); show('Space again', few(await snap())); await wait(300);
  },
  async over(s) {   // how long does it go round after Use it?
    const { page, ev, snap, wait, sounds } = s; await ruler(s, 40); await ev(() => studio.select([studio.index.lanes.get('bass')[1].id])); await page.click('#rail [data-v=sounds]'); await wait(800); await page.fill('#sounds-words', 'dark bass'); await wait(500); await page.click('.sounds li >> nth=1 >> .hear'); await sounds(); await page.click('.sounds li >> nth=1 >> .use'); const a = []; for (let i = 0; i < 24; i++) { await wait(1000); a.push((await snap()).at); } show('used, then nothing pressed: bars, each second', a.join(' ')); show('', await look(ev)); show('now', few(await snap()));
  },
};
run(async () => { const s = await start(); await scenes[process.argv[2]](s); show('errors', s.t.errors); await s.close(); });
