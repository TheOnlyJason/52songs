import { M, built, sects } from './lib.mjs';
const p = built('pop'), at = [96, 128], i = n => p.sections.findIndex(s => s.name === n), say = (n, q) => { const r = M.follow(p, M.prepare(q), at); console.log(n, '-> follow() gives', r ? `bars ${r[0] / 4 + 1}-${r[1] / 4}` : r, '| the clip stays at bars 25-32'); };
say('Verse 1 copied', M.repeatSection(p, i('Verse 1'))); say('Pre-Chorus 1 removed', M.removeSection(p, i('Pre-Chorus 1'))); say('Chorus 1 moved earlier', M.moveSection(p, i('Chorus 1'), -1)); say('Chorus 1 removed', M.removeSection(p, i('Chorus 1')));
