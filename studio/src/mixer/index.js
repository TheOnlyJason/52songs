// The Mixer: a channel for every instrument and one for the whole mix. effects.js: what it does to a song (pure); op.js: the operation for Claude; panel.js, tone.js, work.js: the panel.
import { register } from '../ops.js';
import { EFFECTS } from './effects.js';
import { effect } from './op.js';
import { Mixer } from './panel.js';

export function install(app) {
  register('effect', effect, `effect {tracks (or "mix" for the whole mix), fx: ${EFFECTS.map(e => e.id).join(' | ')} | compressor, amount?: 0..100, set?: {"room size": 70, "time": "1/8 dotted"}, off?: true, remove?: true}: puts an effect on instruments or changes the one they have. off keeps its settings. Amounts: reverb 15-35 is usual, 60 a lot; distortion 20 is warm, 70 rough; width 50 is neutral.`);
  app.shell.desk({ id: 'mixer', name: 'Mixer', order: 30, open: host => new Mixer(host, app) });
}
