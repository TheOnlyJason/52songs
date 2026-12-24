// what is left of every instrument of the hook on the loudspeaker of a phone: level against the rest of the mix, before and after a steep low cut at 250 Hz (and at 400 Hz, a small phone)
const { open } = require('/tmp/claude-0/s/704629355729/scratchpad/online/studio/test/page.cjs'), serve = require('./serve.cjs');
(async () => {
  const t = await open({ width: 1000, height: 700, claude: true }), { page } = t; await serve(page); page.setDefaultTimeout(600000); await page.waitForFunction(() => window.studio?.booted && studio.shell.tools.size > 9, null, { timeout: 30000 });
  for (const what of process.argv.slice(2)) {
    const r = await page.evaluate(async what => {
      const { songOf } = await import('/clip/song.mjs'), { renderParts } = await import('/render.js'); let p = await songOf(what); if (/^\d+$/.test(what)) { const { prepare } = await import('/model.js'); p = prepare(await (await fetch(`/songs/w${what}.json`)).json()); }
      const h = p.sections.find(s => s.hook), from = h.t + (what === '01' ? 4 : 0), to = Math.min(from + p.bar * 4, h.t + h.len), g = await renderParts(p, { from, to, tail: 0 });
      // two high passes in a row, 24 dB an octave, then the ear's weighting of BS.1770
      const hp = (x, f, q) => { const w = 2 * Math.PI * f / 44100, c = Math.cos(w), a = Math.sin(w) / 2 / q, n = 1 + a, b0 = (1 + c) / 2 / n, b1 = -(1 + c) / n, a1 = -2 * c / n, a2 = (1 - a) / n, y = new Float32Array(x.length); let p1 = 0, p2 = 0, q1 = 0, q2 = 0; for (let i = 0; i < x.length; i++) { const v = x[i], o = b0 * v + b1 * p1 + b0 * p2 - a1 * q1 - a2 * q2; p2 = p1; p1 = v; q2 = q1; q1 = o; y[i] = o; } return y; };
      const { measure } = await import('/export/loudness.js'), mono = ([l, r]) => { const y = new Float32Array(l.length); for (let i = 0; i < y.length; i++) y[i] = (l[i] + r[i]) / 2; return y; }, small = (x, f) => f ? hp(hp(x, f, 0.541), f, 1.307) : x, loud = x => measure([x, x], 44100).lufs; const out = {}; for (const f of [0, 250, 400]) { const whole = loud(small(mono(g.mix), f)); for (const [id, x] of Object.entries(g.tracks)) { const l = loud(small(mono(x), f)); (out[p.tracks.find(k => k.id === id).name] ||= []).push(Number.isFinite(l) ? +(l - whole).toFixed(1) : null); } (out['(mix, LUFS)'] ||= []).push(+whole.toFixed(1)); } return out;
    }, what); console.log(what); for (const [k, v] of Object.entries(r)) console.log('   ', k.padEnd(18), v.join('  '), v[0] !== null && k[0] !== '(' ? `  falls by ${(v[0] - v[1]).toFixed(1)} / ${(v[0] - v[2]).toFixed(1)} dB against the mix` : '');
  }
  console.log('errors', t.errors); await t.close();
})().catch(e => { console.error(e); process.exit(1); });
