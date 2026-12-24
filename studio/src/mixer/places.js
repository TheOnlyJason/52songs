import { MIX, addEffect, effectNamed, setChannel, slotsOf } from './effects.js';

// side: how far from the middle; width: share of the Width effect; send: into the shared room; under: LU below the tune while it plays. Tune and bass stay in front in the middle, because a phone and a club have only one loudspeaker for them.
const SEATS = {
  lead: { side: 0, width: 0.22, send: 0.12, under: 0 }, vocal: { side: 0, width: 0.1, send: 0.12, under: 0 }, bass: { side: 0, width: 0, send: 0, under: 0 }, drums: { side: 0, width: 0, send: 0.13, under: 0 },
  chords: { side: 0.4, width: 0.55, send: 0.12, under: 5 }, keys: { side: 0.45, width: 0.5, send: 0.14, under: 6 }, arp: { side: 0.5, width: 0.5, send: 0.16, under: 6 }, pad: { side: 0, width: 0.9, send: 0.2, under: 9 }, backing: { side: 0.5, width: 0.4, send: 0.2, under: 5 }, fx: { side: 0, width: 0.7, send: 0.22, under: 8 }, perc: { side: 0.35, width: 0.3, send: 0.14, under: 7 },
};
const DRY = 0.6, WET = 1.5;
/** the shared room of a style, and how much of it everybody gets */
const ROOMS = {
  usual: [{ size: 0.42, dark: 0.4, pre: 0.018 }, 1], trap: [{ size: 0.5, dark: 0.55, pre: 0.02 }, 1], drill: [{ size: 0.55, dark: 0.6, pre: 0.02 }, 1], rnb: [{ size: 0.5, dark: 0.45, pre: 0.025 }, 1.2], lofi: [{ size: 0.3, dark: 0.65, pre: 0.01 }, 1], boombap: [{ size: 0.28, dark: 0.55, pre: 0.012 }, 1], house: [{ size: 0.45, dark: 0.35, pre: 0.02 }, 0.9], dnb: [{ size: 0.45, dark: 0.4, pre: 0.015 }, 0.9],
  poppunk: [{ size: 0.4, dark: 0.4, pre: 0.015 }, 1], synthwave: [{ size: 0.65, dark: 0.35, pre: 0.025 }, WET], ballad: [{ size: 0.7, dark: 0.4, pre: 0.03 }, WET], folk: [{ size: 0.35, dark: 0.45, pre: 0.015 }, 1], reggaeton: [{ size: 0.35, dark: 0.4, pre: 0.015 }, DRY + 0.2], disco: [{ size: 0.4, dark: 0.4, pre: 0.015 }, 0.9], afro: [{ size: 0.42, dark: 0.35, pre: 0.02 }, 1], amapiano: [{ size: 0.55, dark: 0.4, pre: 0.025 }, 1.2],
};
const r2 = x => Math.round(x * 100) / 100;
export const roomOf = style => (ROOMS[style] || ROOMS.usual)[0];
/**
 * Where a part belongs: {pan, width, send, under}. taken: the balances (-1..1) of the instruments that are there already; it goes to the side that is emptier.
 * For every tool that adds an instrument, and for whoever draws the stage.
 */
export function placeOf(part, { style, taken = [] } = {}) {
  const s = SEATS[part] || SEATS.keys, wet = (ROOMS[style] || ROOMS.usual)[1], load = taken.reduce((a, x) => a + x, 0), near = p => taken.some(x => Math.abs(x - p) < 0.12); let pan = s.side ? (load > 0.05 ? -1 : 1) * s.side : 0; for (let k = 0; pan && near(pan) && k < 3; k++) pan += Math.sign(pan) * 0.16;
  return { pan: r2(Math.max(-0.8, Math.min(pan, 0.8))), width: s.width, send: r2(s.send * wet), under: s.under };
}
/** the instrument takes this place: balance, width and room, all of them settings one can see in the Mixer. What is set on the channel already stays */
export function seat(p, id, place) {
  const t = p.tracks.find(x => x.id === id), wide = effectNamed('width'); let q = setChannel(p, id, { ...(place.pan && !t.pan ? { pan: place.pan } : {}), ...(place.send && t.send === undefined ? { send: place.send } : {}) });
  if (place.width && !slotsOf(q, id).some(u => u.fx === wide.fx)) [q] = addEffect(q, id, wide, { mix: place.width }); return place.send && !q.scale.fx_studio_reverb ? { ...q, scale: { ...q.scale, fx_studio_reverb: [] } } : q;
}
export const roomed = (p, style) => p.mix?.room ? p : setChannel(p, MIX, { room: roomOf(style) });
