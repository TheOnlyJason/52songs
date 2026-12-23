const LEVEL = [[2.5, 'a little'], [6, 'clearly'], [Infinity, 'a lot']], TONE = [[2.5, 'a little'], [6, 'some'], [Infinity, 'a lot']], word = (list, n) => list.find(([to]) => n <= to)[1];
/** A number of decibels says nothing to a beginner: the plain word comes first, the number goes small behind it. {text, size} */
export function spoken(title) {
  const sizes = [], take = (list, n) => { sizes.push(`${n} dB`); return word(list, parseFloat(n)); };
  const text = title.replace(/\b(up|down) ([\d.]+) dB/g, (_, way, n) => `${way} ${take(LEVEL, n)}`).replace(/: ([\d.]+) dB quieter for a moment/g, (_, n) => `: ${take(LEVEL, n)} quieter for a moment`).replace(/\b([Tt]ake) ([\d.]+) dB out of/g, (_, verb, n) => `${verb} ${take(TONE, n)} out of`).replace(/ ([\d.]+) dB more (around|below|above)/g, (_, n, where) => ` ${take(TONE, n).replace('some', 'clearly')} more ${where}`);
  return { text, size: sizes.join(', ') };
}
export const inFull = title => { const { text, size } = spoken(title); return size ? `${text} (${size})` : text; };

/** by how many dB the person has moved the level of each instrument by hand: every step that Undo knows, except those a tool proposed */
export function byHand({ past, project }) {
  const out = new Map(); past.forEach((s, i) => { if (s.take) return; const before = s.project, after = past[i + 1]?.project ?? project; if (before.tracks === after.tracks) return; const was = new Map(before.tracks.map(t => [t.id, t.vol ?? 1])); for (const t of after.tracks) { const a = was.get(t.id), b = t.vol ?? 1; if (a !== undefined && a !== b) out.set(t.id, (out.get(t.id) || 0) + 20 * Math.log10(Math.max(b, 0.001) / Math.max(a, 0.001))); } }); return out;
}
/** The instrument whose level this finding would move against the person's own hand, or null: then the finding is a question. */
export function against(x, hand) {
  if (['lost', 'masked'].includes(x.kind)) return hand.get(x.tracks[0]) <= -2 ? { id: x.tracks[0], way: 'quiet' } : null;
  const loud = ['boomy', 'mud', 'harsh', 'clash', 'rumble'].includes(x.kind) && x.tracks.find(id => hand.get(id) >= 2); return loud ? { id: loud, way: 'loud' } : null;
}
