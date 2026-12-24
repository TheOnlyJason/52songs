// proof: the synth behind 62 sounds takes any settings from the project alone, live and in files (nothing in the engine has to be built)
const { run, at, withClaude, toWav } = require('./kit.cjs');
run({ init: withClaude }, async (t, page) => {
  await t.newSong('trap'); await page.waitForTimeout(500);
  const r = await page.evaluate(async () => {
    const { renderParts } = await import('./render.js'), { spectrum } = await import('./dsp.js'), S = studio.sounds; const [p, id] = S.put(studio.project, 'lead', S.library().find(s => s.name === 'Soft lead').id), out = {}, voice = p.tracks.find(k => k.id === 'lead').voices[0]; out.voice = voice;
    const other = a => ({ ...p, tracks: p.tracks.map(k => k.id !== 'lead' ? k : { ...k, voices: k.voices.map(v => ({ ...v, layers: v.layers.map(l => ({ ...l, a: { ...l.a, ...a } })) })) }) });
    const measure = async q => { const x = (await renderParts(q, { from: 0, to: 8, tracks: ['lead'], tail: 0 })).tracks.lead[0], s = spectrum(x, { n: 4096 }), e = s.p || s.power || s; let a = 0, b = 0, hz = 44100 / 4096; for (let i = 2; i < 1500; i++) { const v = Array.isArray(e) || e.length ? e[i] : 0; a += v; b += v * i * hz; } let pk = 0, sq = 0; for (const v of x) { pk = Math.max(pk, Math.abs(v)); sq += v * v; } return { centre: Math.round(b / a), peak: +pk.toFixed(3), rms: +(10 * Math.log10(sq / x.length)).toFixed(1) }; };
    out.asItIs = await measure(p); out.dark = await measure(other({ cutoff: 60, res: 0.6, env: 0 })); out.pluck = await measure(other({ cutoff: 55, env: 60, fd: 0.12, fs: 0, res: 0.5 })); out.unison = await measure(other({ saw: 1, detune: 35, width: 1, sub: 0.5, pulse: 0, tri: 0 }));
    // live: how long from the change to the sound
    studio.edit('sound', () => p); await studio.player.play(0); await new Promise(ok => setTimeout(ok, 1500)); const at = performance.now(); studio.edit('knob', () => other({ cutoff: 60, res: 0.6 })); out.live = [studio.player.live === studio.project, Math.round(performance.now() - at)]; return out;
  }); console.log(JSON.stringify(r, null, 1));
});
