import { seedOf } from './events.js';

// A riser and a reversed cymbal before every last hook, and a falling noise after it, were the signature of the program (drafts/fourth/OWNER.md): most songs need no noise at all, the others get one gesture of their own
const SLOW = ['none', 'hold', 'none', 'echo', 'stop', 'none', 'tape', 'none', 'hold', 'fill'], USUAL = ['none', 'fill', 'stop', 'riser', 'hold', 'none', 'echo', 'fill', 'swell', 'tape', 'stop'], CLUB = ['riser', 'fill', 'swell', 'riser', 'hold', 'stop'], LOUD = new Set(['riser', 'swell']);
/** how the song goes into its last hook */
export function gestureOf(M, form) { const l = form === 'club' || form === 'festival' ? CLUB : M.p.bpm * (M.compound ? 1.5 : 1) <= 86 ? SLOW : USUAL; return l[Math.floor(seedOf(M) / 5) % l.length]; }

export function seams(M, sections, form) {
  const i = sections.findLastIndex(s => s.kind === 'hook'), into = sections[i - 1]; if (i < 0 || form === 'clip' || form === 'guide') return sections; const club = form === 'club' || form === 'festival', seed = seedOf(M), way = gestureOf(M, form), who = part => into?.play.some(id => part.includes(M.tracks.get(id)?.part)), beat = who(['drums']), sings = who(['melody']) && who(['chords', 'pad', 'bass', 'drums']), holds = who(['chords', 'pad', 'bass']);
  const held = holds ? 'hold' : 'stop', end = () => into.breath && !holds ? ['riser'] : way === 'none' || into.breath ? [] : way === 'fill' ? [beat ? 'bigfill' : held] : way === 'echo' ? [sings ? 'echo' : held] : way === 'hold' ? [held] : [way];
  // a held breath in which nobody holds a chord would be a hole: there the noise stays
  return sections.map((s, k) => {
    if (s.same) return s; const { end: had = [], ...own } = s; if (s === into && s.kind !== 'verse') return { ...own, end: end(), ...(way === 'riser' ? { rise: [2, 4, 1, 3][seed % 4] } : {}) };
    // in a club song the build is a riser; everywhere else no noise stands before the one gesture
    const left = had.filter(e => !LOUD.has(e) || club && s.kind === 'pre'); return { ...own, end: left, ...(club && left.includes('riser') ? { rise: Math.min(s.bars, [4, 2, 8][(seed + k) % 3]) } : {}), ...(s.kind === 'hook' && (club || k === i && ['fill', 'riser', 'swell'].includes(way)) ? { crash: true } : {}), ...(club && k > 1 && sections[k - 1]?.kind === 'hook' && s.kind !== 'outro' && seed % 3 === 0 ? { fall: true } : {}) };
  });
}
