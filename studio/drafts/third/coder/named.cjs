// what the ready settings that Claude can name do to the level of the instrument they are put on: own trap song, hook 2, bars 33-40
const { own } = require('./own.cjs');
(async () => {
  const l = await own(), { page } = l;
  const r = await page.evaluate(async () => {
    const { renderParts } = await import('/render.js'), { apply } = await import('/ops.js'), p = studio.project, id = n => p.tracks.find(t => t.name === n).id, from = 32 * 4, to = 40 * 4, out = [];
    const rms = ch => { let s = 0, n = 0; for (const c of ch) { for (const x of c) s += x * x; n += c.length; } return 10 * Math.log10(s / n); };
    const low = async ([a, b], rate, hz) => { const c = new OfflineAudioContext(2, a.length, rate), buf = c.createBuffer(2, a.length, rate); buf.copyToChannel(a, 0); buf.copyToChannel(b, 1); const s = c.createBufferSource(); s.buffer = buf; let n = s; for (let i = 0; i < 2; i++) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = hz; n.connect(f); n = f; } n.connect(c.destination); s.start(); const o = await c.startRendering(); return rms([o.getChannelData(0), o.getChannelData(1)]); };
    const peak = ch => { let m = 0; for (const c of ch) for (const x of c) m = Math.max(m, Math.abs(x)); return 20 * Math.log10(m); };
    const one = async (name, q) => { const h = await renderParts(q, { from, to, tracks: [id(name)] }), t = h.tracks[id(name)]; return { rms: +rms(t).toFixed(1), low120: +(await low(t, h.rate, 120)).toFixed(1), peak: +peak(t).toFixed(1) }; };
    for (const [name, sets] of [['Drums', ['', 'punchy drums', 'big room drums', 'dusty drums', 'tight kick', 'glue']], ['808', ['', 'round bass', 'growling bass', 'warm tape']], ['Melody', ['', 'clear vocal', 'up front', 'wide and soft', 'sparkling', 'far away', 'lo-fi']]]) for (const s of sets) { const q = s ? apply(p, [{ op: 'effect', tracks: name, named: s }]) : { project: p, failed: [] }; if (q.failed.length) { out.push([name, s, q.failed]); continue; } out.push([name, s || '(as it is)', await one(name, q.project)]); }
    return out;
  });
  for (const x of r) console.log(JSON.stringify(x)); console.log('errors', l.errors); await l.close();
})().catch(e => { console.error(e); process.exit(1); });
