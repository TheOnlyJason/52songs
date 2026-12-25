const EPS = 0.06;

/** the notes at the end of the hook that already belong to its first beat: how the tune runs up to its own beginning. {notes at negative times, len} or null */
export function runUp(M) {
  const T = M.of('melody')[0], end = M.bars * M.bar; if (!T || T.track.kind !== 'notes') return null; const l = [...T.notes].filter(m => m.t < end - EPS).sort((a, b) => a.t - b.t), last = l.at(-1);
  // a long last note is the end of a line and no run-up
  if (!last || last.t < end - 1 - EPS || last.t + last.l < end - 0.3) return null; let i = l.length - 1; while (i && l[i].t - (l[i - 1].t + l[i - 1].l) < 0.2) i--;
  const from = l[i].t, len = end - from; return i && len <= 2 + EPS ? { len, notes: l.slice(i).map(m => ({ ...m, t: Math.round((m.t - end) * 1000) / 1000 })) } : null;
}

/** A hook that runs up to its first beat has no room for that at the very beginning of a song: its own last bar comes before it, without the tune */
export function countIn(M, sections) {
  const s = sections[0], up = runUp(M); if (!up || s?.kind !== 'hook' || s.same || !s.play.includes(M.of('melody')[0].id)) return sections; const play = M.own.filter(T => ['drums', 'chords'].includes(T.part) && T.track.kind === 'notes' || T.part === 'drums').filter(T => T.notes.length && s.play.includes(T.id)).map(T => T.id);
  return play.length ? [{ name: 'Count-in', kind: 'intro', bars: 1, take: s.take, play, at: M.bars - 1, end: [] }, ...sections] : sections;
}

/** where the tune is silent before a hook, its run-up is put in; what somebody sings there stays */
export function runUps(secs, parts) {
  // the written last version closes for good; it begins as the others do, so theirs leads into it, too
  const starts = M => { const m = M.of('melody')[0]?.notes.filter(k => k.t >= -EPS).sort((a, b) => a.t - b.t)[0]; return m && `${Math.round(m.t * 8)} ${m.n}`; }, hooks = secs.filter(({ S }) => S.kind === 'hook' && !S.same).map(({ M }) => ({ up: runUp(M), at: starts(M) })).filter(h => h.up);
  secs.forEach(({ S, M, t }, k) => {
    if (S.kind !== 'hook' || S.same || !k || secs[k - 1].S.same) return; const T = M.of('melody')[0], up = runUp(M) || hooks.find(h => h.at === starts(M))?.up, row = T && parts.get(T.id), l = row?.[k]; if (!up || !l?.length || !l.some(m => m.t >= -EPS && m.t < M.bar) || l.some(m => m.t < -EPS)) return;
    const before = secs[k - 1], silent = [...parts].every(([id, r]) => M.tracks.get(id)?.part !== 'melody' || !(r[k - 1] || []).some(m => m.t + m.l > before.len - up.len + EPS)); if (silent) row[k] = [...up.notes.map(m => ({ ...m })), ...l];
  });
}
