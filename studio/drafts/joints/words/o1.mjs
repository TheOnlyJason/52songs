import { S, M, built, typed, hooks, linesOf, F, words } from './lib.mjs';
const { freeze, thaw } = await import(`${S}/src/steps.js`);
// words with split and held syllables, kept across a reload as steps and as a saved song
const m = new M.Model(); const p0 = built('pop'), H = hooks.hookOf(p0), s = p0.sections.find(x => x.t === H.spans[0].t); m.load(p0);
const T = ['I left the light on in the kitchen for you baby', 'on', 'and every single night I hear the neighbours', 'I hear the same old song']; const all = o => linesOf(o, 0, Infinity, { track: H.track, tune: true }); const at = all(p0).filter(l => l.from >= s.t && l.from < s.t + s.len).map(l => l.from);
at.forEach((t, k) => m.edit(`line ${k}`, p => F.lay(p, all(p).find(l => Math.abs(l.from - t) < 1e-3), T[k]).project)); const line = m.line, back = thaw(JSON.parse(JSON.stringify(freeze(line))), m.project);
const note = p => p.patterns.filter(q => q.track === H.track).map(q => [q.id, q.part, q.notes.map(n => [n.t, n.n, n.l, n.w, n.br, n.sp])]); console.log('steps', line.past.length, back.past.length, 'the same after a reload:', line.past.map((s, i) => JSON.stringify(note(s.project)) === JSON.stringify(note(back.past[i].project))).join());
const saved = M.prepare(M.checked(JSON.parse(JSON.stringify(M.pack(m.project))))); console.log('the saved song:', JSON.stringify(note(saved)) === JSON.stringify(note(m.project)), words(saved, s.t, s.t + s.len));
m.undo(); m.undo(); console.log('two steps back:', words(m.project, s.t, s.t + s.len)); m.redo(); console.log('one forward:', words(m.project, s.t, s.t + s.len));
