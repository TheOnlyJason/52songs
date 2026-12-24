import fs from 'node:fs';
export const ROOT = '/tmp/claude-0/s/704629355729/scratchpad/online/studio', S = `${ROOT}/src`;
export const M = await import(`${S}/model.js`), C = await import(`${S}/compile.js`), O = await import(`${S}/ops.js`), F = await import(`${S}/mixer/effects.js`), K = await import(`${S}/mixer/knobs.js`), L = await import(`${S}/mixer/lines.js`), G = await import(`${S}/mixer/groups.js`);
export const R = await import(`${S}/rack/steps.js`), D = await import(`${S}/rack/detail.js`), ST = await import(`${S}/rack/styles.js`), B = await import(`${S}/sounds/bag.js`), SO = await import(`${S}/sounds/index.js`), SH = await import(`${S}/sounds/shape.js`), LIB = await import(`${S}/sounds/library.js`);
export const X = await import(`${S}/times.js`), SC = await import(`${S}/score.js`), W = await import(`${S}/words/fit.js`), T = await import(`${S}/takes/diff.js`), TS = await import(`${S}/takes/sections.js`), KE = await import(`${S}/takes/keep.js`), LF = await import(`${S}/loop/follow.js`), AP = await import(`${S}/mixer/apart.js`);
export const AB = await import(`${S}/arrange/build.js`), AF = await import(`${S}/arrange/forms.js`), AT = await import(`${S}/arrange/three.js`), AC = await import(`${S}/arrange/cast.js`), AG = await import(`${S}/arrange/again.js`);
export const MIDI = await import(`${S}/export/midi.js`), SP = await import(`${S}/export/sonicpi.js`), LO = await import(`${S}/export/leftout.js`);
export const OP = await import(`${S}/mixer/op.js`), FA = await import(`${S}/brain/facts.js`), CO = await import(`${S}/brain/corrections.js`);
export const file = f => JSON.parse(fs.readFileSync(`${ROOT}/${f}`));
SO.load(file('src/sounds/library.json'));
const SW = await import(`${S}/words/sound.js`); try { SW.learn(fs.readFileSync(`${S}/words/table.txt`, 'utf8')); } catch {}
O.register('effect', OP.effect, 'effect {tracks, group, fx, amount?, set?, off?, remove?, named?}'); O.register('move', OP.move, 'move {tracks, group, knob, from, to, start, end, stay?, every, by, form, follow, ms, remove}');
export const song = w => M.prepare(M.checked(file(`songs/w${w}.json`)));
export const w01 = song('01'), w12 = song('12');
export const J = JSON.stringify, disk = p => JSON.parse(JSON.stringify(M.pack(p))), again = p => M.prepare(M.checked(disk(p)));
export const track = (p, id) => M.index(p).tracks.get(id);
// what is heard, as one text: every note with its place, sound and way; without ids
export const heardText = p => C.compile(p).notes.map(n => `${n.t.toFixed(3)}|${n.track}|${n.n}|${J(n.layers)}|${typeof n.unit}`).sort();
export const deepFreeze = o => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); Object.values(o).forEach(deepFreeze); } return o; };
export const diffKeys = (a, b, path = '') => { if (Object.is(a, b)) return []; if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return [`${path}: ${J(a)?.slice(0, 80)} -> ${J(b)?.slice(0, 80)}`]; const out = []; for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { out.push(...diffKeys(a[k], b[k], `${path}.${k}`)); if (out.length > 12) break; } return out; };
