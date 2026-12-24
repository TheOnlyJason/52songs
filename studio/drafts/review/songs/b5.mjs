// The Arranger's panel opens with a plan; then somebody presses "Length of the song: more" (or less) once, or chooses another "Once in the song". The same calls as panel.js makes (start, again, to).
import { tree } from './lib.mjs'; import { written, loops } from './b2.mjs';
const clock = s => `${Math.floor(Math.round(s) / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}`, T2 = {}; for (const w of ['before', 'tree']) { T2[w] = await tree(w); T2[w].L = await loops(T2[w], w); }
const songs = T => [...T.styles.STYLES.filter(s => T.seeds.SEEDS[s.id]).flatMap(s => [0, 1, 2].map(turn => [`${s.id} ${turn}`, T.M.prepare(T.styles.build({ style: s.id, turn, week: 'owhole001' }))])), ...[[4, 100], [4, 80], [4, 130], [3, 120]].flatMap(([bar, bpm]) => [4, 8].map(n => [`own loop ${n} bars ${bar}/4 ${bpm}`, written(T.L, n, bar, bpm)]))];
for (const w of ['before', 'tree']) {
  const T = T2[w], { forms } = T; let longer = 0, shorter = 0, other = 0, n = 0; const show = [];
  for (const [name, p] of songs(T)) {
    n++; const b = T.cast.best(p), take = [b.from, b.to], one = forms.plan(p, { take }), secs = forms.secondsOf(p, one), form = forms.FORMS.find(f => f.id === one.form), press = d => { const by = secs < 75 ? 5 : 15, seconds = Math.min(Math.max(Math.round((one.seconds ?? secs) / by) * by + d * by, 10), 420); return forms.plan(p, { take, form, seconds }); }, more = forms.secondsOf(p, press(1)), less = forms.secondsOf(p, press(-1));
    const ev = forms.plan(p, { take, form, seconds: one.seconds, event: one.event }), sizes = l => l.sections.map(s => `${s.name} ${s.bars}`).join(', ');
    if (more < secs - 1) { longer++; show.push(`${name}: opens at ${clock(secs)}, "more" gives ${clock(more)}`); } if (less > secs + 1) shorter++; if (sizes(ev) !== sizes(one)) { other++; if (name.startsWith('own') && w === 'tree') show.push(`${name}: the same event chosen again: ${sizes(one)}\n      -> ${sizes(ev)}`); }
  }
  console.log(`\n== ${w}: of ${n} songs, "more" makes ${longer} shorter, "less" makes ${shorter} longer; choosing the event that is there already changes the sections of ${other}`); console.log(show.slice(0, 60).map(x => '  ' + x).join('\n'));
}
