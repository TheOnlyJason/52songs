import { songs, mod } from './lib.mjs';
const res = {}; for (const which of ['was', 'now']) {
  const l = await songs('now'), O = await mod(which, 'src/ops.js'), C = await mod(which, 'src/chat/check.js'), M = await mod(which, 'src/model.js'), R = await mod(which, 'src/score.js'); const out = new Map();
  for (const [n, p0] of l) { const p = M.prepare(p0); for (const t of p.tracks.filter(t => t.kind === 'notes' && t.role !== 'fx')) for (const s of p.sections) { if (s.len < 4 * p.bar || R.sounding(p, t.id, s.t, s.t + s.len).length < 6 || p.sections.filter(x => x.name === s.name).length > 1) continue; for (const by of [1, -1]) { const r = O.apply(p, [{ op: 'transpose', tracks: `#${t.id}`, bars: s.name, by }]); if (r.failed.length) continue; const w = C.worries(p, r.project, { moved: r.moved }), h = w.heavy || w; out.set(`${n} | ${t.name} (${t.role}) | ${s.name} | ${by}`, [w.length, h.length, t.role]); } } }
  res[which] = out;
}
const roles = {}; let newly = []; for (const [k, a] of res.was) { const b = res.now.get(k); if (!b) continue; const r = roles[a[2]] ||= { n: 0, wasAny: 0, nowAny: 0, nowHeavy: 0 }; r.n++; if (a[0]) r.wasAny++; if (b[0]) r.nowAny++; if (b[1]) r.nowHeavy++; if (a[0] && !b[0]) newly.push(k); }
console.log('an instrument a semitone off in one section: noticed before (any), now (any), now (heavy: holds the answer back)'); console.table(roles); console.log('noticed before, not at all now:', newly.length); for (const k of newly.slice(0, 25)) console.log('  ', k);
