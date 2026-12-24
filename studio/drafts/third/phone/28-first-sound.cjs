// one tap on a style until it sounds: what is on the screen meanwhile, where the time goes. REPS times, on whatever the machine has left; the load is printed beside it
const { phone } = require('./lib.cjs'), os = require('os');
(async () => {
  const reps = +process.env.REPS || 3, slow = +process.env.SLOW || 4, style = process.env.STYLE || 'pop', rows = [];
  for (let r = 0; r < reps; r++) {
    const t = await phone({ slow }), { page } = t; await t.wait(+process.env.WAIT || 1500); const bench = await t.ev(() => { const a = performance.now(); let x = 0; for (let i = 0; i < 3e7; i++) x = (x * 31 + i) | 0; return performance.now() - a; });
    await t.ev(() => { window.marks = []; const p = studio.player; let was = ''; window.iv = setInterval(() => { const s = [p.status, studio.state.week, p.playing, p.peak > 0.01].join(); if (s !== was) { was = s; marks.push([Math.round(performance.now() - watch.at), s]); } }, 8); });
    await t.tap(`#desk-start [data-style=${style}]`); if (r === 0) for (const k of [600, 2000, 4000]) { const d = k - await t.ev(() => performance.now() - watch.at); if (d > 0) await t.wait(d); await t.shot(`28-${k}`); }
    const s = await t.until(() => watch.sounds() && /^o/.test(studio.state.week), 40000); rows.push({ ms: Math.round(s), bench: Math.round(bench), load: os.loadavg()[0].toFixed(1), marks: JSON.stringify((await t.ev(() => marks)).slice(-7)) }); await t.close();
  }
  console.table(rows.map(({ ms, bench, load }) => ({ ms, bench, load }))); for (const r of rows) console.log(r.marks);
})().catch(e => { console.log('FAIL', e.stack); process.exit(1); });
