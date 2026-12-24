// node clip-choose.mjs: which stretch and which first line the clip takes, today and before today, for songs that were renamed or re-kinded
import { SRC, SONGS } from './node-page.mjs'; import fs from 'node:fs';
const OLD = SRC.replace('/tree/', '/before/'), json = f => JSON.parse(fs.readFileSync(f));
const load = async S => ({ M: await import(S + 'model.js'), T: await import(S + 'clip/stretch.js'), Y: await import(S + 'clip/say.js'), C: await import(S + 'clip/scene.js'), F: await import(S + 'brain/facts.js') }); const N = await load(SRC), O = await load(OLD);
const show = (label, p) => { for (const [k, m] of [['before', O], ['today ', N]]) { try { const w = m.T.choose(p, m.F.facts(p)), first = m.Y.before(p, w.from); console.log(`${label.padEnd(34)} ${k} ${w.name} bars ${w.from / p.bar + 1}-${w.to / p.bar}, line before: "${first}"`); } catch (e) { console.log(`${label} ${k} THROWS ${e.stack.split('\n').slice(0, 2).join(' | ')}`); } } };
for (const w of ['w01', 'w12']) { const p = N.M.prepare(json(`${SONGS}${w}.json`)); console.log(w, p.sections.map(s => `${s.name}${s.hook ? ' *' : ''}@${s.t / p.bar + 1}+${s.len / p.bar}`).join(' | ')); show(w, p);
  p.sections.forEach((s, i) => { const kinds = { [`${s.i}/${s.k || 0}`]: 'hook' }; show(`${w} ${s.name} is the chorus`, { ...p, brain: { kinds } }); }); }
