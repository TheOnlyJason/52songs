// newcomer, melody in the head: start panel, "Sing or play into it", microphone on, Record. Where does the melody go?
const { phone, audit, singer } = require('./lib.cjs');
(async () => {
  const t = await phone({ init: singer }), { page } = t; await t.wait(600); await t.shot('03-0-start');
  const way = page.locator('#desk-start .way', { hasText: 'Sing or play into it' }); await way.scrollIntoViewIfNeeded(); await t.tap(way); await t.wait(500);
  await t.tap(page.getByRole('button', { name: 'Switch the microphone on' })); await page.waitForFunction(() => studio.record.mic.state === 'on'); await t.wait(600); await t.shot('03-1-mic-on');
  console.log(await t.ev(() => document.querySelector('#tool-body').innerText));
  await t.tap('.record [data-k=go]'); await page.waitForFunction(() => studio.record.rec.phase === 'count' && studio.record.rec.t0, null, { timeout: 20000, polling: 15 }); await t.shot('03-2-count');
  await t.ev(() => { const q = 60 / studio.project.bpm; return singer([67, 69, 71, 74, 72, 71, 69, 67].map((n, i) => ({ t: 0.02 + i * q, l: q * 0.85, n: n - 12, off: 10, v: 'uoa'[i % 3] }))); }); await t.wait(3500); await t.shot('03-3-on');
  console.log(JSON.stringify(await t.ev(() => ({ playing: studio.player.playing, pos: studio.player.position, week: studio.state.week, bpm: studio.project.bpm, peak: studio.player.peak }))));
  await t.wait(2500); await t.tap('.record [data-k=go]'); await page.waitForFunction(() => studio.record.rec.phase === 'idle', null, { timeout: 30000 }); await t.wait(1200); await t.shot('03-4-after');
  console.log(JSON.stringify(await t.ev(() => ({ say: document.querySelector('#say').textContent, week: studio.state.week, title: studio.project.title, tracks: studio.project.tracks.filter(k => k.kind === 'audio').map(k => k.name), clip: studio.project.clips.filter(c => studio.index.tracks.get(studio.index.pats.get(c.p).track).kind === 'audio').map(c => [c.t / studio.project.bar + 1, c.len]) }))));
  await t.ev(() => studio.shell.hide()); await t.wait(500); await t.shot('03-5-closed');
  console.log('taps', await t.taps(), 'errors', t.errors); await t.close();
})().catch(e => { console.log('FAIL', e.stack); process.exit(1); });
