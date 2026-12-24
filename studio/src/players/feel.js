// The feel of a band, added when a song is played or exported and never written into its notes: src/players/README.md.
import { isCompound } from '../theory.js';
import { kindOf, straight } from '../rack/swing.js';
import { DRUMMERS, HANDS, STOPS, STYLES } from './drummers.js';

const GRID = 24, GROUP = 45, OFF_LINE = 2, clamp = (x, a, b) => Math.min(Math.max(x, a), b), mod = (a, n) => ((a % n) + n) % n;
export const hash = (a, b, c) => { let x = Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(c, 1274126177) | 0; x = Math.imul(x ^ (x >>> 15), 2246822519); x = Math.imul(x ^ (x >>> 13), 3266489917); return (x ^ (x >>> 16)) >>> 0; };
/** four bytes added up: close to a bell curve, spread 1, never beyond 3.5 */
export const bell = (a, b, c) => { const x = hash(a, b, c); return ((x & 255) + (x >>> 8 & 255) + (x >>> 16 & 255) + (x >>> 24)) / 147.8 - 3.45; };
export const seat = text => { let x = 7; for (const c of text) x = (Math.imul(x, 31) + c.charCodeAt(0)) | 0; return (x >>> 0) % 9973 + 10; };

const TIME = 1, PHRASE = 2, FORCE = 3, TUNE = 4, FINGER = 5, LOW = 1, ROOM = 2;   // LOW: kick, crash and bass hit together; ROOM: what everybody shares
/** a line that wanders: a new aim every `every` beats */
const wander = (beat, every, who, what) => { const x = beat / every, k = Math.floor(x + 1e-6), f = Math.max(x - k, 0), s = f * f * (3 - 2 * f); return bell(who, k, what) * (1 - s) + bell(who, k + 1, what) * s; };
/** real drummers: 0.7 of what puts one hit beside its place is shared by all that sounds then, and hangs over into the next beat */
const together = beat => 0.62 * wander(beat, 1, ROOM, TIME) + 0.5 * wander(beat, 8, ROOM, PHRASE);

export const stopOf = p => STOPS[p.feel?.by || 0] || STOPS[0];
const WORDS = [['lofi', /lo-?fi|chill/i], ['trap', /trap/i], ['drill', /drill/i], ['boombap', /boom|hip.?hop|rap\b/i], ['rnb', /r&b|rnb|soul/i], ['house', /house|techno|trance|edm|dance|club/i], ['dnb', /drum (and|&|n) bass|dnb|jungle|breakbeat/i], ['afro', /afro/i], ['reggaeton', /reggaeton|dembow|latin/i], ['poppunk', /punk|rock|metal|emo/i], ['synthwave', /synthwave|synth.?pop|retro/i], ['disco', /disco|funk/i], ['amapiano', /amapiano/i], ['folk', /folk|country|acoustic/i], ['ballad', /ballad|gospel|jazz|waltz/i]];
export const styleFor = p => WORDS.find(([, re]) => re.test(p.genre || ''))?.[0] || 'pop';
export const feelText = (a, b) => { const x = stopOf(a).name, y = stopOf(b).name, own = p => JSON.stringify(p.feel?.own || 0), how = own(a) === own(b) ? '' : b.feel?.own ? 'as you tapped it' : 'no longer as you tapped it'; return `Feel: ${[x === y ? '' : `${x} to ${y}`, how].filter(Boolean).join(', ') || 'of another style'}`; };
/** the song with the dial at stop `by`; the style and what somebody tapped stay */
export function setFeel(p, by) { const { feel, ...rest } = p, f = { style: styleFor(p), ...feel, by }; return feel?.by === by || (!feel && !by) ? p : !by && !f.own ? rest : { ...p, feel: f }; }
export const setExact = (p, track, on) => ({ ...p, tracks: p.tracks.map(t => { if (t.id !== track || Boolean(t.exact) === Boolean(on)) return t; const { exact, ...rest } = t; return on ? { ...t, exact: 1 } : rest; }) });
export const without = p => { if (!p.feel) return p; const { feel, ...rest } = p; return rest; };

