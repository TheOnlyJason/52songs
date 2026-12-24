// Loops with instruments muted or removed, other tempos, other forms: does a valid song come out, and is any bar of it silent?
import { tree, secs } from './lib.mjs';
const T2 = {}; for (const w of ['before', 'tree']) T2[w] = await tree(w);
const res = {}; for (const w of ['before', 'tree']) {
  const T = T2[w], { M } = T; let r = 77; const roll = n => { r = (r + 0x6D2B79F5) | 0; let t = Math.imul(r ^ (r >>> 15), 1 | r); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) % n; }, out = { songs: 0, errors: 0, silent: 0, sections: 0 }, l = []; const styles = T.styles.STYLES.filter(s => T.seeds.SEEDS[s.id]);
  for (let go = 0; go < 400; go++) {
    const s = styles[roll(styles.length)]; let p = M.prepare(T.styles.build({ style: s.id, turn: roll(3), week: 'owhole001' })), did = [s.id]; const cut = roll(5); for (let k = 0; k < cut && p.tracks.length > 1; k++) { const t = p.tracks[roll(p.tracks.length)]; if (roll(2)) { p = M.removeTrack(p, t.id); did.push(`-${t.name}`); } else { p = M.setTrack(p, t.id, { mute: true }); did.push(`mute ${t.name}`); } }
    if (roll(3) === 0) { const bpm = 60 + roll(110); p = M.setSong(p, { bpm }); did.push(`${bpm} BPM`); } const form = [undefined, undefined, 'pop', 'hiphop', 'club', 'festival', 'ballad', 'loop', 'clip'][roll(9)], seconds = [undefined, undefined, 60, 120, 200][roll(5)]; did.push(`${form || 'suits'} ${seconds || ''}`); p = M.prepare(p);
    out.songs++; try {
      const b = T.cast.best(p), pl = T.forms.plan(p, { take: [b.from, b.to], ...(form ? { form } : {}), ...(seconds ? { seconds } : {}) }), q = M.checked(JSON.parse(JSON.stringify(M.pack(T.build.build(p, pl))))), n = Math.round(q.length / q.bar), on = Array(n).fill(0); for (const e of T.compile.compile(q).notes) { const t = q.tracks.find(k => k.id === e.track); if (t.mute || t.id === 'transitions') continue; for (let b = Math.floor(e.t / q.bar + 0.004); b < n && b * q.bar < Math.min(e.t + Math.max(e.note.l, 0.1), e.end) - 0.01; b++) on[b] = 1; if (![e.t, e.end, e.n].every(Number.isFinite)) throw new Error('NaN'); }
      const quiet = on.flatMap((v, i) => v ? [] : [i + 1]); if (quiet.length) { out.silent += quiet.length; out.sections++; l.push([did.join(', '), quiet.map(b => `${b} (${q.sections.findLast(s => s.t <= (b - 1) * q.bar + 0.01).name})`).join(', '), secs(q)]); }
    } catch (e) { out.errors++; l.push([did.join(', '), `ERROR ${e.message}`, '']); if (out.errors < 4) console.log(w, did.join(), e.stack.slice(0, 500)); }
  }
  console.log(w, out); res[w] = l;
}
const was = new Map(res.before.map(x => [x[0], x[1]])); let shown = 0; for (const [d, q, s] of res.tree) if (was.get(d) !== q && shown++ < 25) console.log(`${d}\n   silent now: ${q}\n   before: ${was.get(d) || 'none'}\n   ${s}`);
