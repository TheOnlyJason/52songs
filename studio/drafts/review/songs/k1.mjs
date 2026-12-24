// Take Diff on built songs: every single piece of the change switched off, all of them, half of them; the result has to be a valid song, and with everything off the song from before
import { tree } from './lib.mjs'; import { heard, diff } from './c1.mjs';
for (const w of ['before', 'tree']) {
  const T = await tree(w), { M } = T, P = await import(`/tmp/claude-0/s/704629355729/scratchpad/review/${w}/studio/src/takes/pieces.js`), out = { songs: 0, pieces: 0, invalid: 0, notBack: 0, notWhole: 0, mostPieces: 0 };
  for (const s of T.styles.STYLES.filter(s => T.seeds.SEEDS[s.id])) for (const mode of ['made', 'form', 'section']) {
    const p = M.prepare(T.styles.build({ style: s.id, turn: 1, week: 'owhole001' })), b = T.cast.best(p), take = [b.from, b.to]; let A = p, B = T.whole(p); if (mode === 'form') { A = B; B = M.prepare(T.build.build(p, T.forms.plan(p, { take, form: 'ballad' }))); } if (mode === 'section') { const pl = T.forms.plan(p, { take }), i = pl.sections.findLastIndex(x => x.kind === 'hook'), v = T.three.threeTakes(p, pl, i)[0]; if (!v) continue; A = M.prepare(T.build.build(p, pl)); B = M.prepare(v.project); }
    out.songs++; const l = P.hunks(A, B), ids = l.map(h => h.id); out.pieces += l.length; out.mostPieces = Math.max(out.mostPieces, l.length); const ok = q => { try { M.checked(JSON.parse(JSON.stringify(M.pack(M.prepare(q))))); return true; } catch (e) { if (out.invalid < 3) console.log(w, s.id, mode, e.message); return false; } };
    const none = P.assembled(A, B, ids), all = P.assembled(A, B, []), same = (x, y) => { const [g, c] = diff(heard(T, M.prepare(x)), heard(T, M.prepare(y))); return g.length + c.length; }; if (!ok(none) || !ok(all)) out.invalid++; const d0 = same(A, none), d1 = same(B, all); if (d0) { out.notBack++; if (out.notBack < 4) console.log(w, s.id, mode, 'everything off is not the old song:', d0, 'notes'); } if (d1) { out.notWhole++; if (out.notWhole < 4) console.log(w, s.id, mode, 'everything on is not the new song:', d1, 'notes'); }
    for (const id of ids.slice(0, 40)) if (!ok(P.assembled(A, B, [id]))) out.invalid++; if (!ok(P.assembled(A, B, ids.filter((_, i) => i % 2)))) out.invalid++;
  }
  console.log(w, out);
}
