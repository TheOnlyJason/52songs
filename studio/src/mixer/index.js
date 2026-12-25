import { register } from '../ops.js';
import { NAMED } from './colours.js';
import { EFFECTS } from './effects.js';
import { Curves } from './curves.js';
import { NAMES } from './names.js';
import { colour, effect, fade, group, move, solo } from './op.js';
import { Mixer } from './panel.js';
import { Relief } from './relief.js';

export function install(app) {
  register('effect', effect, `effect {tracks (or "mix" for the whole mix), fx: ${EFFECTS.map(e => e.id).join(' | ')} | compressor | shared reverb (one room for all: better than a reverb each when several need one), amount?: 0..100, set?: {"room size": 70, "time": "1/8 dotted"}, off?: true, remove?: true}: puts an effect on instruments or changes the one they have. off keeps its settings. Amounts: reverb 15-35 is usual, 60 a lot; distortion 20 is warm, 70 rough; width 50 is neutral. effect {tracks, named: ${NAMES.map(n => `"${n.id}"`).join(' | ')}}: replaces equalizer, compressor and effects of these instruments with a ready setting.`);
  register('fade', fade, 'fade {tracks (or "mix"), from: bar, to: bar, start: 0..150, end: 0..150 (per cent of the usual volume), stay?: true}: the volume glides from start (at the beginning of bar "from") to end (at the end of bar "to"). what?: "volume" | "balance" | "filter": balance goes from -100 (left) to 100 (right), filter from -100 (dark, closed) over 0 (open) to 100 (thin, without lows): a build-up is -80 to 0. What lies before and after stays as it was; with stay the end holds to the close of the song (a fade out: start 100, end 0, stay true). fade {tracks, what?, remove: true} takes that curve of these instruments away.');
  register('move', move, 'move {tracks (or "mix"), or group; knob: "Delay: Amount", "Low-pass filter: Opens" (100 is open, 0 dark), "High middle: louder or quieter", "Shared reverb", ...; from: bar, to: bar, start: 0..100, end: 0..100, stay?: true}: this knob turns from start to end (per cent of its way on the page) and jumps back afterwards; with stay it stays there. The effect has to be there first. move {..., knob, every: counts, by?: -100..100, form?: wave | rise | fall | steps | chance}: it moves by itself in time. move {..., knob, follow: "Drums: Kick", by?, ms?}: it jumps by that much at every hit and comes back. move {..., knob, remove: true}: it stands still again.');
  register('group', group, 'group {name, tracks?, db?}: puts instruments under one fader and one row of effects ("Drums", "Voices"), or changes who is in it or how loud it is (0 as they are). Its effects: effect {group: "Voices", ...} instead of tracks. In all other operations the name of a group stands for its instruments. group {name, apart: true}: no group any more, everything as loud as before.');
  register('solo', solo, 'solo {tracks, on?}: only these are heard; on false ends it for them.');
  register('colour', colour, `colour {tracks, to: ${Object.keys(NAMED).join(' | ')}}: the colour of instruments on the page. Changes nothing in the sound.`);
  app.relief = new Relief(app); const curves = app.curves = new Curves(app); app.on(() => curves.hang()); curves.hang();
  app.adds.find.push(() => [{ id: 'mixer moves', label: 'Move a knob over the song', words: 'automation automate lfo modulation sidechain ride envelope curve swing', icon: 'mixer', run: () => { app.shell.go('mixer'); app.say('Press the name of any knob, or turn it while the song plays', null, 9000); } }]);
  app.shell.desk({ id: 'mixer', name: 'Mixer', order: 30, open: host => new Mixer(host, app) });
}
