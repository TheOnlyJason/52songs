import { S, M, build, STYLES, apply, linesOf, sounding, F, nextSteps, hooks, show, sects, nameOf } from './lib-try.mjs';
const T = ['I left the light on', 'in case you came back home', 'and every single night', 'I hear the same old song', 'so call me when you can', 'I will be right here', 'waiting by the door', 'until the morning comes'];
const style = process.argv[2] || 'pop';
let p = M.prepare(build({ style, week: 'o1234567', title: 'Roof' })); p = M.prepare(nextSteps(p).find(s => s.id === 'song').make(0).project);
const H = hooks.hookOf(p); const all = (o, tr = H.track) => linesOf(o, 0, Infinity, { track: tr, tune: true });
let q = p, n = 0; for (const l of all(p).filter(l => /hook|chorus/i.test(nameOf(p, l)))) { const now = all(q).find(x => Math.abs(x.from - l.from) < 1e-3); if (now.text) continue; q = F.lay(q, now, T[n++ % T.length]).project; } q = M.prepare(q);
const words = o => linesOf(o).map(l => `${nameOf(o, l)}: ${l.text}`);
console.log('before', words(q).length, 'lines with words in hooks', H.spans.map(s => s.name).join(', '));
const l5 = hooks.five(q, hooks.hookOf(q)); for (const c of l5) console.log(c.title, '->', words(M.prepare(c.project)).length, 'lines with words left', words(M.prepare(c.project)).filter(x => /^(Chorus|Hook)/.test(x)).join(' | ').slice(0, 330));
