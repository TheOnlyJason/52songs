const { open } = require('../page.cjs'); let bad = 0; const ok = (c, m) => { if (!c) { console.log(`FAIL ${m}`); bad++; } };
(async () => {
  const t = await open({ width: 900, height: 700 }), { page } = t; await page.waitForFunction(() => window.studio?.booted, null, { timeout: 9000 });
  // the first song of every style; those of single styles all, when they are named: 48 would take six minutes
  const ids = (await page.evaluate(async () => { const { STYLES, turnsOf } = await import('/rack/styles.js'); return STYLES.flatMap(s => Array.from({ length: turnsOf(s.id) }, (_, k) => k ? `${s.id}${k}` : s.id)); })).filter(i => i !== 'empty' && (process.argv.length < 3 && !/\d$/.test(i) || process.argv.includes(i) || process.argv.includes(i.replace(/\d$/, ''))));
  for (const id of ids) {
    const r = await page.evaluate(async id => {
      const [{ build }, { renderSong, renderParts }, { fft, power, peak }] = await Promise.all([import('/rack/styles.js'), import('/render.js'), import('/dsp.js')]), p = build({ style: id.replace(/\d$/, ''), turn: +(/\d$/.exec(id)?.[0] || 0) }), db = x => +(10 * Math.log10(Math.max(x, 1e-12))).toFixed(1);
      const a = await renderSong(p), rate = a.rate, L = a.left, R = a.right, to = Math.min(Math.round(p.length * 60 / p.bpm * rate), L.length), rms = db((power(L, 0, to) + power(R, 0, to)) / 2), top = Math.max(peak(L), peak(R));
      const edges = [0, 250, 800, 2500, 20000], e = [0, 0, 0, 0], n = 8192; for (let i = 0; i + n < to; i += n) for (const c of [L, R]) { const re = new Float64Array(n), im = new Float64Array(n); for (let k = 0; k < n; k++) re[k] = c[i + k] * (0.5 - 0.5 * Math.cos(2 * Math.PI * k / n)); fft(re, im); for (let k = 1; k < n / 2; k++) { const f = k * rate / n, b = edges.findIndex((x, j) => f >= x && f < edges[j + 1]); if (b >= 0 && b < 4) e[b] += re[k] ** 2 + im[k] ** 2; } }
      const all = e.reduce((x, y) => x + y), ready = p.patterns.filter(q => /^ornament/.test(q.part)), all_ = { ...p, clips: [...p.clips, ...ready.map(q => ({ id: `${q.id}@0`, p: q.id, t: 0, len: p.length }))] }, parts = await renderParts(all_, { from: 0, to: p.length }), tracks = Object.fromEntries(Object.entries(parts.tracks).map(([k, [l, q]]) => [p.tracks.find(t => t.id === k).name, db((power(l, 0, to) + power(q, 0, to)) / 2)]));
      let hot = 0, w = Math.round(rate * 0.05); for (let i = 0; i < to; i += w) if (Math.max(peak(L, i, Math.min(i + w, to)), peak(R, i, Math.min(i + w, to))) > 0.985) hot++; return { roles: p.tracks.map(t => ready.find(q => q.track === t.id)?.part.split(' ')[0] || t.role), levels: p.tracks.map(t => db((power(parts.tracks[t.id][0], 0, to) + power(parts.tracks[t.id][1], 0, to)) / 2)), rms, top: +top.toFixed(2), hot: +(100 * hot * w / to).toFixed(1), bands: e.map(x => Math.round(100 * x / all)), tracks };
    }, id);
    console.log(id.padEnd(10), `${r.rms} dB, peak ${r.top}, at the limit ${r.hot} %, bands ${r.bands.join('/')}`, Object.entries(r.tracks).map(([k, v]) => `${k} ${v}`).join(', '));
    if (process.env.JSON) require('fs').appendFileSync(process.env.JSON, JSON.stringify({ id, ...r }) + '\n');
    ok(r.rms > -24 && r.rms < -14, `${id}: level ${r.rms}`); ok(r.hot < 1, `${id}: at the limit ${r.hot} %`); ok(r.bands[0] >= 38 && r.bands[0] <= 72 && r.bands[1] <= 40 && r.bands[2] >= 3 && r.bands[2] <= 24 && r.bands[3] >= 1.5 && r.bands[3] <= 14, `${id}: balance ${r.bands.join('/')}`);
  }
  ok(!t.errors.length, `errors ${t.errors.slice(0, 3)}`); await t.close(); console.log(bad ? `${bad} failed` : 'all passed'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log(`FAIL ${e.stack}`); process.exit(1); });
