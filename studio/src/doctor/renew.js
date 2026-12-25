import { facts } from '../brain/facts.js';
import { loudOnPhone, roomed, seat, spotOf } from '../mixer/places.js';
import { ROOM, setRoom } from '../mixer/effects.js';
import { setFeel } from '../players/feel.js';
import { STYLES as BANDS } from '../players/drummers.js';
import { spread } from '../rack/desk.js';
import { STYLES } from '../rack/styles.js';

const QUIETER = [[0.5, 0.8], [0, 0.92]], r2 = x => Math.round(x * 100) / 100;
const styleOf = p => STYLES.find(s => s.genre && s.genre.toLowerCase() === (p.genre || '').toLowerCase())?.id;
// new songs have it since then; the address of a song of one's own begins with the time it was made (newId in rack/songs.js)
const SINCE = Date.UTC(2026, 11, 24, 19, 55), born = week => /^o[a-z0-9]{9,}$/.test(week) ? parseInt(week.slice(1, 9), 36) : NaN;
/** made here, in one of the styles, before new songs got the new sound: what was brought in from elsewhere never had an old one */
export const dated = p => !renewed(p) && p.tracks.length > 0 && (/^\d\d$/.test(p.week || '') || Boolean(styleOf(p)) && born(p.week || '') < SINCE);
/** every song that begins with the desk has the shared room of its style */
export const renewed = p => Boolean(p.mix?.room);
/**
 * A song from before the desk with the places, the shared room, the overtones and the feel that new songs begin with; null when it has them. Notes, sounds and whatever the person has set on a channel stay.
 * Width and room make a part up to 2 dB louder, and its level was set without them: that is taken off again.
 */
export function newSound(p) {
  if (renewed(p) || !p.tracks.length) return null; const style = styleOf(p), parts = new Map(facts(p).tracks.map(t => [t.id, t.part])), taken = p.tracks.map(t => t.pan || 0).filter(Boolean); let q = { ...p, tracks: p.tracks.map(t => t.kind === 'drums' ? spread(t) : t) };
  for (const t of p.tracks) {
    if (t.kind === 'audio' && !['lead', 'vocal', 'backing'].includes(parts.get(t.id))) continue; const place = spotOf(t.kind === 'drums' ? 'drums' : parts.get(t.id), { style, taken }), own = t.voices.flatMap(v => v.layers.map(la => la.a.pan || 0)); if (own.length && Math.max(...own) - Math.min(...own) >= 0.5) place.width = r2(place.width * 0.4);
    q = seat(q, t.id, place); if (!t.pan && q.tracks.find(k => k.id === t.id).pan) taken.push(place.pan); const g = place.width || place.send ? QUIETER.find(([w]) => place.width >= w)[1] : 1; if (g < 1) q = { ...q, tracks: q.tracks.map(k => k.id === t.id ? { ...k, vol: r2((k.vol ?? 1) * g) } : k) };
  }
  // whoever sends into the room already has chosen their amounts in the usual one
  q = loudOnPhone(q, 0.35) || q; q = p.tracks.some(t => t.send || t.lines?.send?.length || t.moves?.send) ? setRoom(q, { ...ROOM }) : roomed(q, style); return q.feel || !style ? q : setFeel({ ...q, feel: { by: BANDS[style]?.[1] ?? 2, style } }, BANDS[style]?.[1] ?? 2);
}
