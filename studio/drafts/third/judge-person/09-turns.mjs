// pure: how many different beginnings are there in all, and what differs between them (drums, sounds, tempo, key)? the page's own build()
const R = '/tmp/claude-0/s/704629355729/scratchpad/online/studio/src/'; const { STYLES, build, turnsOf } = await import(R + 'rack/styles.js'), M = await import(R + 'model.js');
const rows = []; let all = 0;
for (const s of STYLES.filter(s => s.id !== 'empty')) {
  const n = turnsOf(s.id); all += n; const P = [...Array(12).keys()].map(turn => build({ style: s.id, turn })); const sig = (p, f) => { const x = M.index(p), t = p.tracks.find(f); if (!t) return ''; return x.lanes.get(t.id).map(c => x.pats.get(c.p).notes.map(o => `${o.t}:${o.n}:${o.x || 0}`).join(' ')).join('|'); };
  const u = f => new Set(P.map(f)).size; rows.push({ style: s.id, 'tunes in 12 presses': u(p => sig(p, t => /lead|vocal/.test(t.role))), drums: u(p => sig(p, t => t.role === 'drums')), kits: u(p => JSON.stringify(p.tracks.find(t => t.role === 'drums').sounds)), leads: u(p => { const t = p.tracks.find(t => /lead|vocal/.test(t.role)); return (t?.sound || '') + JSON.stringify(t?.voices?.[0]?.layers?.map(l => l.y)); }), keys: u(p => p.key), tempos: u(p => p.bpm) });
}
console.table(rows); console.log('beginnings in all', all);
