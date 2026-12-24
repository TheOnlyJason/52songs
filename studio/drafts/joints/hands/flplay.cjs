// FL keys on, the panel Play with a bass: what R, Z, X do and what their buttons say
const { start, limit } = require('./lib.cjs'); limit(120);
(async () => {
  const s = await start('big'); const { page, ev, shot, wait } = s;
  for (const fl of [false, true]) {
    await ev(v => { studio.flKeys.fl = v; }, fl); await s.block('Bass', 1); await page.click('#rail [data-v=play]'); await wait(2500);
    const tips = await ev(() => [...document.querySelectorAll('.tool .deck button[title]')].filter(b => b.offsetWidth).map(b => `${(b.getAttribute('aria-label') || b.textContent).trim()} -> "${b.title}"`)); console.log('--- FL keys', fl, '| tooltips:', [...new Set(tips)].slice(0, 5).join('; '));
    for (const k of ['r', 'z', 'x']) { const was = await ev(() => ({ o: studio.record.hands.opts.octave, ph: studio.record.hands.phase })); await page.keyboard.down(k); await wait(150); const down = await ev(() => [...studio.record.hands.down.values()].map(d => d.n)); await page.keyboard.up(k); await wait(300); const now = await ev(() => ({ o: studio.record.hands.opts.octave, ph: studio.record.hands.phase })); console.log(`${k.toUpperCase()}: note ${JSON.stringify(down)}, octave ${was.o} -> ${now.o}, ${was.ph} -> ${now.ph}`); if (/count|on|wait/.test(now.ph)) { await ev(() => studio.record.hands.stop()); await wait(500); } }
    await shot(`flplay-${fl}`); await ev(() => { studio.record.hands.stop(); studio.record.hands.set({ octave: 0 }); studio.shell.hide(); while (studio.model.canUndo) studio.model.undo(); }); await wait(300);
  }
  console.log(s.errors); await s.close(); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
