// The instruments of the band and of the person, in the studio's own song format, so that what was jammed can become a song without a change of sound. Pure.
import { roomOf } from '../mixer/places.js';
import { KITS } from '../rack/kits.js';
const slides = ['note_slide', 'amp_slide', 'pan_slide', 'attack', 'decay', 'sustain', 'release'];
export const SCALE = { beep: slides, tri: [...slides, 'cutoff_slide'], saw: [...slides, 'cutoff_slide'], fm: [...slides, 'cutoff_slide', 'divisor_slide', 'depth_slide'], dsaw: [...slides, 'cutoff_slide', 'detune_slide'], blade: [...slides, 'cutoff_slide'], hollow: [...slides, 'cutoff_slide', 'res_slide'], piano: slides, pluck: slides };
export const DRUMS = ['kick', 'snare', 'rim', 'hat', 'open', 'ride', 'crashride', 'crash', 'tom', 'floor'], DRUM_NAMES = ['Kick', 'Snare', 'Rim', 'Closed hat', 'Open hat', 'Ride', 'Crash ride', 'Crash', 'Tom', 'Low tom'];
// [recorded drum, how loud, side, how much harder it is hit than written: the hardest recordings begin at 1.12, and the band stops at 1.08]. The levels: as loud as the drums they took the place of (K-weighted), but for the rim, which nobody heard
const LIVE = [['live-pop-kick', 0.72, 0, 1.08], ['live-pop-snare', 0.72, 0, 1.1], ['live-pop-stick', 0.55, 0.1], ['live-pop-hat', 0.65, 0.2], ['live-pop-open', 1.5, 0.2], ['live-pop-ride', 0.7, -0.25], ['live-pop-ride', 0.84, -0.25, 1.4], ['live-rock-crash', 1.1, -0.2], ['live-rock-tom-high', 0.75, 0.15], ['live-rock-tom-low', 0.77, -0.15]];
const drums = LIVE.map(([id, loud, pan, hit], row) => { const { voice } = KITS[id]; return { ...voice, row, layers: voice.layers.map(la => ({ ...la, amp: Math.round(la.amp * loud * 1e4) / 1e4, a: { ...la.a, ...(pan ? { pan } : {}), ...(hit && la.y[0] === '*' ? { hit } : {}) } })) }; });
export const SAMPLES = Object.assign({}, ...LIVE.map(([id]) => KITS[id].samples)); for (const [id] of LIVE) Object.assign(SCALE, KITS[id].scale); SCALE.fx_studio_reverb = [];
const tone = (len, ...layers) => [{ len, layers: layers.map(([y, m, amp, a, dn]) => ({ y, m, amp, a, ...(dn ? { dn } : {}) })) }];
/** one room for everybody, as in the studio's own songs */
export const MIX = { room: roomOf('pop') };
export const BAND = {
  drums: { name: 'Drums', role: 'drums', kind: 'drums', rows: DRUM_NAMES, voices: drums, send: 0.13, vol: 1 },
  bass: { name: 'Bass', role: 'bass', kind: 'notes', voices: tone(1, ['tri', 's', 0.75, { attack: 0.006, sustain: 0.86, release: 0.12, cutoff: 98 }], ['beep', 's', 0.55, { attack: 0.008, sustain: 0.86, release: 0.12 }], ['saw', 's', 0.16, { attack: 0.004, sustain: 0.8, release: 0.12, cutoff: 80 }]), vol: 0.95 },
  keys: { name: 'Keys', role: 'keys', kind: 'notes', voices: tone(1, ['fm', 's', 0.24, { attack: 0.006, sustain: 0.5, release: 0.5, divisor: 1, depth: 0.8, cutoff: 108 }], ['tri', 's', 0.1, { attack: 0.004, sustain: 0.1, release: 0.5, cutoff: 112, pan: -0.2 }, 12]), send: 0.2, vol: 1 },
  lead: { name: 'Lead', role: 'lead', kind: 'notes', voices: tone(0.5, ['dsaw', 's', 0.24, { attack: 0.01, sustain: 0.38, release: 0.12, cutoff: 106, detune: 0.1 }], ['tri', 's', 0.3, { attack: 0.006, sustain: 0.38, release: 0.12, cutoff: 112 }]), send: 0.24, vol: 1 },
};
/** what the person can play; the first is what they get without choosing. Lengths in seconds: these are not played to a tempo */
export const YOURS = {
  electric: { name: 'Electric keys', voices: tone(1, ['fm', 'x', 0.55, { attack: 0.003, release: 3.2, divisor: 1, depth: 1, cutoff: 112 }], ['tri', 'x', 0.22, { attack: 0.002, release: 1.4, cutoff: 118 }, 12]) },
  piano: { name: 'Piano', voices: tone(1, ['piano', 'x', 1.7, { vel: 0.7, hard: 0.5, release: 4 }]) },
  strings: { name: 'Plucked strings', voices: tone(1, ['pluck', 'x', 1.6, { release: 2.6, coef: 0.15 }]) },
  synth: { name: 'Synth lead', voices: tone(1, ['dsaw', 's', 0.3, { attack: 0.006, sustain: 0.9, release: 0.12, cutoff: 112, detune: 0.1 }], ['tri', 's', 0.25, { attack: 0.004, sustain: 0.9, release: 0.12 }]) },
  organ: { name: 'Organ', voices: tone(1, ['beep', 's', 0.34, { attack: 0.008, sustain: 0.95, release: 0.06 }], ['beep', 's', 0.2, { attack: 0.008, sustain: 0.95, release: 0.06 }, 12], ['beep', 's', 0.12, { attack: 0.008, sustain: 0.95, release: 0.06 }, 19]) },
};
export const yours = id => ({ name: 'You', role: 'lead', kind: 'notes', voices: YOURS[id].voices, send: 0.17, vol: 1 });
export function stage() {
  const t = (id, x) => ({ fx: [], color: '#ffffff', ...x, id }); return { format: 1, week: 'ojam000', title: 'Jam', bpm: 60, key: 'C major', meter: '4/4', bar: 4, length: 4, master: [], mix: MIX, samples: SAMPLES, scale: SCALE, sections: [{ name: 'Jam', t: 0, len: 4 }], patterns: [], clips: [], tracks: [...Object.entries(BAND).map(([id, x]) => t(id, x)), ...Object.keys(YOURS).map(id => t(`you-${id}`, yours(id)))] };
}
