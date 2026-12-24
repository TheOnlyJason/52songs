import { addEffect, effectNamed } from '../mixer/effects.js';
import { roomed, seat, spotOf } from '../mixer/places.js';
import { kindOf } from './groove.js';

// Kick, snare and clap in the middle; the rest of the kit as one sees it from the front.
const KIT = { hat: 0.3, open: 0.24, ride: -0.35, shaker: -0.5, crash: -0.35, rim: -0.22, cowbell: 0.4 }, PAIRS = { tom: 0.35, perc: 0.5, conga: 0.45 };
const midi = c => Math.round(440 * 2 ** ((c - 69) / 12)), r2 = x => Math.round(x * 100) / 100;
export function spread(t) {
  let side = -1; return { ...t, voices: t.voices.map(v => { if (v.layers.some(la => la.a.pan)) return v; const kind = kindOf(t.rows[v.row ?? 0]), at = PAIRS[kind] ? (side = -side) * PAIRS[kind] : KIT[kind] || 0; return at ? { ...v, layers: v.layers.map(la => ({ ...la, a: { ...la.a, pan: at } })) } : v; }) };
}
/**
 * The desk of a style: everybody gets a place, the shared room, and what its voice asks for (an echo in time, no lows in a pad) as settings of the channel, where one can see and change them.
 * over: how much overtone the bass gets, so that a phone plays something of it. calm: below 1 for a beat whose instruments bring so much width that one loudspeaker would lose more than 1 LU. levelled: false for a song whose levels were measured without a desk: width and room make the others up to 2 dB louder, which is taken off again.
 */
export function furnished(p, { style, over = 0, calm = 1, levelled = true }) {
  let q = { ...p, tracks: p.tracks.map(t => t.kind === 'drums' ? spread(t) : t) }; const taken = [];
  for (const t of p.tracks) {
    const part = t.role === 'keys' && /arp/i.test(t.name) ? 'arp' : t.role, place = spotOf(part, { style, taken }), wish = fx => t.fx.find(u => u.fx === fx)?.a, low = wish('hpf'), echo = wish('echo'), { hp } = t.strip || {};
    q = { ...q, tracks: q.tracks.map(k => k.id === t.id ? { ...k, fx: [], ...(low && !hp ? { strip: { ...k.strip, hp: midi(low.cutoff) } } : {}) } : k) };
    if (part === 'bass' && over) [q] = addEffect(q, t.id, effectNamed('overtones'), { mix: over }); if (echo) [q] = addEffect(q, t.id, effectNamed('delay'), { mix: r2(echo.mix * 0.8), time: echo.phase, feedback: 0.3, tone: 3800, wide: 1 });
    // recorded kits bring a room of their own
    if (Object.values(t.sounds || {}).some(x => /^live-/.test(x))) place.send = r2(place.send * 0.45);
    // two players on two sides, as the loud guitars are, are wide already
    const pans = t.voices.flatMap(v => v.layers.map(la => la.a.pan || 0)); if (Math.max(...pans) - Math.min(...pans) >= 0.5) place.width = r2(place.width * 0.4); if (calm < 1) { place.width = r2(place.width * calm); place.send = r2(place.send * calm); }
    q = seat(q, t.id, place); if (!levelled) { const g = place.width >= 0.5 ? 0.8 : place.width || place.send ? 0.92 : 1; q = { ...q, tracks: q.tracks.map(k => k.id === t.id && g < 1 ? { ...k, vol: r2((k.vol ?? 1) * g) } : k) }; } if (place.pan) taken.push(place.pan);
  }
  return roomed(q, style);
}
