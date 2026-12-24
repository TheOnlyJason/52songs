// how loud an instrument is that Claude adds: the hook melody of the own song doubled by ten sounds, one after the other, bars 33-40
const { own } = require('./own.cjs');
(async () => {
  const l = await own(), { page } = l;
  const r = await page.evaluate(async () => {
    const { renderParts } = await import('/render.js'), { apply } = await import('/ops.js'), S = await import('/score.js'), { measure } = await import('/chat/listen.js'), p = studio.project, id = n => p.tracks.find(t => t.name === n).id, from = 32 * 4, to = 40 * 4, notes = S.toText(p, id('Melody'), [[from, to]]).join('\n').replace(/ \d+%/g, ''), out = [];
    const lib = studio.sounds.library(), pick = ['lead-super', 'lead-saw', 'lead-voice', 'lead-whistle', 'real-strings-fast', 'real-violin', 'brass-stab', 'real-flute', 'pluck-soft', 'bell-glass', 'pad-warm', 'real-choir'].map(i => lib.find(s => s.id === i) || null).filter(Boolean); for (const k of ['pluck', 'bell', 'pad', 'choir', 'guitar', 'piano', 'wind']) { const s = lib.find(s => s.kind === k && !pick.includes(s)); if (s) pick.push(s); }
    for (const s of pick) { const q = apply(p, [{ op: 'add_track', name: 'New one', sound: s.id }, { op: 'write', track: 'New one', notes }]); if (q.failed.length) { out.push([s.id, q.failed.map(f => f.why).join()]); continue; } const h = await renderParts(q.project, { from, to }), nid = q.project.tracks.at(-1).id, rms = ch => { let a = 0, n = 0; for (const c of ch) { for (const x of c) a += x * x; n += c.length; } return 10 * Math.log10(a / n); }; const mel = rms(h.tracks[id('Melody')]), nw = rms(h.tracks[nid]), rest = Object.entries(h.tracks).filter(([k]) => k !== nid).map(e => e[1]), sum = [0, 1].map(c => { const a = new Float32Array(rest[0][c].length); for (const t of rest) for (let i = 0; i < a.length; i++) a[i] += t[c][i]; return a; }); out.push([s.id, s.kind, +(nw - mel).toFixed(1), +(nw - rms(sum)).toFixed(1)]); }
    return out;
  });
  console.log('sound, kind, dB against the melody it doubles, dB against all others together'); for (const x of r) console.log(x.join('  ')); const v = r.filter(x => typeof x[2] === 'number').map(x => x[2]); console.log('spread', Math.min(...v), 'to', Math.max(...v)); console.log('errors', l.errors); await l.close();
})().catch(e => { console.error(e); process.exit(1); });
