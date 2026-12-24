// an own beat of 8 bars goes round (Repeat is on); a style of "16 styles" is kept: does the repeat survive? Tunes of 8 and of 4 bars
const R = '/tmp/claude-0/s/704629355729/scratchpad/online/studio/src/'; const M = await import(R + 'model.js'), { build } = await import(R + 'rack/styles.js'), D = await import(R + 'feed/dress.js');
for (const style of ['pop', 'trap', 'lofi', 'house', 'rnb']) {
  const p = M.prepare(build({ style, week: 'oabc1234' })); let q = p; const t0 = D.tuneOf(p); if (!t0) { console.log(style, 'no tune'); continue; }
  for (const short of [false, true]) { if (short) { q = { ...p, patterns: p.patterns.map(x => x.track === t0.track ? { ...x, notes: x.notes.filter(n => n.t < 15) } : x) }; } const t = D.tuneOf(q); if (!t) continue; const v = D.keptIn(q, D.dress(D.bare(q, t), D.LOOKS[3], 0, t)), r = M.follow(q, v, [0, M.lengthOf(q)]); console.log(`${style}${short ? ', only 4 bars of tune' : ''}: loop of its own ${D.isLoop(q, t)}, tune ${t.len} beats, song ${M.lengthOf(q)} -> ${M.lengthOf(v)}, repeat [0,${M.lengthOf(q)}] ->`, JSON.stringify(r)); }
}
