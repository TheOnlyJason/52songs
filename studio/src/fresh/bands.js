import { BAND_LEVELS } from './band-levels.js';

// how often a song of the style is in minor
export const MINOR = { trap: 0.9, pop: 0.35, lofi: 0.5, house: 0.75, rnb: 0.6, boombap: 0.8, drill: 1, afro: 0.7, reggaeton: 0.8, poppunk: 0.2, ballad: 0.45, synthwave: 0.75, dnb: 0.8, disco: 0.65, amapiano: 0.8, folk: 0.3 };

const lead = (name, voice) => ({ name, voice, role: 'lead', tune: true }), answer = (name, voice) => ({ name, voice, role: 'backing', answer: true }), LATE = ['-:4', '-:4', '-:4', '-:4'];
/** other bands for a style than the one it was written with: who plays, in which figures, on which drums, how fast. A listener should hear another room. `figures` are ways to play the same part, one is chosen for a song; `deep` plays a tune that goes too low for the instrument, this much louder or softer */
export const BANDS = {
  rnb: [
    { id: 'organ', bpm: [64, 78], kit: { Kick: 'live-dusty-kick', Snap: 'live-dusty-stick', Hat: 'live-dusty-hat' }, parts: [
      { name: 'Finger bass', voice: 'real-finger-bass', role: 'bass', figures: [["r:1.5 -:.5 5:.5 8':.5 n:1", 'r:1 -:1.5 r:.5 n:1'], ["r:.75 -:.25 r:1.5 5:.5 n:1", "r:2 -:.5 8':.5 n:1"]], verse: ['r:2 -:2', 'r:3 n:1'], low: 29, high: 41 },
      lead('Tenor sax', 'real-tenor-sax'),
      { name: 'Jazz organ', voice: 'real-jazz-organ', role: 'chords', figures: [["c:3.5 -:.5"], ["-:1 c:2.5 -:.5", "c:3.5 -:.5"]], verse: ["c':3.5 -:.5"], low: 55, high: 72, voices: 3 },
      { name: 'Jazz guitar', voice: 'real-jazz-guitar', role: 'keys', figures: [["-:1 c':.5 -:1.5 c':.5 -:.5", "-:1 c':.5 -:2.5"], ["-:.5 4':.5 3':.5 1':1.5 -:1", "-:2.5 2':.5 3':1"]], verse: [...LATE, "-:1 c':.5 -:2.5", "-:3 3':.5 2':.5", "-:1 c':.5 -:2.5", '-:4'], low: 57, high: 74, voices: 3, strum: 0.03 },
      answer('Muted trumpet', 'real-muted-trumpet')] },
    { id: 'strings', bpm: [60, 72], kit: { Kick: 'live-lofi-kick', Snap: 'live-lofi-snare', Snare: 'live-dusty-ghost', Hat: 'live-lofi-hat' }, parts: [
      { name: 'Upright bass', voice: 'real-upright', role: 'bass', figures: [['r:2.5 -:.5 n:1', 'r:3 5:1'], ['r:1.5 5:1.5 n:1', "r:2.5 8':.5 n:1"]], verse: ['r:4', 'r:4'], low: 28, high: 41 },
      lead('Melody', 'leadVoice'),
      { name: 'Dark piano', voice: 'real-grand-dark', role: 'chords', figures: [["1':.5 3':.5 4':.5 2':2.5", "1':.5 3':.5 2':.5 4':2.5"], ["c':1 -:1 c':2", "c':3 -:1"]], verse: ["c':4", "-:2 c':2"], low: 55, high: 74, voices: 4 },
      { name: 'Slow strings', voice: 'real-strings-slow', role: 'pad', figures: [['-:1 c:3', 'c:4'], ['c:2 c:2', 'c:4']], verse: [...LATE, "c':4", "c':4", "c':4", "c':4"], low: 58, high: 76, voices: 3 },
      answer('Cello', 'real-cello')] },
    { id: 'nylon', bpm: [66, 80], kit: { Kick: 'kick-trap', Snap: 'rim-click', Snare: 'clap-tight', Hat: 'hat-trap', Shaker: 'live-hand-shaker' }, parts: [
      { name: 'Deep bass', voice: 'sub808', role: 'bass', figures: [['r:2.5 -:.5 r:.5 n:.5', 'r:3.5 -:.5'], ['r:1.5 -:1 8:.5 r:1', 'r:3 -:1']], verse: ['r:3.5 -:.5', '-:4'], low: 29, high: 40 },
      { ...lead('Flute', 'real-flute'), deep: ['real-pan-flute', 0.77] },
      { name: 'Nylon guitar', voice: 'real-nylon', role: 'chords', figures: [["1:.5 3':.5 4':.5 2':.5 3':.5 4':.5 2':1", "1:.5 3':.5 2':.5 4':1 3':.5 2':1"], ["1:.75 2':.75 3':.5 4':1 3':1", "1:.75 2':.75 4':.5 3':2"]], verse: ["1:1 3':1 2':2", "1:1 2':1 4':2"], low: 52, high: 72, voices: 4 },
      answer('Kalimba', 'real-kalimba')] },
  ],
  trap: [
    { id: 'strings', trim: { 'Low strings': 0.75, 'Plucked strings': 0.85, 808: 1.12 }, bpm: [132, 146], kit: { Clap: 'snare-drill' }, parts: [
      { name: '808', voice: 'sub808', role: 'bass', figures: [['r!:2.5 -:.5 r:1', 'r!:1.5 5:1.5 n:1'], ['r!:3 -:.5 n:.5', 'r!:1.5 -:1 r:1 n:.5']], verse: ['r!:3.5 -:.5', 'r:3 n:1'], low: 28, high: 40 },
      lead('Violin', 'real-violin'),
      { name: 'Plucked strings', voice: 'real-strings-fast', role: 'keys', figures: [["1':.5 -:.5 3':.5 -:.5 2':.5 -:.5 3':.5 -:.5", "1':.5 -:.5 4':.5 -:.5 3':.5 2':.5 -:1"], ["-:.5 c':.5 -:1 c':.5 -:1.5", "-:.5 c':.5 -:1 c':.5 -:.5 c':.5 -:.5"]], verse: [...LATE, "1':.5 -:.5 3':.5 -:.5 2':.5 -:.5 3':.5 -:.5"], low: 57, high: 74, voices: 4 },
      { name: 'Low strings', voice: 'real-strings-slow', role: 'pad', figures: [['c:4'], ['c:3.5 -:.5', 'c:4']], verse: ["c':4"], low: 50, high: 66, voices: 3 },
      answer('Cello', 'real-cello')] },
    { id: 'guitar', bpm: [128, 142], kit: { Clap: 'clap-snap', Hat: 'hat-808', Rim: 'live-dusty-stick' }, parts: [
      { name: 'Round bass', voice: 'subRound', role: 'bass', figures: [['r!:1.5 r:1.5 n:1', 'r!:3 -:1'], ["r!:2 -:.5 r:1 n:.5", "r!:1.5 8':.5 r:2"]], verse: ['r!:3 -:1', 'r:3 n:1'], low: 28, high: 40 },
      lead('Pan flute', 'real-pan-flute'),
      { name: 'Nylon guitar', voice: 'real-nylon', role: 'keys', figures: [["1:.5 2':.5 3':.5 4':.5 3':.5 2':.5 4':.5 3':.5", "1:.5 2':.5 4':.5 3':1 2':.5 3':1"], ["1:.75 3':.75 2':.5 1:.75 4':.75 3':.5", "1:.75 3':.75 4':2.5"]], verse: ["1:1 3':1 2':1 3':1", "1:1 2':1 4':2"], low: 52, high: 72, voices: 4 },
      { name: 'Hummed voices', voice: 'real-oohs', role: 'pad', figures: [['-:2 c:2', 'c:4'], ['c:4', '-:4']], verse: [...LATE, "c':4"], low: 55, high: 70, voices: 3 },
      answer('Clarinet', 'real-clarinet')] },
    { id: 'synths', bpm: [138, 154], kit: { Kick: 'kick-punch', Clap: 'clap-big', Hat: 'hat-crisp', 'Open hat': 'open-short' }, parts: [
      { name: 'Reese bass', voice: 'bassReese', role: 'bass', figures: [['r!:2 -:.5 r:1 n:.5', 'r!:3 n:1'], ['r!:1.5 r:.5 -:1 5:1', 'r!:2.5 -:.5 n:1']], verse: ['r!:3 -:1', 'r!:3 -:1'], low: 28, high: 40 },
      lead('Square lead', 'leadSquare'),
      { name: 'Pluck', voice: 'synthPluck', role: 'keys', figures: [["3':.25 -:.25 4':.25 -:.25 2':.25 -:.75 3':.25 -:.25 1':.25 -:1.25", "3':.25 -:.25 4':.25 -:1.25 2':.25 -:.25 4':.25 -:1.25"], ["-:.5 4':.5 -:.5 4':.5 -:.5 3':.5 -:1", "-:.5 4':.5 -:.5 2':.5 -:2"]], verse: [...LATE, "3':.25 -:1.75 1':.25 -:1.75"], low: 60, high: 77, voices: 4 },
      { name: 'Wide pad', voice: 'padWide', role: 'pad', figures: [['c:4'], ["c:2 -:2", "c:4"]], verse: ["c':4"], low: 53, high: 69, voices: 3 },
      answer('Bell', 'bell')] },
  ],
  lofi: [
    { id: 'guitars', trim: { Clarinet: 0.72 }, bpm: [72, 86], kit: { Kick: 'live-dusty-kick', Snare: 'live-dusty-stick', Hat: 'live-dusty-hat' }, parts: [
      { name: 'Finger bass', voice: 'real-finger-bass', role: 'bass', figures: [['r:1 -:.5 r:1 5:.5 n:1', "r:1.5 8':.5 -:1 n:1"], ['r:2 5:1 n:1', "r:1.5 r:.5 5:2"]], verse: ['r:3 -:1', 'r:3 n:1'], low: 29, high: 42 },
      lead('Clarinet', 'real-clarinet'),
      { name: 'Jazz guitar', voice: 'real-jazz-guitar', role: 'chords', figures: [["c:1.5 -:.5 c':1.5 -:.5", "c:1 -:1.5 c':1 -:.5"], ["-:.5 c':1 -:1 c':1 -:.5", "c:2.5 -:1.5"]], verse: ["c':3 -:1", "c':3 -:1"], low: 54, high: 71, voices: 4, strum: 0.05 },
      { name: 'Nylon guitar', voice: 'real-nylon', role: 'keys', figures: [["-:2 4':.5 3':.5 2':1", '-:4'], ["-:1 3':.5 4':.5 -:2", "-:3 2':.5 3':.5"]], verse: [...LATE, "-:3 3':.5 2':.5"], low: 62, high: 79, voices: 4 },
      answer('Vibraphone', 'real-vibraphone')] },
    { id: 'piano', trim: { 'Muted trumpet': 0.66, 'Slow strings': 0.85 }, bpm: [66, 78], kit: { Snare: 'live-dusty-snare', Hat: 'live-pop-foot' }, parts: [
      { name: 'Upright bass', voice: 'real-upright', role: 'bass', figures: [['r:3 n:1', 'r:2 5:2'], ['r:2.5 r:.5 5:1', 'r:3 n:1']], verse: ['r:4', 'r:4'], low: 28, high: 41 },
      lead('Muted trumpet', 'real-muted-trumpet'),
      { name: 'Dark piano', voice: 'real-grand-dark', role: 'chords', figures: [["c':1 -:1 c':1 -:1", "c':1 -:.5 c':1.5 -:1"], ["1:1 c':1 1:1 c':1", "1:1 c':1.5 -:1.5"]], verse: ["c':2 -:2", "c':3 -:1"], low: 54, high: 72, voices: 4 },
      { name: 'Slow strings', voice: 'real-strings-slow', role: 'pad', figures: [['c:4'], ['-:2 c:2', 'c:4']], verse: [...LATE, "c':4"], low: 58, high: 74, voices: 3 },
      answer('Flute', 'real-flute')] },
    { id: 'toys', trim: { 'Pan flute': 0.66, 'Warm pad': 0.8 }, bpm: [76, 90], kit: { Kick: 'live-pop-kick', Snare: 'rim-click', Hat: 'live-hand-shaker' }, parts: [
      { name: 'Round bass', voice: 'subRound', role: 'bass', figures: [["r:.75 -:.25 r:1 -:1 5:1", "r:.75 -:.25 r:1 -:.5 8':.5 n:1"], ['r:1.5 -:.5 r:1 n:1', 'r:3 -:1']], verse: ['r:2 -:2', 'r:3 n:1'], low: 30, high: 42 },
      lead('Pan flute', 'real-pan-flute'),
      { name: 'Kalimba', voice: 'real-kalimba', role: 'chords', figures: [["1:.5 2':.5 4':.5 3':.5 2':.5 4':.5 3':1", "1:.5 3':.5 2':.5 4':.5 3':2"], ["1:.5 4':.5 -:.5 3':.5 1:.5 2':.5 -:1", "1:.5 4':.5 -:.5 2':1.5 -:1"]], verse: ["1:1 3':1 2':2", "1:1 4':3"], low: 58, high: 77, voices: 4 },
      { name: 'Marimba', voice: 'real-marimba', role: 'keys', figures: [["-:1 c':.5 -:1 c':.5 -:1", "-:1 c':.5 -:2.5"], ["-:.5 1':.5 -:.5 2':.5 -:.5 3':.5 -:1", '-:4']], verse: [...LATE, "-:1 c':.5 -:2.5"], low: 53, high: 69, voices: 3 },
      { name: 'Warm pad', voice: 'padWarm', role: 'pad', figures: [['c:4'], ['c:3 -:1', 'c:4']], verse: ["c':4"], low: 55, high: 70, voices: 3 },
      answer('Celesta', 'real-celesta')] },
  ],
  ballad: [
    { id: 'guitar', trim: { 'Finger bass': 0.9 }, bpm: [66, 84], kit: { Kick: 'live-dusty-kick', 'Side stick': 'live-hand-claps', Hat: 'live-hand-shaker' }, parts: [
      { name: 'Finger bass', voice: 'real-finger-bass', role: 'bass', figures: [['r:2 -:1 5:1', 'r:3 n:1'], ['r:1.5 r:.5 5:2', 'r:3 n:1']], verse: ['r:4', 'r:4'], low: 29, high: 42 },
      lead('Melody', 'leadVoice'),
      { name: 'Steel guitar', voice: 'real-steel', role: 'chords', figures: [["1:.5 3':.5 4':.5 3':.5 2':.5 3':.5 4':.5 3':.5", "1:.5 3':.5 4':.5 2':.5 3':1 4':1"], ["c:1 -:.5 c':.5 c':1 c':1", "c:1.5 c':.5 c':2"]], verse: ["1:1 3':1 4':1 3':1", "1:1 2':1 4':2"], low: 52, high: 71, voices: 4, strum: 0.03 },
      { name: 'Accordion', voice: 'real-accordion', role: 'pad', figures: [['c:4'], ['-:1 c:3', 'c:4']], verse: [...LATE, "c':4"], low: 61, high: 77, voices: 3 },
      answer('Violin', 'real-violin')] },
    { id: 'chapel', trim: { 'Round bass': 0.76 }, bpm: [60, 74], kit: { Kick: 'live-deep-kick', 'Side stick': 'clap-snap', Hat: 'live-pop-hat', Shaker: 'live-hand-tambourine' }, parts: [
      { name: 'Round bass', voice: 'subRound', role: 'bass', figures: [['r:3 5:1', 'r:2 n:2'], ["r:2.5 8':.5 n:1", 'r:4']], verse: ['r:4', 'r:4'], low: 29, high: 41 },
      lead('English horn', 'real-english-horn'),
      { name: 'Church organ', voice: 'real-jazz-organ', role: 'chords', figures: [['c:4'], ['c:2 c:2', 'c:4']], verse: ["c':4"], low: 53, high: 70, voices: 4 },
      { name: 'Choir', voice: 'real-choir', role: 'pad', figures: [['-:2 c:2', 'c:4'], ['c:4']], verse: [...LATE, '-:4', '-:4', "c':4", "c':4"], low: 56, high: 73, voices: 3 },
      answer('Voices', 'real-oohs')] },
    { id: 'strings', trim: { 'Upright bass': 0.78, Vibraphone: 1.15 }, bpm: [62, 78], kit: { Kick: 'live-lofi-kick', 'Side stick': 'live-dusty-stick', Hat: 'live-lofi-hat' }, parts: [
      { name: 'Upright bass', voice: 'real-upright', role: 'bass', figures: [['r:4', 'r:2 5:2'], ['r:3 n:1', 'r:3 n:1']], verse: ['r:4', 'r:4'], low: 28, high: 42 },
      lead('Clarinet', 'real-clarinet'),
      { name: 'Vibraphone', voice: 'real-vibraphone', role: 'chords', figures: [["1':1 2':1 3':1 4':1", "1':1 3':1 4':2"], ["c':2 -:2", "c':3 -:1"]], verse: ["c':4", "c':4"], low: 58, high: 76, voices: 4 },
      { name: 'Slow strings', voice: 'real-strings-slow', role: 'pad', figures: [['c:2 c:2', 'c:4'], ['c:4']], verse: ["c':4"], low: 53, high: 71, voices: 4 },
      answer('Cello', 'real-cello')] },
    { id: 'night', trim: { 'Finger bass': 0.86, 'Nylon guitar': 1.6 }, bpm: [64, 80], kit: { Kick: 'live-dusty-kick', 'Side stick': 'rim-click', Hat: 'live-dusty-hat' }, parts: [
      { name: 'Finger bass', voice: 'real-finger-bass', role: 'bass', figures: [["r:2.5 8':.5 5:1", 'r:3 n:1'], ['r:1.5 -:.5 r:1 n:1', 'r:2 5:2']], verse: ['r:4', 'r:3 n:1'], low: 29, high: 42 },
      lead('Harmonica', 'real-harmonica'),
      { name: 'Electric piano', voice: 'real-tine', role: 'chords', figures: [["c:2.5 c':1.5", "c:4"], ["1:.5 2':.5 3':.5 4':1.5 3':1", "c:3 c':1"]], verse: ["c':4", "c':2 -:2"], low: 53, high: 71, voices: 4, strum: 0.04 },
      { name: 'Nylon guitar', voice: 'real-nylon', role: 'keys', figures: [["-:2 4':.5 3':.5 2':1", '-:4'], ["-:1.5 3':.5 4':1 -:1", "-:3 2':1"]], verse: [...LATE, "-:3 3':.5 2':.5"], low: 60, high: 77, voices: 4 },
      answer('Vibraphone', 'real-vibraphone')] },
  ],
};
export const bandOf = (style, id) => BANDS[style]?.find(b => b.id === id) || null;
/** how loud each instrument of a band is: as measured (test/tools/band-levels.cjs), and `trim` where the whole mix asked for something else (starters.cjs) */
export const levelIn = (style, id, name) => (BAND_LEVELS[style]?.[id]?.[name] ?? 1) * (bandOf(style, id)?.trim?.[name] ?? 1);
