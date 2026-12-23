// The Mixer: a channel for every instrument and one for the whole mix. effects.js: what it does to a song (pure); op.js: the operation for Claude; panel.js, tone.js, work.js: the panel; lines.js and curves.js: volume curves and fades.
import { register } from '../ops.js';
import { EFFECTS } from './effects.js';
import { Curves } from './curves.js';
import { effect, fade } from './op.js';
import { Mixer } from './panel.js';

export function install(app) {
  register('effect', effect, `effect {tracks (or "mix" for the whole mix), fx: ${EFFECTS.map(e => e.id).join(' | ')} | compressor, amount?: 0..100, set?: {"room size": 70, "time": "1/8 dotted"}, off?: true, remove?: true}: puts an effect on instruments or changes the one they have. off keeps its settings. Amounts: reverb 15-35 is usual, 60 a lot; distortion 20 is warm, 70 rough; width 50 is neutral.`);
  register('fade', fade, 'fade {tracks (or "mix"), from: bar, to: bar, start: 0..150, end: 0..150 (per cent of the usual volume), stay?: true}: the volume glides from start (at the beginning of bar "from") to end (at the end of bar "to"). What lies before and after stays as it was; with stay the end holds to the close of the song (a fade out: start 100, end 0, stay true). fade {tracks, remove: true} takes all curves of these instruments away.');
  const curves = app.curves = new Curves(app); app.on(() => curves.hang()); curves.hang();
  app.shell.desk({ id: 'mixer', name: 'Mixer', order: 30, open: host => new Mixer(host, app) });
}
