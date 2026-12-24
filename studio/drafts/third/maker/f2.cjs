// proof: an instrument as a recording in place, with calls that are there already; time, level, difference; and what the person can do with it then
const { run, at, withClaude, toWav } = require('./kit.cjs');
run({ init: withClaude }, async (t, page) => {
  await t.newSong('trap'); await page.keyboard.press('Space'); await page.waitForTimeout(800);
  const r = await page.evaluate(async () => {
    const { renderParts } = await import('./render.js'), app = studio, p = app.project, t0 = performance.now(), a = await renderParts(p, { from: 0, to: 32, tracks: ['lead'], tail: 0 }), t1 = performance.now(), [l, rr] = a.tracks.lead;
    const s = await app.record.store([l, rr], a.rate, { name: 'Melody as a recording' }), t2 = performance.now(); app.record.place([s], { t: 0, trackName: 'Melody, recorded', role: 'lead', label: 'as a recording' }); const id = app.project.tracks.at(-1).id, t3 = performance.now();
    const b = (await renderParts(app.project, { from: 0, to: 32, tracks: [id], tail: 0 })).tracks[id], db = x => 10 * Math.log10(x.reduce((s, v) => s + v * v, 0) / x.length + 1e-14); let best = [0, 1e9]; const g = 10 ** ((db(l) - db(b[0])) / 20); for (let d = -400; d <= 400; d++) { let e = 0; for (let i = 20000; i < 120000; i += 3) { const v = l[i] - (b[0][i + d] || 0) * g; e += v * v; } if (e < best[1]) best = [d, e]; } let e0 = 0; for (let i = 20000; i < 120000; i += 3) e0 += l[i] * l[i];
    return { render: Math.round(t1 - t0), store: Math.round(t2 - t1), place: Math.round(t3 - t2), seconds: l.length / 44100, id, levels: [db(l), db(b[0])].map(v => +v.toFixed(2)), shiftMs: best[0] / 44.1, residual: +(10 * Math.log10(best[1] / e0)).toFixed(1) };
  }); console.log(JSON.stringify(r)); await page.waitForTimeout(600); await t.shot('f2-bounced');
  const q = await at.song(page, 4, r.id); await page.mouse.click(q.x, q.y); await page.waitForTimeout(200); await page.mouse.click(q.x, q.y, { button: 'right' }); await page.waitForTimeout(300); console.log(JSON.stringify(await t.menu()));
});