/** Who plays a row is a number, that of the row in the kit as it was made: rows that move later keep theirs in `track.hands`, or a deleted drum would change how those beneath it are played */
export const seatOf = (t, row) => t.hands?.[row]?.seat ?? (Object.values(t.hands || {}).some(h => h.seat === row) ? 99 - row : row);
/** `hands` for a kit whose rows go to(row), -1: gone */
export function movedHands(t, to) {
  const out = {}; t.rows.forEach((_, r) => { const k = to(r); if (k < 0) return; const { seat: _s, ...rest } = t.hands?.[r] || {}, seat = seatOf(t, r), h = { ...(seat === k ? {} : { seat }), ...rest }; if (Object.keys(h).length) out[k] = h; }); return out;
}
const PERCUSSION = /perc|conga|bongo|clave|cowbell|rim|block|triangle|guiro|agogo|timbal|bell/i;
/** `hands` for a kit whose row gets another name: a kick that is called Boom stays a kick, and with the bass. A name that says what it is counts */
export function renamedHands(t, row, name) {
  const { as: _a, name: _n, ...rest } = t.hands?.[row] || {}, was = handOf(t, row), now = handOf({ ...t, rows: t.rows.map((n, r) => r === row ? name : n), hands: undefined }, row), h = { ...rest, ...(now === 'perc' && was && was !== 'perc' && !PERCUSSION.test(name) ? { as: was, name } : {}) }, { [row]: _r, ...others } = t.hands || {};
  return Object.keys(h).length ? { ...others, [row]: h } : others;
}

/** which of the HANDS plays a row of a kit, or an instrument; null: nobody (effects, recordings) */
export function handOf(t, row = 0) {
  if (t.kind === 'audio' || t.role === 'fx' || t.id === 'transitions') return null; if (t.kind === 'drums') { const name = t.rows[row]; if (/vinyl|crackle|noise|revers|riser|loop/i.test(name)) return null; const k = kindOf(name); return k === 'snare' && /clap|snap/i.test(name) ? 'clap' : k === 'perc' && t.hands?.[row]?.name === name ? t.hands[row].as : k; }
  return t.role === 'bass' ? 'bass' : /^(lead|vocal|backing)$/.test(t.role) ? 'lead' : 'chords';
}

const chords = new WeakMap();
/** note -> the first note of its chord, roll or flam: those move as one */
function heads(q, t, ms) {
  const kept = chords.get(q); if (kept?.ms === ms) return kept.out; const out = new Map(), last = new Map(); for (const n of [...q.notes].sort((a, b) => a.t - b.t)) { const row = t.kind === 'drums' ? t.voices[n.x || 0]?.row ?? 0 : 0, h = last.get(row); if (h && n.t - h.t < GROUP * ms) out.set(n, { t: h.t, even: n.t === h.t, size: ++h.size, of: h }); else { const g = { t: n.t, size: 1 }; last.set(row, g); out.set(n, { t: n.t, even: true, of: g }); } } chords.set(q, { ms, out }); return out;
}

const SIX = [0, 1, 2, 1, 2, 3], plain = new WeakMap();
// The Arranger writes the level of a quiet section into its notes: the usual strength is the one most notes of the loop have, not 1.
export const strength = q => { if (q.usual) return q.usual; if (!plain.has(q)) { const n = new Map(); for (const m of q.notes) { const v = Math.round((m.v ?? 1) * 1000); n.set(v, (n.get(v) || 0) + 1); } plain.set(q, [...n].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0]?.[0] / 1000 || 1); } return plain.get(q); }, usual = (n, q) => Math.abs((n.v ?? 1) / strength(q) - 1) < 2e-3;
/** the four places of a beat that the tables know */
const placeOf = (beat, six) => six ? SIX[Math.round(mod(beat, 1) * 6) % 6] : Math.round(mod(beat, 1) * 4) % 4;

/**
 * What the hands of a band do to a note, or null when the dial stands at Machine:
 * (track, loop, note, beat of the song) -> null or {d: beats, v: factor, n: semitones, dB}.
 * It follows from the song alone, so that a file, another device and the next round all say the same.
 */
