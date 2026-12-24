// the clip plays (panel open) and something in the panel below wants the player: Hear without (Mixer), Play it in (pads of the Channel Rack), an idea heard with H (Ghostwriter), Page Down
const { start, show, run, pick } = require('./lib.cjs');
const few = x => JSON.stringify(pick(x, 'on', 'whose', 'pos', 'spot', 'at', 'loop', 'mode', 'button', 'guarded', 'elsewhere', 'say'));
const scenes = {
  async without(s) {
    const { page, ev, snap, wait, listen } = s; await ev(() => studio.edit('reverb', p => p)); await page.click('#desks [data-v=mixer]'); await wait(400);
    // an effect of one's own on the bass, or Hear without has nothing to do
    await ev(async () => { const F = await import('/mixer/effects.js'); studio.edit('add distortion', p => F.addEffect(p, 'bass', F.effectNamed('distortion'))[0]); }); await clip(s); await ev(() => studio.views.mixer.choose('bass', true)); await wait(400);
    const b = page.getByRole('button', { name: 'Hear without' }); await b.click(); await wait(800); show('Hear without pressed', few(await snap())); show('clip panel', await ev(() => ({ playingSays: studio.clip.panel.live.playing, clock: document.querySelector('.clip')?.innerText.match(/[\d.]+ of [\d.]+ s/)?.[0] }))); show('bar that sounds, by the player\'s own song', await ev(() => { const v = studio.player; return { songLength: v.project.length, sectionThere: v.project.sections.find(x => v.position >= x.t && v.position < x.t + x.len)?.name }; }));
    show('peak', await listen(600)); await wait(3000); show('3 s later', few(await snap())); await b.click(); await wait(800); show('pressed again', few(await snap())); show('sections of what sounds', await ev(() => { const v = studio.player; return v.project.sections.map(x => x.name).join(', ').slice(0, 200); })); show('clip panel', await ev(() => studio.clip.panel.live.playing));
  },
  async pads(s) {
    const { page, ev, snap, wait, listen } = s; await page.click('#desks [data-v=rack]'); await wait(500); await clip(s); await page.getByRole('button', { name: /pads/i }).first().click(); await wait(1200); show('pads', await ev(() => ({ open: studio.rack.pads?.open, note: document.querySelector('.pads-note')?.textContent }))); await page.click('.pads-go'); for (let i = 0; i < 8; i++) { await wait(500); const x = await snap(); show(`${(i + 1) / 2} s`, `${few(x)} ${await ev(() => `${document.querySelector('.pads-go').innerText} / ${document.querySelector('.pads-note').textContent}`)}`); } show('peak', await listen(1500)); await page.screenshot({ path: 'c04-pads.png' });
    await page.keyboard.press('KeyA'); await wait(300); show('after a tap', await ev(() => ({ depth: studio.model.depth, note: document.querySelector('.pads-note').textContent })));
  },
  async pagedown(s) { const { page, ev, snap, wait } = s; await clip(s); await ev(() => { document.activeElement?.blur(); }); show('before', few(await snap())); await page.keyboard.press('PageDown'); await wait(500); show('Page Down', few(await snap())); },
};
const clip = async s => { const { page, sounds, wait } = s; await page.click('#rail [data-v=clip]'); await page.waitForFunction(() => studio.clip.panel?.live.playing); await sounds(); await wait(800); show('clip', few(await s.snap())); };
run(async () => { const s = await start(); await scenes[process.argv[2]](s); show('errors', s.t.errors); await s.close(); });
