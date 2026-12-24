// after humming over a style: what lies where on the melody's row, what plays at the same time, what Play does next
const { phone, singer } = require('./lib.cjs');
(async () => {
  const t = await phone({ init: singer }), { page } = t; await t.wait(600);
  await t.tap(`#desk-start [data-style=pop]`); await t.until(() => watch.sounds() && /^o/.test(studio.state.week)); await t.wait(1500);
  const lane = () => t.ev(() => { const p = studio.project, tr = p.tracks.find(k => k.name === 'Melody'); return p.clips.filter(c => p.patterns.find(q => q.id === c.p).track === tr.id).map(c => { const q = p.patterns.find(x => x.id === c.p); return { name: q.name, from: c.t / p.bar + 1, bars: c.len / p.bar, notes: q.notes.map(n => [+n.t.toFixed(2), n.n]).slice(0, 12) }; }); });
  console.log('melody before', JSON.stringify(await lane()), 'length bars', await t.ev(() => studio.project.length / studio.project.bar));
  await t.tap('#rail [data-v=play]'); await page.waitForFunction(() => studio.player.status === 'ready' && studio.player.hint === 'interactive', null, { timeout: 40000 }); await t.wait(1500);
  await page.locator('.tool select').first().selectOption({ label: 'Melody' }); await t.wait(500); console.log('text', JSON.stringify(await t.ev(() => [...document.querySelectorAll('.tool.play p.quiet, .tool p.quiet')].map(p => p.textContent).slice(0, 2))));
  await t.tap('.tool [data-k=hum]'); await page.waitForFunction(() => studio.record.rec.phase === 'count' && studio.record.rec.t0, null, { timeout: 30000, polling: 15 });
  await t.ev(() => { const q = 60 / studio.project.bpm; return singer([67, 69, 71, 74, 72, 71, 69, 67].map((n, i) => ({ t: 0.02 + i * q, l: q * 0.85, n: n - 12, off: 10, v: 'uoa'[i % 3] }))); });
  await page.waitForFunction(() => studio.record.rec.phase === 'on', null, { timeout: 20000 }); await page.waitForFunction(() => !studio.record.hum.on, null, { timeout: 40000 }); await t.wait(500);
  console.log('melody after', JSON.stringify(await lane(), null, 1)); const o = await t.ev(() => { const p = studio.project, tr = p.tracks.find(k => k.name === 'Melody'), l = p.clips.filter(c => p.patterns.find(q => q.id === c.p).track === tr.id); return l.some((a, i) => l.some((b, k) => k > i && a.t < b.t + b.len && b.t < a.t + a.len)); }); console.log('two blocks of the melody at the same time:', o);
  // the person closes the panel to see it
  await t.tap('#tool-close'); await t.wait(600); await t.shot('06-1-closed'); await t.tap('#tabs [data-v=notes]'); await t.wait(700); await t.shot('06-2-notes'); await t.tap('#tabs [data-v=song]'); await t.wait(700); await t.shot('06-3-song');
  await t.tap('#play'); await t.wait(1500); console.log('after Play', JSON.stringify(await t.ev(() => ({ pos: studio.player.position / 4 + 1, loop: studio.state.loop, looping: studio.state.looping, mode: studio.state.mode }))));
  console.log('errors', t.errors); await t.close();
})().catch(e => { console.log('FAIL', e.stack); process.exit(1); });
