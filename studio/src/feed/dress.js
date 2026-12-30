import { inOrder } from '../order.js';
import { painted } from '../palette.js';
import { checks } from '../brain/checks.js';
import { setKey } from '../brain/corrections.js';
import { facts } from '../brain/facts.js';
import { addPart, keyFor, stylesFor } from '../ghost/compose.js';
import { chordsOf } from '../brain/harmony.js';
import { besideVoice, silent } from '../ghost/next.js';
import { ownRoom, roomed } from '../mixer/places.js';
import { COLORS, addClip, addPattern, index, lengthOf, prepare, removeClips, removeTrack, round, setNotes } from '../model.js';
import { STYLES as BANDS } from '../players/drummers.js';
import { STYLES } from '../rack/styles.js';
import { sounding } from '../score.js';

const EPS = 1e-3, TUNE = ['vocal', 'lead'], PARTS = ['drums', 'chords', 'bass', 'pad'];
export const LOOKS = STYLES.filter(s => s.id !== 'empty');

function places(p) {
  if (p.sections.length < 2) return [[0, lengthOf(p)]]; const F = facts(p), order = s => s.kind === 'chorus' || s.kind === 'hook' ? 0 : s.kind === 'verse' ? 1 : 2;
  return [...F.sections].sort((a, b) => order(a) - order(b) || a.from - b.from).map(s => [s.from, s.to]);
}
/** the note with all it has: syllable, line, slide, side, and whatever a note will learn later */
const whole = (m, from, len) => { const { i, v: own, ...note } = m.m, v = (own ?? 1) * (m.c.g ?? 1); return { ...note, t: round(m.t - from), n: m.n, l: round(Math.min(note.l, from + len - m.t)), ...(Math.abs(v - 1) > 1e-3 ? { v: round(v) } : {}) }; };
const grown = (used, most) => used <= 2 ? 2 : used <= 4 ? 4 : used <= 8 ? 8 : most;
/** the recording itself goes on singing; the notes that were found in it are only for the chords. l: those notes, by the beats of the song */
function voiceOf(p, l) {
  const { tracks, pats } = index(p), c = p.clips.find(k => !k.mute && (t => t?.kind === 'audio' && !t.mute && !['drums', 'perc', 'fx'].includes(t.role))(tracks.get(pats.get(k.p).track))); if (!c) return null;
  const from = Math.floor(c.t / p.bar + EPS) * p.bar, inside = l.filter(m => m.t >= from - EPS), used = Math.ceil((Math.max(...inside.map(m => m.t)) - from + 0.05) / p.bar), len = grown(used, 16) * p.bar; if (inside.length < 4) return null;
  return { voice: true, track: pats.get(c.p).track, clip: c, from, len, cut: used > 16 || p.clips.some(k => k !== c && pats.get(k.p).track === pats.get(c.p).track), notes: inside.filter(m => m.t < from + len - EPS).map(m => ({ t: round(m.t - from), n: m.n, l: round(Math.min(m.l, from + len - m.t)), v: 1 })) };
}
export function tuneOf(p, sung = null) {
  if (p.bar !== 4 && p.bar !== 3 && p.bar !== 2) return null; const voice = sung?.length > 3 && voiceOf(p, sung); if (voice) return voice; const F = facts(p), l = F.tracks.filter(t => TUNE.includes(t.part) && t.kind === 'notes' && !t.mute).sort((a, b) => TUNE.indexOf(a.part) - TUNE.indexOf(b.part));
  for (const [from, to] of places(p)) for (const t of l) {
    const bars = Math.min(Math.round((to - from) / p.bar), 8), notes = sounding(p, t.id, from, from + bars * p.bar).filter(m => m.t >= from - EPS); if (notes.length < 4) continue;
    const used = Math.ceil((notes.at(-1).t - from + 0.05) / p.bar), len = grown(used, 8) * p.bar; return { track: t.id, from, len, cut: sounding(p, t.id).some(m => m.t < from - EPS || m.t >= from + len - EPS) || l.length > 1, notes: notes.map(m => whole(m, from, len)) };
  }
  return null;
}
export function bare(p, tune) {
  // curves over the song stand at the beats of the song; here the tune begins at beat 0
  let q = { ...p, tracks: p.tracks.map(({ lines, moves, ...t }) => t) }; for (const t of p.tracks) if (t.id !== tune.track) q = removeTrack(q, t.id); q = removeClips(q, q.clips.map(c => c.id)); q = { ...q, length: tune.len, sections: [{ name: 'My tune', t: 0, len: tune.len }], genre: '' }; delete q.mix; delete q.brain;
  if (tune.voice) { const t = tune.clip.t - tune.from; q = { ...q, patterns: q.patterns.filter(x => x.id === tune.clip.p), clips: [{ ...tune.clip, t: round(t), len: round(Math.min(tune.clip.len, tune.len - t)) }] }; }
  else { const tr = index(q).tracks.get(tune.track).tr || 0; let id; [q, id] = addPattern({ ...q, patterns: [] }, tune.track, tune.len, 'My tune'); q = setNotes(q, id, tune.notes.map((m, i) => ({ ...m, n: m.n - tr, i }))); [q] = addClip(q, id, 0); }
  q = prepare(q); const key = keyFor(tune.voice ? besideVoice(q, tune.notes) : q); return key ? prepare(setKey(q, key)) : q;
}
const mod = (a, n) => ((a % n) + n) % n, beside = (a, b) => Math.abs(mod(a - b + 6, 12) - 6) === 1;
/** The tune cannot give way, so what is played under it does: a chord note that holds a semitone against it ends before it or is left out, a bass goes to another note of its chord, never a semitone away: that would rub against the chord instead */
export function yielding(p, tune, ids) {
  const long = tune.notes.filter(m => m.l > 0.3), F = facts(p), chords = chordsOf(p), against = (n, t, z) => long.find(m => beside(m.n, n) && Math.min(m.t + m.l, z) - Math.max(m.t, t) > 0.05); return { ...p, patterns: p.patterns.map(q => {
    if (!ids.has(q.track)) return q; const bass = F.tracks.find(t => t.id === q.track)?.part === 'bass'; let hit = false; const notes = q.notes.flatMap(m => {
      const n = m.n + (index(p).tracks.get(q.track).tr || 0), it = against(n, m.t, m.t + m.l); if (!it) return [m]; hit = true; if (it.t - m.t > 0.2) return [{ ...m, l: round(it.t - m.t) }]; if (!bass) return [];
      const c = chords.findLast(c => c.at <= m.t + 0.02), to = c?.pcs && [...c.pcs].flatMap(k => [mod(k - n, 12), mod(k - n, 12) - 12]).filter(d => Math.abs(d) > 1 && Math.abs(d) < 8 && !against(n + d, m.t, m.t + m.l)).sort((x, y) => Math.abs(x) - Math.abs(y))[0]; return to ? [{ ...m, n: m.n + to }] : [];
    }); return hit ? { ...q, notes } : q; }) };
}
/** two parts of the band can still disagree about a chord (six-eight changes it within a bar): the pad leaves the note out, the bass goes to one that fits. base: the beat of the song where a loop begins */
export function agreeing(p, tune, ids, base = () => 0) {
  const F = facts(p), part = id => F.tracks.find(t => t.id === id)?.part, first = ['bass', 'pad']; for (const g of checks(p)) {
    if (g.kind !== 'rub' && g.kind !== 'layers') continue; const l = [...ids].filter(id => (g.tracks || []).includes(id)), who = first.map(k => l.find(id => part(id) === k)).find(Boolean) || l.at(-1); if (!who) continue; const others = [...ids].filter(id => id !== who).flatMap(id => sounding(p, id).map(m => ({ t: m.t, l: m.m.l, n: m.n }))).concat(tune.notes), tr = index(p).tracks.get(who).tr || 0;
    const clash = (n, m) => others.some(o => beside(o.n, n) && Math.min(o.t + o.l, m.t + m.l) - Math.max(o.t, m.t) > 0.05); p = { ...p, patterns: p.patterns.map(q => q.track !== who ? q : { ...q, notes: q.notes.flatMap(own => { const m = { ...own, t: own.t + base(q.id) }; if (!g.bars.some(b => m.t < b * p.bar && m.t + m.l > (b - 1) * p.bar) || !clash(m.n + tr, m)) return [own]; if (part(who) !== 'bass') return []; const near = others.filter(o => Math.min(o.t + o.l, m.t + m.l) - Math.max(o.t, m.t) > 0.05).flatMap(o => [mod(o.n - m.n - tr, 12), mod(o.n - m.n - tr, 12) - 12]).filter(d => Math.abs(d) < 8 && !clash(m.n + tr + d, m)).sort((x, y) => Math.abs(x) - Math.abs(y))[0]; return near === undefined ? [] : [{ ...own, n: own.n + near }]; }) }) };
  } return p;
}
// dB, measured with two tunes on two instruments in every style: a tune in a style is as loud as the beats of that style (mean of three)
export const EVEN = { trap: 0.55, lofi: 0.95, rnb: 1.9, drill: 1.05, reggaeton: 1.3, ballad: 1.35, dnb: 0.55, amapiano: 2.4, pop: 1.2, house: 1.9, boombap: 1.6, afro: 2.5, poppunk: 1.6, synthwave: 1.25, disco: 1.7, folk: 1.75 };
/** A style is also how its band plays and the room it plays in. A room and a dial that the person has set, and what they tapped as their own feel, stay */
export function played(p, look) {
  const f = p.feel, own = f?.own, usual = id => BANDS[id]?.[1] ?? 2, by = f && f.by !== usual(f.style) ? f.by : usual(look.id), { mix, ...rest } = p, { room, ...others } = mix || {}, desk = ownRoom(p) ? mix : others; return roomed({ ...rest, ...(Object.keys(desk).length ? { mix: desk } : {}), feel: { by, style: look.id, ...(own ? { own } : {}) } }, look.id);
}
export function dress(base, look, way = 0, tune = null) {
  let p = { ...tune?.voice ? besideVoice(base, tune.notes) : base, genre: look.genre }; for (const part of PARTS) { const r = addPart(p, part, { from: 0, to: base.length, way, look: look.id }); if (r) p = r.project; }
  const under = tune || { notes: tuneOf(base).notes }, band = new Set(p.tracks.filter(t => t.kind === 'notes' && !base.tracks.some(b => b.id === t.id) && !t.voices.every(v => !v.layers.length)).map(t => t.id)); p = agreeing(yielding(p, under, band), under, band);
  const by = 10 ** ((EVEN[look.id] || 0) / 20); p = played(silent(p), look); return { ...p, genre: look.genre, tracks: p.tracks.map(t => ({ ...t, vol: round((t.vol ?? 1) * by) })) };
}
/** the styles in the order of the feed: near the tempo and the mood of the tune first, those that were kept before come sooner */
export function orderFor(base, kept = {}) { const cost = new Map(stylesFor(base, 'drums').map(s => [s.id, s.cost - 0.12 * Math.min(kept[s.id] || 0, 4)])); return [...LOOKS].sort((a, b) => cost.get(a.id) - cost.get(b.id)); }
/** a loop of one's own becomes the version that was kept; a song that has more in it than this tune is not replaced by eight bars of it */
export const isLoop = (p, tune) => /^o/.test(p.week) && p.sections.length < 2 && !tune.cut;
export function keptIn(p, version) {
  const { chords, ...brain } = p.brain || {}, { sketch, ...own } = version, put = p.tracks.filter(t => t.aside && !version.tracks.some(k => k.id === t.id)), ids = new Set(put.map(t => t.id)), loops = p.patterns.filter(q => ids.has(q.track)), has = new Set(loops.map(q => q.id));   // the sound of what was hummed lies beside the tune, muted: it is the person's, and stays
  const made = { ...own, title: p.title, week: p.week, tracks: [...version.tracks, ...put], patterns: [...version.patterns, ...loops], clips: [...version.clips, ...p.clips.filter(c => has.has(c.p))], samples: { ...p.samples, ...version.samples }, ...(p.src ? { src: p.src } : {}), ...(Object.keys(brain).length ? { brain } : {}), ...(p.tint === undefined ? {} : { tint: p.tint }) }; return p.tint === undefined ? inOrder(made) : painted(inOrder(made), COLORS);
}