export function player(p) {
  const stop = stopOf(p); if (!stop.loose) return null; const { own, style } = p.feel, [drummer, , still] = STYLES[style] || STYLES.pop, table = DRUMMERS[drummer], six = isCompound(p), ms = p.bpm / 60000, most = Math.min((six ? 1 / 6 : 1 / 4) * 0.45, 45 * ms), who = new Map(), evened = new WeakMap();
  const seats = (t, row) => { const k = t.hand ? `${t.hand.of} ${t.hand.row}` : `${t.id} ${t.hands ? seatOf(t, row) : row}`; if (!who.has(k)) { const kind = handOf(t, row), h = HANDS[kind] || HANDS.perc; who.set(k, kind && !t.exact && { kind, h, at: table[h.as], seat: /^(kick|crash|bass)$/.test(kind) ? LOW : seat(k), own: seat(k), quiet: still && stop.loose <= 1 && /^(kick|crash|bass)$/.test(kind) }); } return who.get(k); };
  const step = beat => mod(Math.round(mod(beat, p.bar) * (six ? 6 : 4)), Math.round(p.bar * (six ? 6 : 4)));
  const accent = (w, beat) => own ? own.db[step(beat) % own.db.length] || 0 : w.at ? w.at[1][placeOf(beat, six)] : 0;
  /** accents must not make a part louder or softer as a whole; a loop shorter than a bar meets the accents of the whole bar */
  const middle = (w, q, t, row) => { let by = evened.get(q); if (!by) evened.set(q, by = new Map()); if (!by.has(row)) { const l = q.notes.filter(n => usual(n, q) && (t.kind !== 'drums' || (t.voices[n.x || 0]?.row ?? 0) === row)); const rounds = Math.max(Math.round(p.bar / q.len), 1); let s = 0; for (const n of l) for (let k = 0; k < rounds; k++) s += 10 ** (accent(w, straight(p, n.t) + k * q.len) / 10); by.set(row, l.length ? 10 * Math.log10(s / l.length / rounds) : 0); } return by.get(row); };
  return (t, q, note, beat) => {
    const row = t.kind === 'drums' ? t.voices[note.x || 0]?.row ?? 0 : 0, w = seats(t, row); if (!w) return null; const g = heads(q, t, ms).get(note) || { t: note.t, even: true, of: { size: 1 } }, line = straight(p, g.t), b = beat - note.t + line, k = Math.round(b * GRID), off = Math.abs(line * GRID - Math.round(line * GRID)) / GRID / ms > OFF_LINE, { h } = w;
    const shared = w.quiet ? 0 : 0.86 * together(k / GRID) + (off ? 0 : 0.6 * bell(w.seat, k, TIME)), late = off ? 0 : (h.late || 0) + (own ? (h.as ? own.at[h.as] ?? 0 : 0) + (own.ms[step(b) % own.ms.length] || 0) : w.quiet ? 0 : w.at ? w.at[0][placeOf(b, six)] : 0);
    const finger = h.strum && g.even && g.of.size > 1 ? hash(w.own, k, FINGER + note.n * 8) / 4294967296 * h.strum : 0, d = clamp((shared * h.loose * (own ? own.loose : 1) + finger) * stop.loose + late * stop.late, -most / ms, most / ms) * ms;
    const force = bell(w.own, k, FORCE) * h.level + (h.each ? bell(w.own, k, FORCE + note.n * 8) * h.each : 0) + 0.45 * wander(k / GRID, p.bar, w.own, PHRASE), dB = clamp((force + (usual(note, q) ? accent(w, b) - middle(w, q, t, row) : 0)) * stop.level, -9, 4);
    return { d, dB, v: 10 ** (dB / 20), n: h.tune && t.kind === 'drums' ? bell(w.own, k, TUNE) * h.tune * Math.min(stop.level, 1) : 0, dull: h.dull || 0 };
  };
}

/** a softer hit is also a darker one. What has recordings of its own for soft and loud, or a colour that moves by itself, is left alone */
export function coloured(layers, { dB, dull }, v) {
  if (!dull) return; const soft = dB * dull + (v < 1 ? Math.max(20 * Math.log10(v), -8) * dull * 0.4 : 0);
  for (const la of layers) if (/basic_(mono|stereo)_player$/.test(la.def)) { if (soft < 0 && la.a.lpf === undefined && la.a.cutoff === undefined) la.a.lpf = Math.round(clamp(130 + soft, 92, 130) * 100) / 100; } else if (la.a.cutoff > 40 && !la.ctl.some(c => 'cutoff' in c.a)) la.a.cutoff = Math.round(clamp(la.a.cutoff + clamp(dB * dull, -8, 4), 40, Math.max(130, la.a.cutoff)) * 100) / 100;
}
