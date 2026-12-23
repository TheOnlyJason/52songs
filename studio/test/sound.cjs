// node studio/test/sound.cjs [week] [live|file|times] : live playback, looping, edits while playing, and file export in a real browser; times: when the hits in an exported file come, and whether changes within a note arrive.
// Writes raw 16-bit stereo to studio/test/out/ for comparison with an offline render of the song.
const fs = require('fs'), path = require('path'), { open } = require('./page.cjs'), out = path.join(__dirname, 'out');
const week = process.argv[2] || '01', only = process.argv[3]; let bad = 0; const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) bad++; };
(async () => {
  fs.mkdirSync(out, { recursive: true }); const t = await open({ path: `test/sound.html?w=${week}` }), { page } = t; await page.waitForFunction(() => window.ready);
  const t0 = Date.now(); await page.click('#go'); ok(await page.evaluate(() => window.woke) === 'ok', `engine and sounds loaded in ${Date.now() - t0} ms`);
  if (!only || only === 'live') {
    const hook = await page.evaluate(() => { const s = model.project.sections.find(x => x.hook); return [s.t, s.len]; });
    const r = await page.evaluate(async ([a]) => {
      const wait = ms => new Promise(r => setTimeout(r, ms)), spb = 60 / model.project.bpm, res = {}, near = () => player.position; const m0 = player.engine.sc.getMetrics();
      await player.play(a); await wait(1000); res.pos = (near() - a) * spb; await wait(1500); res.pos2 = (near() - a) * spb; res.peak = player.peak; res.light = Math.max(...model.project.tracks.map(t => player.light(t.id)));
      const c = model.project.clips.find(c => c.t > a + 8), t1 = performance.now(); model.edit('pitch', p => M.transposeClips(p, c.id, 1)); model.edit('mute', p => M.setTrack(p, 'drums', { mute: true })); res.edit = performance.now() - t1; await wait(800); model.undo(); model.undo(); res.playing = player.playing;
      player.setLoop([a, a + 2 * model.project.bar]); await wait(200); const seen = []; for (let i = 0; i < 40; i++) { seen.push(player.position); await wait(100); } res.loop = [Math.min(...seen) - a, Math.max(...seen) - a, seen.filter((x, i) => i && x < seen[i - 1]).length];
      player.setLoop(null); player.seek(a + 40); await wait(400); res.seek = player.position - a; const pat = model.project.clips.find(c => c.t >= a), len = model.project.patterns.find(q => q.id === pat.p).len; player.setPattern(pat.p, pat.id); await wait(600); res.pat = [player.position, len]; await wait(500); player.setPattern(null);
      await wait(200); player.pause(); res.rest = player.rest; await wait(300); res.after = player.playing; player.stop(); await player.audition(pat, model.project.patterns.find(q => q.id === pat.p).notes[0], model.project.patterns.find(q => q.id === pat.p).track); await wait(600);
      player.seek(player.end - 2); await player.play(); await wait(9000); res.ended = !player.playing; res.home = player.rest; const m = player.engine.sc.getMetrics(); res.late = m.engineSchedulerLates; res.glitch = m.glitchCount - m0.glitchCount; res.health = player.engine.sc.getSystemReport().health; res.nodes = m.scsynthNodeCount ?? m.engineNodeCount; return res;
    }, hook);
    console.log(JSON.stringify(r).slice(0, 900)); ok(Math.abs(r.pos - 0.85) < 0.25 && Math.abs(r.pos2 - r.pos - 1.5) < 0.08, 'position follows the clock'); ok(r.peak > 0.05 && r.light > 0, 'meters move'); ok(r.edit < 120 && r.playing, `an edit while playing takes ${r.edit.toFixed(0)} ms`);
    const bar2 = await page.evaluate(() => 2 * model.project.bar); ok(r.loop[0] >= -0.05 && r.loop[1] <= bar2 + 0.05 && r.loop[2] >= 1, `loop region repeats (${r.loop.map(x => x.toFixed(1))})`); ok(r.pat[0] >= 0 && r.pat[0] <= r.pat[1], 'loop mode plays the loop alone'); ok(!r.after && r.rest > 0, 'pause keeps the place'); ok(r.ended, 'stops by itself at the end'); ok(r.glitch === 0, `glitches ${r.glitch}, late ${r.late}`);
    // record 12 s of the hook as heard
    const raw = await page.evaluate(async a => { const wait = ms => new Promise(r => setTimeout(r, ms)); await rec.start(); await player.play(a); await wait(12500); player.stop(); await wait(100); const p = rec.stop(), n = p.length * 128, l = new Float32Array(n), r = new Float32Array(n); p.forEach((x, i) => { l.set(x[1], i * 128); r.set(x[2], i * 128); }); return b64(l, r); }, hook[0]);
    fs.writeFileSync(path.join(out, `live-${week}.raw`), Buffer.from(raw, 'base64')); console.log(`     hook at ${(hook[0] * 60 / await page.evaluate(() => model.project.bpm)).toFixed(2)} s recorded to studio/test/out/live-${week}.raw`);
  }
  if (!only || only === 'file') {
    const r = await page.evaluate(async () => { const t0 = performance.now(), seen = []; const a = await renderSong(model.project, { onProgress: x => seen.push(x) }), t1 = performance.now(), raw = b64(a.left, a.right), secs = a.left.length / a.rate, t2 = performance.now(), mp3 = await encodeMp3(a, { title: model.project.title }), t3 = performance.now(); let s = ''; for (let i = 0; i < mp3.length; i += 32768) s += String.fromCharCode.apply(null, mp3.subarray(i, i + 32768)); return { raw, mp3: btoa(s), secs, render: t1 - t0, encode: t3 - t2, steps: seen.length, last: seen[seen.length - 1] }; });
    fs.writeFileSync(path.join(out, `file-${week}.raw`), Buffer.from(r.raw, 'base64')); fs.writeFileSync(path.join(out, `file-${week}.mp3`), Buffer.from(r.mp3, 'base64')); ok(r.secs > 60, `${r.secs.toFixed(1)} s rendered in ${(r.render / 1000).toFixed(1)} s, encoded in ${(r.encode / 1000).toFixed(1)} s, ${(r.mp3.length * 0.75 / 1e6).toFixed(1)} MB`);
  }
  if (!only || only === 'times') {   // four drum hits: in an exported file each stands where it belongs, the first one too, even when the page is held up while the file is made; in both ways of making it
    const hits = page => page.evaluate(async () => {
      const p = model.project, t = p.tracks.find(x => x.kind === 'drums'), q = p.patterns.find(x => x.track === t.id && x.notes.length), beats = [0, 2, 4, 6], bpm = 168, busy = ms => { const end = performance.now() + ms; while (performance.now() < end); };
      const four = { ...p, bpm, master: [], length: 8, tracks: p.tracks.map(x => ({ ...x, fx: [] })), patterns: [{ ...q, len: 8, notes: beats.map((b, i) => ({ i, t: b, n: 60, l: 0.5, x: t.voices.findIndex(v => v.layers[0].y[0] === '*') })) }], clips: [{ id: 'a', p: q.id, t: 0, len: 8 }], sections: [{ ...p.sections[0], t: 0, len: 8 }] };
      const hits = async hold => { let held = 0; const a = await renderSong(four, { onProgress: x => { if (hold && x > 0.2 && !held++) busy(hold); } }), l = []; let quiet = 1e9; a.left.forEach((v, i) => { if (Math.abs(v) > 0.003) { if (quiet > 6000) l.push(i / 44.1); quiet = 0; } else quiet++; }); return l; };
      return { want: beats.map(b => b * 60000 / bpm), free: await hits(0), held: await hits(1200) };
    });
    const a = await hits(page), u = await open({ path: `test/sound.html?w=${week}`, stops: false }); await u.page.waitForFunction(() => window.ready); await u.page.click('#go'); await u.page.evaluate(() => window.woke); const b = await hits(u.page); u.errors.forEach(e => ok(false, e)); await u.close();
    const r = { want: a.want, 'one after the other': a.free, 'held up for 1.2 s': a.held, 'played through (Firefox)': b.free, 'played through, held up for 1.2 s': b.held };
    for (const [k, l] of Object.entries(r)) if (k !== 'want') ok(l.length === 4 && l[0] >= 0 && l[0] < 60 && l.every((x, i) => Math.abs(x - l[0] - r.want[i]) < 3), `hits in the file, ${k}: ${l.map(x => x.toFixed(0)).join(', ')} ms, expected ${r.want.map(x => (x + l[0]).toFixed(0)).join(', ')}`);
  }
  if (!only || only === 'times') {   // 32 notes that jump up an octave as they begin, each a little later within the 128 samples the engine works out at a time: a change that comes too soon after the start would be lost
    const lost = await page.evaluate(async () => {
      const p = model.project, notes = []; for (let i = 0; i < 32; i++) notes.push({ i, t: (Math.round((i * 0.5 + 0.25) * 44100 / 128) * 128 + i * 4 + 1) / 44100 * 2, n: 60, l: 0.8 });
      const track = { ...p.tracks.find(x => x.kind === 'notes'), id: 'x', fx: [], vol: 1, voices: [{ len: 0.8, layers: [{ y: 'beep', m: 's', amp: 0.5, a: { sustain: 0.6, release: 0.2 }, c: [{ dt: 0, a: { dn: 12 } }] }] }] };
      const a = await renderSong({ ...p, bpm: 120, master: [], length: 34, tracks: [track], patterns: [{ id: 'q', track: 'x', name: 'q', len: 34, notes }], clips: [{ id: 'a', p: 'q', t: 0, len: 34 }], sections: [{ ...p.sections[0], t: 0, len: 34 }] }), first = a.left.findIndex(v => Math.abs(v) > 0.002);
      return notes.map(n => { const from = first + Math.round((n.t - notes[0].t) / 2 * 44100) + 6000, x = a.left.subarray(from, from + 8820); let k = 0; for (let i = 1; i < x.length; i++) if (x[i - 1] < 0 && x[i] >= 0) k++; return Math.round(k / 0.2); }).filter(hz => Math.abs(hz - 523) > 12);
    });
    ok(!lost.length, `a change right at the start of a note reaches all 32 notes${lost.length ? `; ${lost.length} went on at ${lost.join(', ')} Hz` : ''}`);
  }
  t.errors.forEach(e => ok(false, e)); await t.close(); console.log(bad ? `${bad} FAILED` : 'all ok'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
