import { S, M, built, starter, typed, hooks, linesOf, nameOf, words } from './lib.mjs';
const sec = await import(`${S}/src/takes/sections.js`), pieces = await import(`${S}/src/takes/pieces.js`);
let p = built('pop'); const H = hooks.hookOf(p), s = p.sections.find(x => x.t === H.spans[0].t), i = p.sections.indexOf(s), a = typed(p, H.track, s); const r = sec.adopt(p, i, a, i, 1); const q = M.prepare(r.project || (Array.isArray(r) ? r[0] : r)); console.log('Chorus 1 taken over from the other version:', words(q, s.t, s.t + s.len));
const h = pieces.hunks(p, a); console.log('pieces:', h.map(x => x.text).join(' | ')); for (const x of h) { const m = M.prepare(pieces.mixed(p, a, new Set([x.id]))); console.log('  without', x.text.slice(0, 60), '->', words(m).slice(0, 120) || 'no words'); }
