import { facts } from '../brain/facts.js';
import { addPart } from '../ghost/compose.js';
import { index, removeClips, removeTrack, round, splitClips } from '../model.js';
import { sounding } from '../score.js';
import { EVEN, agreeing, yielding } from './dress.js';

const EPS = 1e-3, BAND = new Set(['drums', 'perc', 'bass', 'chords', 'keys', 'pad', 'arp']), PARTS = ['drums', 'chords', 'bass', 'pad'], AS = { perc: 'drums', keys: 'chords', arp: 'chords' };
const bandOf = p => { const F = facts(p); return p.tracks.filter(t => t.kind !== 'audio' && BAND.has(F.tracks.find(f => f.id === t.id)?.part)).map(t => ({ id: t.id, part: F.tracks.find(f => f.id === t.id).part })); };
const plays = (p, id, a, z) => sounding(p, id, a, z).some(m => m.t >= a - EPS);
/** a verse without drums stays one: a section gets the parts it had, all of them when it hardly had a band */
function wanted(p, band, a, z) { const l = new Set(band.filter(b => plays(p, b.id, a, z)).map(b => AS[b.part] || b.part)); return l.size < 2 ? PARTS : PARTS.filter(k => l.has(k)); }
function emptied(p, ids, a, z) {
  let q = p; for (const at of [a, z]) q = splitClips(q, ids.flatMap(id => index(q).lanes.get(id).map(c => c.id)), at)[0];
  return removeClips(q, ids.flatMap(id => index(q).lanes.get(id).filter(c => c.t > a - EPS && c.t < z - EPS).map(c => c.id)));
}
export const worth = (p, i) => { const s = p.sections[i], F = s && facts(p); return Boolean(s) && [2, 3, 4].includes(p.bar) && F.tracks.some(t => t.kind === 'notes' && !['drums', 'perc', 'fx'].includes(t.part) && plays(p, t.id, s.t, s.t + s.len)); };

/** the sections `which` in another style: tune, voices and recordings stay as they are, the band around them is the other style's, on the chords that were there. `was`: the song it came from, so that a second section joins the instruments of the first */
export function restyle(p, which, look) {
  const F = facts(p), old = bandOf(p), ids = old.map(b => b.id), by = 10 ** ((EVEN[look.id] || 0) / 20), home = new Map(); let q = p;
  for (const i of which) {
    if (!worth(p, i)) continue; const s = p.sections[i], a = s.t, z = round(s.t + s.len), key = F.sections[i]?.key || p.key, has = new Set(q.tracks.map(t => t.id)), added = []; let r = { ...q, key };
    // made while the old band is still there: its chords are the ones the new band has to play
    for (const part of wanted(p, old, a, z)) { const made = addPart({ ...r, tracks: r.tracks.map(t => home.has(part) && home.get(part) === t.id ? { ...t, mute: true } : t) }, part, { from: a, to: z, look: look.id }); if (!made || has.has(made.track)) continue; r = { ...made.project, tracks: made.project.tracks.map(t => ({ ...t, mute: q.tracks.find(k => k.id === t.id)?.mute })) }; added.push([part, made.track]); has.add(made.track); }
    if (!added.length) continue; const tunes = F.tracks.filter(t => ['lead', 'vocal'].includes(t.part) && t.kind === 'notes' && !t.mute).flatMap(t => sounding(p, t.id, a, z)).map(m => ({ t: m.t, n: m.n, l: m.m.l })), band = new Set(added.filter(([part]) => part !== 'drums').map(([, id]) => id));
    r = emptied(r, ids, a, z); r = settled(r, tunes, band, a, z); r = { ...r, key: p.key, genre: q.genre, tracks: r.tracks.map(t => added.some(([, id]) => id === t.id) ? { ...t, vol: round((t.vol ?? 1) * by) } : t) };
    for (const [part, id] of added) { const to = home.get(part); if (!to) { home.set(part, id); continue; } r = { ...r, patterns: r.patterns.map(x => x.track === id ? { ...x, track: to } : x) }; r = removeTrack(r, id); } q = r;
  }
  if (q === p) return null; if (which.length === p.sections.length) { q = { ...q, genre: look.genre }; for (const id of ids) if (!index(q).lanes.get(id).length) q = removeTrack(q, id); } return { ...q, tracks: q.tracks.map(t => { const { mute, ...rest } = t; return mute ? t : rest; }) };
}
/** yielding() and agreeing() read loops that begin where the section does */
function settled(p, tune, band, a, z) {
  const inside = new Set(p.clips.filter(c => c.t > a - EPS && c.t < z - EPS).map(c => c.id)), moved = { ...p, tracks: p.tracks, clips: p.clips.filter(c => inside.has(c.id)).map(c => ({ ...c, t: round(c.t - a) })), length: round(z - a), sections: [{ name: 'Part', t: 0, len: round(z - a) }] }, under = { notes: tune.map(m => ({ ...m, t: round(m.t - a) })) }, done = agreeing(yielding(moved, under, band), under, band), now = new Map(done.patterns.map(x => [x.id, x]));
  return { ...p, patterns: p.patterns.map(x => band.has(x.track) ? now.get(x.id) || x : x) };
}
