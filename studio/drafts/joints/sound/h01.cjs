// several short scenes, one page each: node h01.cjs NAME
const { start, show, run, pick, sectionMenu, ruler } = require('./lib.cjs');
const few = x => JSON.stringify(pick(x, 'on', 'whose', 'pos', 'spot', 'at', 'loop', 'stateLoop', 'looping', 'mode', 'button', 'guarded', 'evened', 'say'));
const change = async s => { const { page, ev, wait } = s; const hook = await ev(() => studio.project.sections.findIndex(x => x.hook)); await sectionMenu(s, hook); await page.click('#menu >> text=Three other takes on this section'); await page.waitForFunction(() => studio.takes.open); await wait(1200); };
const scenes = {
  // Play before, then after is on; then the Clip panel is opened
  async compareclip(s) {
    const { page, ev, snap, wait, sounds } = s; await change(s); if (await ev(() => studio.player.playing)) { await page.keyboard.press('Space'); await wait(200); } await page.click('.takes-compare'); await sounds(); await wait(1500); show('in turn', few(await snap())); await page.click('#rail [data-v=clip]'); await wait(2500); show('Clip opened', few(await snap())); show('the clip panel', await ev(() => ({ playing: studio.clip.panel.live.playing, clock: document.querySelector('.clip')?.innerText.match(/[\d.]+ of [\d.]+ s/)?.[0], button: document.querySelector('.clip-play')?.getAttribute('aria-label') || document.querySelector('.clip-play')?.title }))); await wait(3000); show('3 s later', few(await snap())); await page.screenshot({ path: 'h01-compareclip.png' }); show('is the song itself', await ev(() => studio.player.live === studio.project));
  },
  // only the open loop plays; the Clip panel is opened and closed
  async loopclip(s) {
    const { page, ev, snap, wait, sounds } = s; await ev(() => { const h = studio.project.sections.find(x => x.hook), c = studio.index.lanes.get('bass').find(c => c.t >= h.t); studio.select([c.id]); }); await ruler(s, 140); await page.click('#mode [data-v=loop]'); await page.keyboard.press('Space'); await sounds(); await wait(1000); await page.keyboard.press('Space'); await wait(200); show('Loop, paused', few(await snap())); await page.click('#rail [data-v=clip]'); await page.waitForFunction(() => studio.clip.panel?.live.playing); await wait(1500); show('clip', few(await snap())); await page.click('#rail [data-v=clip]'); await wait(500); show('Clip closed', few(await snap()));
  },
  // the sound is finished (its take is open: both play equally loud), then another song is opened
  async evened(s) {
    const { page, ev, snap, wait, sounds, listen } = s; await page.click('#rail [data-v=doctor]'); await page.click('.tool.doctor button:has-text("Finish the sound")'); await page.waitForFunction(() => studio.takes.open, null, { timeout: 300000 }); await wait(1500); show('finished', few(await snap())); show('volume of the output', await ev(() => studio.player.output)); await page.keyboard.press('Space'); await wait(300);
    if (process.argv[3] === 'new') { await page.click('#new-song'); await wait(500); await page.click('.styles [data-v=trap]'); await sounds(); await wait(1500); show('a style is heard', few(await snap())); show('peak', await listen(3000)); await page.getByRole('button', { name: 'Make the song' }).click(); await page.waitForFunction(() => studio.state.week[0] === 'o'); await wait(1500); show('the new song', few(await snap())); show('peak', await listen(3000)); }
    else { await page.click('#pick'); await page.click('#menu >> text=Week 12'); await page.waitForFunction(() => studio.state.week === '12'); await wait(800); show('week 12', few(await snap())); await page.keyboard.press('Space'); await sounds(); await wait(800); show('plays', few(await snap())); }
  },
  // an idea is heard with H (an own beat: the next step of the song), and the person clicks on another bar
  async idea(s) {
    const { page, ev, snap, wait, sounds } = s; await ev(() => studio.songs.make({ style: 'pop', bpm: 100, key: 'G major', title: 'Mine' })); await wait(800); await ev(() => studio.player.stop()); await wait(1200); const text = await ev(() => document.querySelector('#next')?.innerText.replace(/\s+/g, ' ')); show('the line Next', text); await ev(() => { studio.set({ panel: 'song' }); }); await page.click('#next .ic >> nth=0'); await sounds(); await wait(1500); show('heard', few(await snap())); show('line', await ev(() => document.querySelector('#next').innerText.replace(/\s+/g, ' ').slice(0, 120))); await ruler(s, 24); await wait(900); show('a click on bar 7', few(await snap())); await page.keyboard.press('Space'); await wait(400); show('Space', few(await snap())); await wait(200); await page.keyboard.press('Space'); await wait(700); show('Space again', few(await snap()));
  },
};
run(async () => { const s = await start({ patience: 20000 }); await scenes[process.argv[2]](s); show('errors', s.t.errors); await s.close(); });
