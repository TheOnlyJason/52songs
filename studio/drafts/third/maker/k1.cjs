// trial in my own copy of the sources: an effect's knob follows a curve, in a file and live (the page online is not touched)
const { open } = require('./proto/studio/test/page.cjs'); const DIR = __dirname;
(async () => {
  const t = await open({ width: 1200, height: 800, claude: true }), { page } = t; try {
    await page.waitForFunction(() => window.studio?.booted && studio.shell.tools.size > 9, null, { timeout: 40000 }); await page.evaluate(() => studio.tools);
    await page.click('#new-song'); await page.waitForSelector('.styles'); await page.click('.styles [data-v=trap]'); await page.getByRole('button', { name: 'Make the song' }).click(); await page.waitForFunction(() => /^o/.test(studio.state.week)); await page.waitForTimeout(500);
    const r = await page.evaluate(async () => {
      const { renderParts } = await import('./render.js'), { effectNamed, addEffect, valueAt } = await import('./mixer/effects.js'), { setLine } = await import('./mixer/lines.js'), { checked, pack } = await import('./model.js'); const e = effectNamed('lowpass'), n = e.knobs[0];
      let p = studio.project; const s = { name: 'steady noise' }; p = { ...p, scale: { ...p.scale, cnoise: ['attack', 'decay', 'sustain', 'release'] }, tracks: p.tracks.map(k => k.id !== 'pad' ? k : { ...k, fx: [], strip: undefined, voices: [{ len: 32, layers: [{ y: 'cnoise', m: 's', amp: 0.4, a: { attack: 0.01, sustain: 31.9, release: 0.09, cutoff: 130 } }] }] }) }; p.tracks.forEach(k => { for (const f of ['strip', 'rack', 'duck', 'lines']) if (k[f] === undefined) delete k[f]; });
      const q = p.patterns.find(q => q.track === 'pad' && p.clips.some(c => c.p === q.id)); p = { ...p, patterns: p.patterns.map(k => k === q ? { ...k, len: 32, notes: [{ t: 0, n: 60, l: 32, i: 0 }] } : k) };
      const [a] = addEffect(p, 'pad', e, { hz: 14000 }), i = a.tracks.find(k => k.id === 'pad').rack[0].i, b = setLine(a, 'pad', [[4, 0], [20, 1], [20, 0.2]], `fx${i}.hz`), stays = Boolean(checked(JSON.parse(JSON.stringify(pack(b))))) ;
      const x = (await renderParts(a, { from: 0, to: 24, tracks: ['pad'], tail: 0 })).tracks.pad[0], y = (await renderParts(b, { from: 0, to: 24, tracks: ['pad'], tail: 0 })).tracks.pad[0], { fft } = await import('./dsp.js'), N = 4096, spb = 60 / p.bpm, out = [];
      const spec = (z, at) => { const s = new Float64Array(N / 2); for (let k = -6; k <= 6; k++) { const re = new Float64Array(N), im = new Float64Array(N), o = Math.round(at * 44100) + k * 256 - N / 2; for (let j = 0; j < N; j++) re[j] = (z[o + j] || 0) * (0.5 - 0.5 * Math.cos(2 * Math.PI * j / N)); fft(re, im); for (let j = 0; j < N / 2; j++) s[j] += re[j] ** 2 + im[j] ** 2; } return s; };
      for (const beat of [2, 6, 8, 10, 12, 14, 16, 18, 19.5, 21, 23]) { const A = spec(x, beat * spb), B = spec(y, beat * spb), share = beat <= 4 ? 0 : beat < 20 ? (beat - 4) / 16 : 0.2, want = valueAt(n, share); let j0 = 6, got = null; const smooth = (S, j) => { let v = 0; for (let k = -8; k <= 8; k++) v += S[Math.max(j + k, 0)]; return v; }; for (let j = j0; j < 1700; j++) if (smooth(B, j) < smooth(A, j) * 0.355) { got = Math.round(j * 44100 / N); break; } out.push([beat, Math.round(want), got]); }
      // live
      studio.edit('a moving knob', () => b); studio.set({ looping: false }); await studio.player.play(4); await new Promise(ok => setTimeout(ok, 1500)); const live = []; for (let k = 0; k < 5; k++) { const pos = studio.player.position, u = studio.player.session.lanes.get('pad').chain.units[0]; live.push([+pos.toFixed(1), Math.round(u.a.hz), Math.round(valueAt(n, Math.min(Math.max((pos - 4) / 16, 0), 1)))]); await new Promise(ok => setTimeout(ok, 700)); }
      return { sound: s.name, stays, 'beat, wanted Hz, measured Hz (-4.5 dB)': out, 'live: beat, told, wanted now (told is ahead)': live, glitch: studio.player.status };
    }); console.log(JSON.stringify(r, null, 1)); console.log('errors', t.errors);
  } catch (e) { console.log('BROKE', e.message.slice(0, 600)); } await t.close();
})();
