// is what Claude is told about the song true, for songs with the new things in them
import { M, ops, digest, prompt, score } from './base.mjs'; import * as X from './songs.mjs';
const show = (name, p) => { console.log(`\n######## ${name}`); console.log(digest.overview(p)); };
const pop = X.whole('pop'); let [p] = X.withLoop(pop, { t: pop.sections[3].t, beats: 16 }); [p] = X.withVoice(p, { t: pop.sections[3].t, dur: 12 });
p = X.need(p, [{ op: 'effect', tracks: 'mix', named: 'old radio' }, { op: 'effect', tracks: 'mix', fx: 'final', amount: 60 }, { op: 'fade', tracks: 'mix', from: 70, to: 80, start: 100, end: 0, stay: true }, { op: 'fade', tracks: 'Bass', from: 1, to: 8, start: 0, end: 100 }, { op: 'fade', tracks: 'Piano', from: 1, to: 8, start: -80, end: 0, what: 'filter' }, { op: 'group', name: 'Band', tracks: 'Piano, Guitar', db: -6 }, { op: 'effect', group: 'Band', fx: 'delay', amount: 30 }, { op: 'move', tracks: 'Melody', knob: 'Shared reverb', every: 4 }, { op: 'mute', tracks: 'Drums: Hat' }, { op: 'level', tracks: 'Drums: Kick', db: 3 }, { op: 'own_channel', drum: 'Drums: Clap' }, { op: 'time_effect', kind: 'tape_stop', bars: '24' }]);
show('pop with everything', p);
