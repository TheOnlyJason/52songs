// The instruments of the band and of the person, in the studio's own song format, so that what was jammed can become a song without a change of sound. Pure.
const slides = ['note_slide', 'amp_slide', 'pan_slide', 'attack', 'decay', 'sustain', 'release'], held = ['amp_slide', 'pan_slide'], S = ['basic_stereo_player'], M = ['basic_mono_player'];
export const SCALE = { beep: slides, tri: [...slides, 'cutoff_slide'], saw: [...slides, 'cutoff_slide'], fm: [...slides, 'cutoff_slide', 'divisor_slide', 'depth_slide'], dsaw: [...slides, 'cutoff_slide', 'detune_slide'], blade: [...slides, 'cutoff_slide'], hollow: [...slides, 'cutoff_slide', 'res_slide'], piano: slides, pluck: slides, cnoise: [...slides.slice(1), 'cutoff_slide'], pnoise: [...slides.slice(1), 'cutoff_slide'], bnoise: [...slides.slice(1), 'cutoff_slide'], basic_mono_player: held, basic_stereo_player: held, fx_reverb: ['amp_slide', 'room_slide', 'damp_slide'] };
export const SAMPLES = { drum_cymbal_closed: { dur: 0.21, players: M }, drum_cymbal_open: { dur: 1.8, players: M }, drum_cymbal_soft: { dur: 0.95, players: M }, drum_cymbal_hard: { dur: 1.64, players: M }, drum_heavy_kick: { dur: 0.27, players: M }, drum_bass_soft: { dur: 0.56, players: M }, drum_snare_hard: { dur: 0.44, players: M }, drum_snare_soft: { dur: 0.31, players: M }, elec_tick: { dur: 0.02, players: S }, drum_tom_mid_hard: { dur: 0.73, players: M }, drum_tom_lo_hard: { dur: 1, players: M } };
const hit = (row, len, ...layers) => ({ len, row, layers: layers.map(([y, amp, a = {}, more = {}]) => ({ y: y in SAMPLES ? `*${y}` : y, m: 'x', amp, a, ...(y in SAMPLES ? { p: SAMPLES[y].players[0] } : {}), ...more })) });
export const DRUMS = ['kick', 'snare', 'rim', 'hat', 'open', 'ride', 'crashride', 'crash', 'tom', 'floor'], DRUM_NAMES = ['Kick', 'Snare', 'Rim', 'Closed hat', 'Open hat', 'Ride', 'Crash ride', 'Crash', 'Tom', 'Low tom'];
const drums = [
  hit(0, 0.25, ['drum_heavy_kick', 1.5], ['drum_bass_soft', 0.7]), hit(1, 0.25, ['drum_snare_hard', 0.8], ['bnoise', 0.16, { attack: 0.001, release: 0.12, cutoff: 118 }]), hit(2, 0.125, ['elec_tick', 0.5, { rate: 0.75 }], ['drum_snare_soft', 0.35, { rate: 1.5, finish: 0.25 }]),
  hit(3, 0.125, ['drum_cymbal_closed', 0.85, { pan: 0.2 }], ['cnoise', 0.1, { attack: 0.001, release: 0.035, cutoff: 130, pan: 0.2 }]), hit(4, 0.5, ['drum_cymbal_open', 0.55, { finish: 0.3, pan: 0.2 }]), hit(5, 0.5, ['drum_cymbal_soft', 0.8, { pan: -0.25 }]), hit(6, 0.5, ['drum_cymbal_soft', 0.9, { pan: -0.25 }], ['drum_cymbal_open', 0.3, { finish: 0.6, pan: -0.25 }]),
  hit(7, 1, ['drum_cymbal_hard', 0.75, { pan: -0.2 }]), hit(8, 0.5, ['drum_tom_mid_hard', 0.8, { pan: 0.15 }]), hit(9, 0.5, ['drum_tom_lo_hard', 0.85, { pan: -0.15 }]),
];
const tone = (len, ...layers) => [{ len, layers: layers.map(([y, m, amp, a, dn]) => ({ y, m, amp, a, ...(dn ? { dn } : {}) })) }];
const room = (mix, size) => [{ i: 1, fx: 'reverb', a: { mix, room: size, damp: 0.55 } }];
export const BAND = {
  drums: { name: 'Drums', role: 'drums', kind: 'drums', rows: DRUM_NAMES, voices: drums, vol: 1 },
  bass: { name: 'Bass', role: 'bass', kind: 'notes', voices: tone(1, ['tri', 's', 0.75, { attack: 0.006, sustain: 0.86, release: 0.12, cutoff: 98 }], ['beep', 's', 0.55, { attack: 0.008, sustain: 0.86, release: 0.12 }], ['saw', 's', 0.16, { attack: 0.004, sustain: 0.8, release: 0.12, cutoff: 80 }]), vol: 0.95 },
  keys: { name: 'Keys', role: 'keys', kind: 'notes', voices: tone(1, ['fm', 's', 0.24, { attack: 0.006, sustain: 0.5, release: 0.5, divisor: 1, depth: 0.8, cutoff: 108 }], ['tri', 's', 0.1, { attack: 0.004, sustain: 0.1, release: 0.5, cutoff: 112, pan: -0.2 }, 12]), rack: room(0.22, 0.6), vol: 1 },
  lead: { name: 'Lead', role: 'lead', kind: 'notes', voices: tone(0.5, ['dsaw', 's', 0.24, { attack: 0.01, sustain: 0.38, release: 0.12, cutoff: 106, detune: 0.1 }], ['tri', 's', 0.3, { attack: 0.006, sustain: 0.38, release: 0.12, cutoff: 112 }]), rack: room(0.28, 0.7), vol: 1 },
};
/** what the person can play; the first is what they get without choosing. Lengths in seconds: these are not played to a tempo */
export const YOURS = {
  electric: { name: 'Electric keys', voices: tone(1, ['fm', 'x', 0.55, { attack: 0.003, release: 3.2, divisor: 1, depth: 1, cutoff: 112 }], ['tri', 'x', 0.22, { attack: 0.002, release: 1.4, cutoff: 118 }, 12]) },
  piano: { name: 'Piano', voices: tone(1, ['piano', 'x', 1.7, { vel: 0.7, hard: 0.5, release: 4 }]) },
  strings: { name: 'Plucked strings', voices: tone(1, ['pluck', 'x', 1.6, { release: 2.6, coef: 0.15 }]) },
  synth: { name: 'Synth lead', voices: tone(1, ['dsaw', 's', 0.3, { attack: 0.006, sustain: 0.9, release: 0.12, cutoff: 112, detune: 0.1 }], ['tri', 's', 0.25, { attack: 0.004, sustain: 0.9, release: 0.12 }]) },
  organ: { name: 'Organ', voices: tone(1, ['beep', 's', 0.34, { attack: 0.008, sustain: 0.95, release: 0.06 }], ['beep', 's', 0.2, { attack: 0.008, sustain: 0.95, release: 0.06 }, 12], ['beep', 's', 0.12, { attack: 0.008, sustain: 0.95, release: 0.06 }, 19]) },
};
export const yours = id => ({ name: 'You', role: 'lead', kind: 'notes', voices: YOURS[id].voices, rack: room(0.16, 0.5), vol: 1 });
/** the band as a project without notes, for playing live: every instrument the person could choose is there */
export function stage() {
  const t = (id, x) => ({ fx: [], color: '#ffffff', ...x, id }); return { format: 1, week: 'ojam000', title: 'Jam', bpm: 60, key: 'C major', meter: '4/4', bar: 4, length: 4, master: [], samples: SAMPLES, scale: SCALE, sections: [{ name: 'Jam', t: 0, len: 4 }], patterns: [], clips: [], tracks: [...Object.entries(BAND).map(([id, x]) => t(id, x)), ...Object.keys(YOURS).map(id => t(`you-${id}`, yours(id)))] };
}
