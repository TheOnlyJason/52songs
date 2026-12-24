import * as M from '../model.js';
import { STYLES, build } from '../rack/styles.js';
import { keepGiven } from './names.js';
import { pieceOf } from './bag.js';
import { get, keepKits } from './library.js';

const REAL = 'real live acoustic human drummer recorded band';
/** the drums of the styles, whole: [style, name, what it is called, its drums] */
export const KITS = [
  ['pop', 'Pop kit, live', `${REAL} pop clean tight studio modern`, 'Kick, snare, clap, rim, hat, open hat, tambourine'],
  ['poppunk', 'Rock kit, live', `${REAL} rock punk big loud boomy indie`, 'Kick, snare, hat, crash, high tom, low tom'],
  ['boombap', 'Dusty kit, live', `${REAL} lofi boombap hiphop soul vintage dirty old`, 'Kick, snare, ghost snare, hat, open hat'],
  ['disco', 'Disco kit, live', `${REAL} disco funk dance 70s groove`, 'Kick, snare, clap, hat, open hat, conga'],
  ['rnb', 'Soul kit, live', `${REAL} rnb soul warm round neo`, 'Kick, snap, snare, hat, shaker'],
  ['ballad', 'Soft kit, live', `${REAL} ballad soft gentle quiet slow`, 'Kick, side stick, hat, shaker'],
  ['afro', 'Afro kit, live', `${REAL} afro afrobeats percussion conga latin`, 'Kick, snare rim, snare, shaker, conga low, conga high'],
  ['folk', 'Stomp and claps, live', `${REAL} folk campfire hands foot stomp indie country`, 'Stomp, clap, shaker, wood'],
  ['lofi', 'Tape kit, live', `${REAL} lofi dark tape soft warm chill`, 'Kick, snare, rim, hat, crackle'],
  ['trap', '808 kit', '808 trap drum machine electronic classic hiphop', 'Kick, clap, hat, open hat, rim'],
  ['house', '909 kit', '909 house techno club dance drum machine electronic', 'Kick, clap, open hat, shaker, rim'],
  ['drill', 'Drill kit', 'drill trap hard dark electronic uk', 'Kick, snare, hat, rim, open hat'],
  ['synthwave', 'Gated kit', '80s retro synthwave gated big wide electronic', 'Kick, big snare, hat, open hat, high tom, low tom'],
  ['dnb', 'Drum and bass kit', 'dnb jungle breakbeat fast electronic', 'Kick, snare, ghost snare, hat, ride'],
  ['reggaeton', 'Reggaeton kit', 'reggaeton dembow latin urban electronic', 'Kick, snare, clap, hat, cowbell'],
  ['amapiano', 'Amapiano kit', 'amapiano afro house south africa percussion', 'Kick, shaker, rim, snare, conga'],
];
// Seventeen songs made while the page starts would hold it up: a kit is made when it is heard or used
function whole([style, name, tags, about]) {
  let made = null; const piece = () => { if (!made) { const p = M.prepare(build({ style, week: 'okits0001' })), t = p.tracks.find(t => t.kind === 'drums'), { week: _, ...x } = pieceOf(p, t.id); made = { ...x, song: name, track: { ...x.track, name: 'Drums' } }; } return made; }, one = key => ({ enumerable: true, get: () => piece()[key] });
  return Object.defineProperties({ id: `kit-${style}`, name, kind: 'kit', tags: tags.split(' '), about, whole: true, song: name }, { piece: { enumerable: true, get: piece }, bpm: one('bpm'), scale: one('scale'), samples: one('samples'), voice: { enumerable: true, get: () => piece().track.voices[piece().main] }, f: { enumerable: true, get: () => get('live-pop-kick').f } });
}
keepKits(KITS.map(whole));
keepGiven(STYLES.flatMap(s => (s.parts || []).map(x => x.name)));
