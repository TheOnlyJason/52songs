// node v01.cjs NAME
const { start, show, run, pick, sectionMenu, ruler } = require('./lib.cjs');
const few = x => JSON.stringify(pick(x, 'on', 'whose', 'pos', 'spot', 'at', 'loop', 'stateLoop', 'looping', 'mode', 'pattern', 'button', 'guarded', 'say'));
const bass = s => s.ev(() => { const h = studio.project.sections.find(x => x.hook), c = studio.index.lanes.get('bass').find(c => c.t >= h.t); studio.select([c.id]); });
const heardNow = s => s.ev(async () => { const v = studio.player, seen = new Set(), end = performance.now() + 1500; while (performance.now() < end) { for (const x of v.voices) if (x.t < v.engine.now()) seen.add(x.n.track); await new Promise(r => setTimeout(r, 30)); } return [...seen].join(', '); });
const scenes = {
  // Loop is on (only the open loop plays), nothing plays: a sound is tried and used
  async looptry(s) {
    const { page, ev, snap, wait, sounds } = s; await bass(s); await page.click('#mode [data-v=loop]'); await page.keyboard.press('Space'); await sounds(); await wait(800); show('Loop plays', few(await snap())); show('   instruments heard', await heardNow(s)); await page.keyboard.press('Space'); await wait(300); await page.click('#rail [data-v=sounds]'); await wait(600); await page.fill('#sounds-words', 'dark bass'); await wait(500); await page.click('.sounds li >> nth=1 >> .hear'); await sounds(); await wait(700); show('a sound is tried', few(await snap())); show('   instruments heard', await heardNow(s)); await page.click('.sounds li >> nth=1 >> .use'); await wait(900); show('used', few(await snap())); show('   instruments heard', await heardNow(s)); show('   the page says', await ev(() => { const b = document.querySelector('#state'); return `${document.querySelector('#mode [aria-checked=true]').textContent}${b.hidden ? '' : ` / ${b.textContent}`}`; })); await page.screenshot({ path: 'v01-looptry.png' });
  },
  // Hear without is on, then the clip is opened, then another tab below
  async withouttab(s) {
    const { page, ev, snap, wait, sounds } = s; await page.click('#desks [data-v=mixer]'); await wait(400); await ev(async () => { const F = await import('/mixer/effects.js'); studio.edit('add distortion', p => F.addEffect(p, 'bass', F.effectNamed('distortion'))[0]); studio.views.mixer.choose('bass', true); }); await wait(300); await page.getByRole('button', { name: 'Hear without' }).click(); await wait(300); await page.click('#rail [data-v=clip]'); await page.waitForFunction(() => studio.clip.panel?.live.playing); await sounds(); await wait(1000); show('clip', few(await snap())); await page.click('#desks [data-v=notes]'); await wait(1200); show('the tab Notes', few(await snap())); show('section that sounds', await ev(() => { const v = studio.player; return v.project.sections.find(x => v.position >= x.t && v.position < x.t + x.len)?.name; }));
  },
  // the song rests at bar 36; Loop is on; 16 styles (or five tunes) opened and closed; back to Song
  async songat(s) {
    const { page, ev, snap, wait, sounds } = s; await bass(s); await ruler(s, 300); await wait(300); show('the song rests at', (await snap()).at); await page.click('#mode [data-v=loop]'); await wait(200); show('Loop', few(await snap())); await page.click('#rail [data-v=feed]'); await page.click('.feed-start'); await page.waitForFunction(() => studio.feed.stage && studio.player.playing, null, { timeout: 60000 }); await wait(3000); await page.keyboard.press('Escape'); await wait(500); show('16 styles closed', few(await snap())); await page.click('#mode [data-v=song]'); await wait(300); show('Song again', few(await snap()));
  },
  // something is loading for the first time (Play was pressed), and Sing it is opened at once
  async pending(s) {
    const { page, ev, snap, wait, sounds, listen } = s; await page.keyboard.press('Space'); await wait(30); show('Play pressed', few(await snap())); await ev(() => studio.sing.open(3)); await wait(300); show('Sing it', `${await ev(() => `${studio.sing.step}, ${studio.player.status}`)}`); for (let i = 0; i < 8; i++) { await wait(700); show(`${((i + 1) * 0.7).toFixed(1)} s`, `${few(await snap())} buttons: ${await ev(() => [...document.querySelectorAll('#singing button')].filter(b => b.offsetWidth).map(b => b.textContent || b.title).join(' | '))}`); }
  },
};
run(async () => { const s = await start({ patience: 20000 }); await scenes[process.argv[2]](s); show('errors', s.t.errors); await s.close(); });
