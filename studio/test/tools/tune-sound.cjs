// node studio/test/tools/tune-sound.cjs     time effects as they are heard: rendered and played live, against the curves of src/times.js. ALL=1: every number
const { open } = require('../page.cjs'); let bad = 0; const ok = (is, m) => { if (!is) bad++; if (!is || process.env.ALL) console.log(`${is ? 'ok  ' : 'FAIL'} ${m}`); };
const lib = async () => {   // in the page
  window.T = await import('/times.js'); window.renderParts = (await import('/render.js')).renderParts; window.wait = ms => new Promise(r => setTimeout(r, ms));
  /** instruments that play sines, a new note every 2 beats: what is heard tells the place it comes from */
  window.tones = (names, bpm = 120, length = 16) => { let p = M.emptySong({ bpm }), id, pat; const ids = {}; for (const k of names) { [p, id] = M.addTrack(p, { name: k, role: 'lead', kind: 'notes', voices: [{ len: 0.1, layers: [{ y: 'beep', m: 's', amp: 0.4, a: { attack: 0.02, sustain: 7.9, release: 0.05 } }] }], scale: { beep: ['attack', 'decay', 'sustain', 'release'] } }); [p, pat] = M.addPattern(p, id, length, 'l');
    p = { ...p, length, sections: [{ name: 'A', t: 0, len: length }], patterns: p.patterns.map(z => z.id === pat ? { ...z, notes: Array.from({ length: length / 2 }, (_, i) => ({ t: i * 2, n: 50 + (i * 5) % 17, l: 2, i })) } : z) }; p = M.addClip(p, pat, 0)[0]; p = { ...p, clips: p.clips.map(c => c.p === pat ? { ...c, len: length } : c) }; ids[k] = id; } return [p, ids]; };
  /** two tones that never meet in the same way again, swelling for the whole song: its phase and its level tell the place, however the engine rounds the beginning of notes to its blocks */
  window.swell = (each = 16) => { let [p, ids] = tones(['a']); p = { ...p, tracks: p.tracks.map(t => ({ ...t, voices: [{ len: each, layers: [{ y: 'beep', m: 's', amp: 0.35, a: { attack: each - 0.1, sustain: 0.05, release: 0.05 } }] }] })), patterns: p.patterns.map(q => ({ ...q, notes: Array.from({ length: 32 / each }, (_, i) => ({ t: Math.floor(i / 2) * each, n: i % 2 ? 63.37 : 57, l: each, i })) })) }; return [p, ids.a]; };
  /** how far x is from what the effects make of `dry`, as a part of its level. Two things are left free, a few samples each: `apart`, by which the recordings began apart, found where there is no effect (none: 0), and `late`, by which the effects come later than on paper (the engine starts things in blocks). Left out: a few ms at jumps, where the synth fades */
  window.against = (x, dry, effects, spb, rate, [from, to], early = -3000) => {
    const jumps = effects.flatMap(e => [...T.pieces(e).map(q => e.t + q.x), e.t + e.len]).sort((a, b) => a - b), per = spb * rate, pts = []; for (let b = from; b < to; b += 0.0137) pts.push(Math.round(b * per)); const near = b => jumps.some(s => b > s - 0.012 / spb && b < s + 0.008 / spb), inside = b => effects.find(o => b >= o.t && b < o.t + o.len);
    const plain = pts.filter(i => ![-early, 0].some(l => inside((i + l) / per) || near((i + l) / per))), off = (list, apart, late) => { let d = 0, n = 0, all = 0, still = true; for (const i of list) { const b = (i - late) / per, e = inside(b); if (near(b)) continue; const h = e && T.heard(e, b - e.t), k = (e ? (e.t + h.beat) * per + late : i) + apart, k0 = Math.floor(k); if (k0 < 0) continue; const y = (dry[k0] + (dry[k0 + 1] - dry[k0]) * (k - k0)) * (e ? h.level : 1); d += (x[i] - y) ** 2; n += y * y; all++; still &&= Boolean(e && !h.level); } return all > 20 && (n / all > 1e-6 || still) ? Math.sqrt(d / Math.max(n, 1e-6)) : 9; };
    const scan = (fn, a, b, step) => { let best = [9, 0]; for (let v = a; v <= b; v += step) { const d = fn(v); if (d < best[0]) best = [d, v]; } return best; }, fine = (fn, a, b) => { const [, c] = scan(fn, a, b, 2); return scan(fn, c - 2, c + 2, 0.1); }, [, apart] = plain.length > 20 ? fine(v => off(plain, v, 0), -300, 300) : [0, 0], [d, late] = plain.length === pts.length ? [off(pts, apart, 0), 0] : fine(v => off(pts, apart, v), early, 140); return { off: +d.toFixed(4), apart: +apart.toFixed(1), late: +late.toFixed(1), points: pts.length };
  };
  /** every effect by itself, as each of them begins with a block of the engine of its own: the worst */
  window.each = (x, dry, effects, spb, rate) => effects.map(e => against(x, dry, [e], spb, rate, [e.t - 1.2, e.t + e.len + (effects.some(o => Math.abs(o.t - e.t - e.len) < 0.1) ? -0.05 : 0.5)])).sort((a, b) => b.off - a.off)[0];
  /** the greatest step from sample to sample */
  window.jump = (x, a, b) => { let m = 0; for (let i = Math.round(a); i < b; i++) m = Math.max(m, Math.abs(x[i + 1] - x[i])); return m; };
  /** plays p from beat `from` for `ms`; steps [[ms, project => project]]. The left channel, sample 0 = the first beat played */
  window.live = async (p, from, ms, steps = [], loop = null) => {
    player.stop(true); model.load(p); player.load(model.project); player.setLoop(loop); await player.wake(); await rec.start(); await player.play(from); const w0 = performance.now(), t0 = player.runs[0].t0; for (const [t, fn] of steps) { await wait(t - (performance.now() - w0)); model.edit('x', fn); } await wait(ms - (performance.now() - w0));
    const parts = rec.stop(); player.stop(true); const rate = player.ctx.sampleRate, n = parts.reduce((s, q) => s + q[1].length, 0), all = new Float32Array(n); let i = 0, holes = 0, at = parts[0][0]; for (const [t, l] of parts) { if (Math.abs(t - at) > 1e-4) holes++; at = t + l.length / rate; all.set(l, i); i += l.length; } const s = Math.max(all.findIndex(v => Math.abs(v) > 3e-4), 0), out = new Float32Array(n + 2000); out.set(all.subarray(s)); return { x: out, holes, rate };
  };
};
const go = async fn => { const t = await open({ path: 'test/sound.html?w=01' }), { page } = t; page.setDefaultTimeout(60000); await page.waitForFunction(() => window.ready); await page.evaluate(lib); await page.evaluate(`window.rounds = ${rounds}`); await fn(page); if (t.errors.length) ok(false, t.errors.join(' | ')); await t.close(); };
const rendered = page => page.evaluate(async () => {
  const kinds = Object.keys(T.KINDS).filter(k => k !== 'own'), out = {}; let [p, ids] = tones(['dry', ...kinds, 'two', 'block']); const e = { two: [{ t: 4, len: 2, k: 'stop' }, { t: 6, len: 4, k: 'stutter' }], block: [{ t: 4, len: 8, k: 'back', d: 2 }] };
  for (const k of kinds) e[k] = [{ t: 4, len: 8, k }]; for (const [k, l] of Object.entries(e)) for (const x of l) p = k === 'block' ? T.putOn(p, p.clips.find(c => M.patternOf(p, c.id).track === ids[k]).id, x)[0] : T.put(p, { ...x, track: ids[k] })[0];
  const r = await renderParts(p, { from: 0, to: 16 }), dry = r.tracks[ids.dry][0], steady = jump(dry, 2000, 16 * 0.5 * r.rate);
  for (const [k, l] of Object.entries(e)) { const x = r.tracks[ids[k]][0], a = against(x, dry, l, 0.5, r.rate, [2, 13], -140); let out_ = 0; for (let i = 0; i < 3.9 * 0.5 * r.rate; i++) out_ = Math.max(out_, Math.abs(x[i] - dry[i])); for (let i = Math.round(12.1 * 0.5 * r.rate); i < 7.9 * r.rate; i++) out_ = Math.max(out_, Math.abs(x[i] - dry[i])); out[k] = { ...a, outside: out_, jump: +(jump(x, 2000, 7.9 * r.rate) / steady).toFixed(2), last: T.pieces(l[0]).length }; }
  // the whole song: the same curve on everything
  const [q, i2] = tones(['a', 'b']), h = { t: 4, len: 4, k: 'half', d: 4 }, [w, b] = [await renderParts(T.put(q, h)[0], { from: 0, to: 16 }), await renderParts(T.put(T.put(q, { ...h, track: i2.a })[0], { ...h, track: i2.b })[0], { from: 0, to: 16 })]; let most = 0, loud = 0; w.mix[0].forEach((v, i) => { most = Math.max(most, Math.abs(v - b.mix[0][i])); loud = Math.max(loud, Math.abs(v)); }); out.whole = { off: most, loud }; return out;
});
const played = (page, part) => page.evaluate(async part => {
  if (part === 2) return rounds();   const [p, id] = swell(), spb = 0.5, out = {}, put = (q, ...l) => l.reduce((s, e) => T.put(s, { ...e, track: id })[0], q), base = await live(p, 0, 7600), { x: dry, rate } = base; out.holes = base.holes;
  const E = [   // no tape stop here: what is heard live has gone through the low cut of the whole song, and that takes the last of it away
    { t: 2, len: 2, k: 'back', d: 1 }, { t: 5.5, len: 1, k: 'stutter' }, { t: 8, len: 4, k: 'turn', d: 1 }], other = q => ({ ...q, tracks: q.tracks.map(t => ({ ...t, vol: 1.0001 })) }), note = q => ({ ...q, patterns: q.patterns.map(z => ({ ...z, notes: z.notes.map(n => n) })) });
  const a = await live(put(p, ...E), 0, 7000); out.plain = each(a.x, dry, E, spb, rate); { const file = (await renderParts(put(p, ...E), { from: 0, to: 13 })).mix[0], f = file.subarray(file.findIndex(v => Math.abs(v) > 3e-4)), shift = (u, v) => against(a.x, f, [], spb, rate, [u, v]); const [n, b] = [shift(0.3, 1.7), shift(2.1, 2.8)]; out.file = { off: Math.max(n.off, b.off) }; out.beat = [(b.apart - n.apart) / 2 / rate * 1000]; }   // the file and what is heard live: the same; played backwards, a beginning that is late by x shifts the sound by 2x
  out.click = +(jump(a.x, 3000, 6.4 * rate) / jump(dry, 3000, 6.4 * rate)).toFixed(2);
  const b = await live(put(p, ...E), 0, 7000, [[1300, note], [1600, other], [4600, note]]); out.edited = each(b.x, dry, E, spb, rate);   // changes elsewhere while an effect is going on. A wider limit: a note that sounds begins anew when notes change, up to one block of the engine beside its old place; an effect that is lost or late gives about 1
  const F = { t: 6, len: 6, k: 'gate' }, c = await live(p, 0, 7000, [[1000, q => put(q, F)]]); out.added = against(c.x, dry, [F], spb, rate, [0.1, 13]); const d = await live(put(p, { t: 4, len: 8, k: 'back', d: 4 }), 0, 6500, [[2500, q => ({ ...q, times: undefined })]]); out.removed = against(d.x, dry, [{ t: 4, len: 1.3, k: 'back', d: 4 }], spb, rate, [0.1, 4.9]); out.after = against(d.x, dry, [], spb, rate, [5.6, 12]);
  return out;
}, part);
/** begun in the middle of an effect, and round and round: tones that swell anew every 4 beats */
const rounds = async () => {
  const spb = 0.5, out = {}, [p4, i4] = swell(4), four = { t: 2, len: 6, k: 'gate', d: 0.5, track: i4 }, { x: d4, rate } = await live(p4, 4, 2100), m = await live(T.put(p4, four)[0], 4, 2100); out.middle = against(m.x, d4, [{ t: 0, len: 4, k: 'gate', d: 0.5 }], spb, rate, [0.15, 3.7]);
  const l = await live(T.put(p4, { t: 6, len: 2, k: 'stutter', track: i4 })[0], 4, 5600, [], [4, 8]), again = [{ t: 2, len: 2, k: 'stutter' }]; [0, 1].forEach(k => { out[`round${k + 1}`] = against(l.x.subarray(Math.round(k * 2 * rate)), d4, again, spb, rate, [0.15, 3.7]); }); return out;
};
if (require.main !== module) module.exports = { go }; else (async () => {
  await Promise.all([go(async page => {
    const r = await rendered(page); for (const [k, v] of Object.entries(r)) { const fine = v.off < 0.03 && (!('outside' in v) || v.outside < 1e-6) && ((!/half|stop|start|back|turn|scratch|cuts/.test(k) || Math.abs(v.late) <= 132)) && v.loud !== 0; ok(fine, `rendered, ${k}: ${JSON.stringify(v)}`); if ('jump' in v) ok(v.jump < 12, `${k}: no click ${v.jump}`); }
  }), ...[1, 2].map(part => go(async page => {
    await page.click('#go'); ok(await page.evaluate(() => window.woke) === 'ok', 'engine loaded'); const { holes, click, beat, ...r } = await played(page, part);
    if (part === 1) { ok(beat.every(ms => Math.abs(ms) < 3.5), `live, effects begin where they do in the file: ${beat.map(ms => ms.toFixed(1))} ms`); ok(click < 12 && !holes, `live, no clicks: ${click}, no holes: ${holes}`); } for (const [k, v] of Object.entries(r)) ok(v.off < (k === 'edited' ? 0.2 : 0.05), `live, ${k}: ${JSON.stringify(v)}`);
  }))]);
  if (!bad) console.log('all right'); process.exit(bad ? 1 : 0);
})();
