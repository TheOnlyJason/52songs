import { w01, M, C, J, again, O, T, L, G, F } from './lib.mjs';
let [p, g] = G.makeGroup(w01, ['drums', 'bass'], 'Rhythm'); const z = p.sections.at(-1); p = L.setLine(p, g, L.lineOut([], z.t, z.t + z.len)); p = L.setLine(p, 'pad', L.lineOut([], z.t, z.t + z.len));
for (const op of [{ op: 'remove_section', section: 'Verse 2' }, { op: 'repeat_section', section: 'Chorus 2' }]) {
  const a = O.apply(p, [op, { op: 'level', tracks: 'Bass', db: -3 }]), q = a.project, l = T.hunks(p, q); console.log(J(op), '\n  pieces:', l.map(h => `[${h.id}] ${h.text}`).join(' | '));
  const bars = l.find(h => h.kind === 'section'), x = T.mixed(p, q, new Set([bars.id])); console.log('  section switched off again: song', x.length, 'beats (before', p.length + ')', '| fade of the pad', J(L.lineOf(x, 'pad')), '| fade of the group', J(L.lineOf(x, g)), '| before', J(L.lineOf(p, g)));
}
