import { facts } from '../brain/facts.js';
import { addPart, lay, stylesFor } from '../ghost/compose.js';
import { index, lengthOf, removeClips, removeTrack, round } from '../model.js';
import { STYLES } from '../rack/styles.js';
import { sounding } from '../score.js';

const EPS = 1e-3, TUNE = ['vocal', 'lead'], PARTS = ['drums', 'chords', 'bass', 'pad'];
export const LOOKS = STYLES.filter(s => s.id !== 'empty');

function places(p) {
  if (p.sections.length < 2) return [[0, lengthOf(p)]]; const F = facts(p), order = s => s.kind === 'chorus' || s.kind === 'hook' ? 0 : s.kind === 'verse' ? 1 : 2;
  return [...F.sections].sort((a, b) => order(a) - order(b) || a.from - b.from).map(s => [s.from, s.to]);
}
/** the tune the feed is about, at most eight bars of it, or null */
export function tuneOf(p) {
  if (p.bar !== 4 && p.bar !== 3 && p.bar !== 2) return null; const F = facts(p), l = F.tracks.filter(t => TUNE.includes(t.part) && t.kind === 'notes' && !t.mute).sort((a, b) => TUNE.indexOf(a.part) - TUNE.indexOf(b.part));
  for (const [from, to] of places(p)) for (const t of l) {
    const bars = Math.min(Math.round((to - from) / p.bar), 8), notes = sounding(p, t.id, from, from + bars * p.bar).filter(m => m.t >= from - EPS); if (notes.length < 4) continue;
    const used = Math.ceil((notes.at(-1).t - from + 0.05) / p.bar), len = (used <= 2 ? 2 : used <= 4 ? 4 : 8) * p.bar; return { track: t.id, from, len, notes: notes.map(m => ({ t: round(m.t - from), n: m.n, l: round(Math.min(m.m.l, from + len - m.t)), v: m.m.v ?? 1, ...(m.m.x ? { x: m.m.x } : {}) })) };
  }
  return null;
}
export function bare(p, tune) {
  let q = p; for (const t of p.tracks) if (t.id !== tune.track) q = removeTrack(q, t.id); q = removeClips(q, q.clips.map(c => c.id)); const tr = index(q).tracks.get(tune.track).tr || 0;
  q = { ...q, patterns: [], length: tune.len, sections: [{ name: 'My tune', t: 0, len: tune.len }], genre: '' }; delete q.mix; delete q.brain; return lay(q, tune.track, tune.notes.map(m => ({ ...m, n: m.n - tr })), 0, tune.len, 'My tune')[0];
}
// measured, two tunes in every style: without it a swipe could jump by 3.7 dB
const EVEN = { trap: 0.35, lofi: -0.2, rnb: 0.05, drill: -0.3, reggaeton: -2.25, ballad: -0.45, dnb: 1.1, amapiano: 0.75, pop: -0.9, house: 1.2, boombap: -0.1, afro: 0.8, poppunk: -0.6, synthwave: 0.3, disco: -1, folk: 0.35 };
export function dress(base, look, way = 0) {
  let p = { ...base, genre: look.genre }; for (const part of PARTS) { const r = addPart(p, part, { from: 0, to: base.length, way, look: look.id }); if (r) p = r.project; }
  const by = 10 ** ((EVEN[look.id] || 0) / 20); return { ...p, genre: look.genre, tracks: p.tracks.map(t => ({ ...t, vol: round((t.vol ?? 1) * by) })) };
}
/** the styles in the order of the feed: near the tempo and the mood of the tune first, those that were kept before come sooner */
export function orderFor(base, kept = {}) { const cost = new Map(stylesFor(base, 'drums').map(s => [s.id, s.cost - 0.12 * Math.min(kept[s.id] || 0, 4)])); return [...LOOKS].sort((a, b) => cost.get(a.id) - cost.get(b.id)); }
/** a loop of one's own becomes the version that was kept; a whole song is not replaced by eight bars of it */
export const isLoop = p => /^o/.test(p.week) && p.sections.length < 2;
export function keptIn(p, version) { const { chords, ...brain } = p.brain || {}; return { ...version, title: p.title, week: p.week, ...(p.src ? { src: p.src } : {}), ...(Object.keys(brain).length ? { brain } : {}) }; }
