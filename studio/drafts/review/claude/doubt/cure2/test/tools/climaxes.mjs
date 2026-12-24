import { STYLES, build as starter } from '../../src/rack/styles.js';
import { SEEDS } from '../../src/rack/seeds.js';
import { best } from '../../src/arrange/cast.js';
import { plan } from '../../src/arrange/forms.js';

export function climaxes() {
  return STYLES.filter(s => SEEDS[s.id]).flatMap(s => SEEDS[s.id].turns.map((_, turn) => { const p = starter({ style: s.id, turn }), b = best(p), pl = plan(p, { take: [b.from, b.to] }); return { style: s.id, turn, form: pl.form, event: pl.event, hooks: pl.sections.filter(k => k.kind === 'hook').map(k => k.bars), seconds: pl.sections.reduce((n, k) => n + k.bars, 0) * p.bar * 60 / p.bpm }; }));
}
if (process.argv[1]?.endsWith('climaxes.mjs')) {
  const l = climaxes(), count = k => Object.entries(l.reduce((m, s) => ({ ...m, [s[k]]: (m[s[k]] || 0) + 1 }), {})).sort((a, b) => b[1] - a[1]).map(([n, c]) => `${n} ${c}`).join(', ');
  for (const s of l) console.log(`${s.style.padEnd(11)} ${s.turn + 1}  ${s.form.padEnd(9)} ${String(s.event).padEnd(8)} hooks ${s.hooks.join(' ').padEnd(12)} ${s.seconds.toFixed(0)} s`); console.log(`\n${l.length} songs\nclimax: ${count('event')}\nform: ${count('form')}\nhooks: ${count('hooks')}`);
}
