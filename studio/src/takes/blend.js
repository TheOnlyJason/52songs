import * as M from '../model.js';
import { hunks, mingled } from './pieces.js';

const PLAYED = /^(notes|track|times|sound|fx|tr)$/, tracksOf = h => h.tracks || (h.track ? [h.track] : []);
const kinds = new WeakMap();
/** what a tool made different between its versions: {tracks, settings: the ids of what is no note and no sound} */
export function made(songs) {
  if (kinds.has(songs)) return kinds.get(songs); const tracks = new Set(), settings = new Set(), wide = new Set(); for (const s of songs.slice(1)) for (const h of hunks(songs[0], s)) { for (const t of tracksOf(h)) tracks.add(t); if (!tracksOf(h).length) wide.add(h.id); else if (!PLAYED.test(h.kind)) settings.add(h.id); }
  const out = { tracks, settings, wide }; kinds.set(songs, out); return out;
}
/**
 * `now` with what `to` plays. songs: the versions of the change that `to` is one of; levels and the like come along only where those differ, so that a fader moved by the person stays.
 * only: these instruments (`id`, or `id#row` for one drum), exactly as they are there; without it all that the change touched. but: not these. span: only between these beats.
 * null when it cannot be done
 */
export function blend(now, to, songs, { only = null, but = [], span = null } = {}) {
  const { tracks, settings, wide } = made(songs), rows = [...(only || []), ...but].some(x => x.includes('#')), split = x => { const [id, row] = x.split('#'); return { id, row: row === undefined ? undefined : +row }; }, want = only?.map(split), not = but.map(split); let unclear = false;
  const among = (l, h) => l.some(w => { if (!tracksOf(h).includes(w.id)) return false; if (w.row === undefined) return true; if (h.kind !== 'notes') return false; if (h.row === undefined) unclear = true; return h.row === w.row; });
  const takes = h => {
    const own = tracksOf(h); if (span && (h.kind === 'notes' ? !h.places.every(([a, b]) => a > span[0] - 0.2 && b < span[1] + 0.2) : h.kind !== 'times' || h.from < span[0] - 0.1 || h.to > span[1] + 0.1)) return false;
    if (!own.length) return !want && wide.has(h.id); if (!PLAYED.test(h.kind) && !settings.has(h.id)) return false; return (want ? among(want, h) : own.some(t => tracks.has(t))) && !among(not, h);
  };
  const p = mingled(now, to, takes, span || (rows ? [0] : [])); return unclear ? null : p;
}
/** which of the versions an instrument is in at the moment: their numbers. None: the person has made it another one */
export function playing(now, songs, id) { const { settings } = made(songs); return songs.flatMap((s, k) => hunks(now, s).some(h => h.kind === 'all' || (tracksOf(h).includes(id) && (PLAYED.test(h.kind) || settings.has(h.id)))) ? [] : [k]); }
/** the part of the song in which the versions differ: [from, to] in beats */
export function stretch(songs) { const l = songs.slice(1).flatMap(s => hunks(songs[0], s)).flatMap(h => h.places || (h.from === undefined ? [] : [[h.from, h.to]])); return l.length ? [Math.min(...l.map(x => x[0])), Math.max(...l.map(x => x[1]))] : [0, songs[0].length]; }
