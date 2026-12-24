const LINES = ['day light on the win-dow and I am a-wake', 'you are the rea-son that I ne-ver sleep', 'hold on to me now', 'ev-ery night I call your name'];
export function worded(T, p, words = LINES) {
  const { M } = T, F = T.facts.facts(p), t = F.tracks.find(k => ['vocal', 'lead'].includes(k.part) && !k.mute && k.kind === 'notes'); if (!t) return null; let q = p; const r = T.words.verse(M.prepare(q), t.id, [{ from: 0, to: M.lengthOf(q) }], words.join('\n').replace(/-/g, '')); return M.prepare(r.project);
}
