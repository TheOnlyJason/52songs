import { facts } from '../brain/facts.js';
import { MIX, addEffect, effectNamed, setChannel, slotsOf } from './effects.js';

// side: how far from the middle; width: share of the Width effect; send: into the shared room; under: LU below the tune while it plays. Tune and bass stay in front in the middle, because a phone and a club have only one loudspeaker for them.
const SEATS = {
  lead: { side: 0, width: 0.32, send: 0.16, under: 0 }, vocal: { side: 0, width: 0.1, send: 0.14, under: 0 }, bass: { side: 0, width: 0, send: 0, under: 0 }, drums: { side: 0, width: 0, send: 0.2, under: 0 },
  chords: { side: 0.38, width: 0.8, send: 0.16, under: 3.5 }, keys: { side: 0.55, width: 0.75, send: 0.18, under: 4.5 }, arp: { side: 0.6, width: 0.7, send: 0.2, under: 5 }, pad: { side: 0, width: 1, send: 0.25, under: 7.5 }, backing: { side: 0.6, width: 0.6, send: 0.24, under: 4.5 }, fx: { side: 0, width: 0.8, send: 0.25, under: 8 }, perc: { side: 0.45, width: 0.4, send: 0.18, under: 7 },
};
/** the shared room of a style, and how much of it everybody gets */
const ROOMS = {
  usual: [{ size: 0.42, dark: 0.4, pre: 0.018 }, 1.2], trap: [{ size: 0.5, dark: 0.55, pre: 0.02 }, 1.5], drill: [{ size: 0.55, dark: 0.6, pre: 0.02 }, 1], rnb: [{ size: 0.5, dark: 0.45, pre: 0.025 }, 1.4], lofi: [{ size: 0.3, dark: 0.65, pre: 0.01 }, 1.3], boombap: [{ size: 0.28, dark: 0.55, pre: 0.012 }, 1], house: [{ size: 0.45, dark: 0.35, pre: 0.02 }, 0.9], dnb: [{ size: 0.45, dark: 0.4, pre: 0.015 }, 1.9],
  poppunk: [{ size: 0.4, dark: 0.4, pre: 0.015 }, 1.8], synthwave: [{ size: 0.65, dark: 0.35, pre: 0.025 }, 1.5], ballad: [{ size: 0.7, dark: 0.4, pre: 0.03 }, 1.5], folk: [{ size: 0.35, dark: 0.45, pre: 0.015 }, 1.6], reggaeton: [{ size: 0.35, dark: 0.4, pre: 0.015 }, 1.7], disco: [{ size: 0.4, dark: 0.4, pre: 0.015 }, 1.3], afro: [{ size: 0.42, dark: 0.35, pre: 0.02 }, 1.5], amapiano: [{ size: 0.55, dark: 0.4, pre: 0.025 }, 1.6],
};
const r2 = x => Math.round(x * 100) / 100;
/** what a voice sends into the room of a song that is neither dry nor wet */
export const VOICE = SEATS.vocal.send;
export const roomOf = style => (ROOMS[style] || ROOMS.usual)[0];
/** has the person set the shared room? One that a style brought is exactly that of the style */
export const ownRoom = p => { const r = p.mix?.room; return Boolean(r) && !Object.values(ROOMS).some(([o]) => ['size', 'dark', 'pre'].every(k => o[k] === r[k])); };
/**
 * Where a part belongs: {pan, width, send, under}. taken: the balances (-1..1) of the instruments that are there already; it goes to the side that is emptier.
 * For every tool that adds an instrument, and for whoever draws the stage.
 */
export function spotOf(part, { style, taken = [] } = {}) {
  const s = SEATS[part] || SEATS.keys, wet = (ROOMS[style] || ROOMS.usual)[1], load = taken.reduce((a, x) => a + x, 0), near = p => taken.some(x => Math.abs(x - p) < 0.12); let pan = s.side ? (load > 0.05 ? -1 : 1) * s.side : 0; for (let k = 0; pan && near(pan) && k < 3; k++) pan += Math.sign(pan) * 0.16;
  return { pan: r2(Math.max(-0.8, Math.min(pan, 0.8))), width: s.width, send: r2(s.send * wet), under: s.under };
}
/** the instrument takes this place: balance, width and room, all of them settings one can see in the Mixer. What is set on the channel already stays */
export function seat(p, id, place) {
  const t = p.tracks.find(x => x.id === id), wide = effectNamed('width'); let q = setChannel(p, id, { ...(place.pan && !t.pan && !t.lines?.pan?.length && !t.moves?.pan ? { pan: place.pan } : {}), ...(place.send && t.send === undefined ? { send: place.send } : {}) });
  if (place.width && !slotsOf(q, id).some(u => u.fx === wide.fx)) [q] = addEffect(q, id, wide, { mix: place.width }); return place.send && !q.scale.fx_studio_reverb ? { ...q, scale: { ...q.scale, fx_studio_reverb: [] } } : q;
}
/** where the instruments of a song stand already */
export const standing = p => p.tracks.map(t => t.pan || 0).filter(Boolean);
/** the song with overtones for its basses, so that a phone plays something of them; null when there is none that lacks them. Without listening: a usual amount. What a bass really needs, elsewhere.js in the Mix Doctor finds out. */
export function loudOnPhone(p, amount = 0.5) {
  const e = effectNamed('overtones'); let q = p; for (const t of facts(p).tracks) if (t.part === 'bass' && t.kind === 'notes' && !slotsOf(q, t.id).some(u => u.fx === e.fx && !u.off)) [q] = addEffect(q, t.id, e, { mix: amount }); return q === p ? null : q;
}
/** how much of its room everybody gets in this song; null without a shared room. The song does not keep its style, but it has the style's room */
export const wetness = p => { const r = p.mix?.room; if (!r) return null; return (Object.values(ROOMS).find(([o]) => ['size', 'dark', 'pre'].every(k => o[k] === r[k])) || ROOMS.usual)[1]; };
export const roomed = (p, style) => p.mix?.room ? p : setChannel(p, MIX, { room: roomOf(style) });
