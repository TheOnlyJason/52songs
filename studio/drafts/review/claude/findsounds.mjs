// node findsounds.mjs [now|was] : what Claude gets from the tool find_sounds
import { mod, json } from './lib.mjs';
const which = process.argv[2] || 'now', S = await mod(which, 'src/sounds/index.js'), M = await mod(which, 'src/model.js'), { Turn } = await mod(which, 'src/chat/turn.js'); S.load(json(which, 'src/sounds/library.json'));
const one = M.prepare(json(which, 'songs/w01.json')), find = new Turn(one, { sounds: S.find }).tools().find(t => t.name === 'find_sounds');
const wishes = process.argv.slice(3).length ? process.argv.slice(3) : ['dark, gritty 808', 'warm, soft pad', 'soft and warm pad', 'short and punchy kick', 'a bright, wide lead', 'deep, long 808', 'clean, warm electric piano', 'big, wide synth chords', 'dark and moody pad', 'tight, dry snare', 'soft, round bass', 'thin, crisp hi hat', 'drum and bass reese', 'pad: warm, airy', 'lead (bright, wide)', 'kick, deep and long', 'pluck, short, bright', 'bright/short pluck'];
for (const w of wishes) { const r = await find.execute({ text: w }, {}); console.log(`\n"${w}"`); for (const x of r.split('\n').slice(0, 9)) console.log('   ', x.slice(0, 110)); }
