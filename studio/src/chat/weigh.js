import { db, power } from '../dsp.js';
import { index } from '../model.js';
import { sounding } from '../score.js';
import { measure } from './listen.js';

// what answers in gaps or lies behind the others is that quiet in songs that are fine (measured by Mix Doctor in 12 styles)
const CORE = new Set(['drums', 'bass', 'vocal', 'lead']), SECS = 9, TUNE = new Set(['vocal', 'lead']), r = x => (Math.round(x * 10) / 10).toString(), signed = x => `${x > 0 ? '+' : ''}${r(x)}`;
// what sounds different without a note being different
const HEARD = t => JSON.stringify([t.vol, t.pan, t.mute, t.strip, t.rack, t.duck, t.lines, t.moves, t.fx, t.voices, t.tr, t.send]);
/** How much of what sounds where an instrument lives is its own, in dB. A shaker has a hundredth of a kick's energy and is heard all the same: nobody else is up there */
const share = (m, t) => { const at = b => m.tracks.reduce((n, o) => n + o.sum * o.share[b], 0); return db(t.share.reduce((n, x, b) => n + (x ? x / 100 * t.sum * x / at(b) : 0), 0)); };
const line = (p, id, s) => sounding(p, id, s.from, s.to).map(h => `${h.t.toFixed(2)} ${h.row ?? h.n} ${h.m.l} ${h.m.v ?? 1} ${h.c.g ?? 1}`).join();

/** One stretch in a hook and one outside, where something was changed, with the tune and as many instruments as there are: what is too much for the one is often too little for the other */
export function stretches(p, spans) {
  const most = Math.max(Math.floor(SECS * p.bpm / 60 / p.bar), 1) * p.bar, l = p.sections.flatMap(s => spans.filter(x => x.from < s.t + s.len - 0.01 && x.to > s.t + 0.01).slice(0, 1).map(x => { const from = Math.max(x.from, s.t); return { from, to: Math.min(from + most, s.t + s.len, Math.max(x.to, from + p.bar)), name: s.name, hook: Boolean(s.hook) }; }));
  const full = s => p.tracks.filter(t => t.role !== 'fx' && !t.mute && sounding(p, t.id, s.from, s.to).length).length + (p.tracks.some(t => TUNE.has(t.role) && sounding(p, t.id, s.from, s.to).length) ? 100 : 0) - (/intro|outro/i.test(s.name) ? 50 : 0), best = m => m.reduce((a, s) => !a || full(s) > full(a) ? s : a, null);
  return [best(l.filter(s => s.hook)), best(l.filter(s => !s.hook))].filter(Boolean);
}
const barsOf = (p, s) => `${s.name} (bars ${Math.round(s.from / p.bar) + 1}-${Math.round(s.to / p.bar)})`;

/**
 * What a change did to the balance: [{text, plain, heavy}]. text is for Claude, plain for the person, heavy: worth another round.
 * a null: the bars are no longer where they were, so there is nothing to lay beside each other.
 */
export async function weigh(a, b, spans, { render, signal, meant = new Set() }) {
  const out = new Map(), was = a && index(a);
  for (const s of stretches(b, spans)) {
    const add = (key, e) => { if (!out.has(key)) out.set(key, { ...e, in: s.name }); };
    const ask = { from: s.from, to: s.to, tail: 0, signal }, [parts, old_] = await Promise.all([render(b, ask), a && render(a, ask)]), now = await measure(b, parts), before = a ? await measure(a, old_) : null, at = barsOf(b, s), of = (m, id) => m?.tracks.find(t => t.id === id);
    if (before && Math.abs(now.all - before.all) >= 2 && !meant.has('*')) { const d = now.all - before.all; add('all', { text: `The whole is ${r(Math.abs(d))} dB ${d > 0 ? 'louder' : 'quieter'} than before in ${at}`, plain: `everything ${d > 0 ? 'louder' : 'quieter'}` }); }
    if (before && Math.abs(now.share[0] - before.share[0]) >= 12) add('low', { text: `Below 120 Hz: ${before.share[0]} % of the energy before, ${now.share[0]} % now, in ${at}`, plain: `${now.share[0] > before.share[0] ? 'more' : 'less'} deep bass` });
    for (const t of b.tracks) {
      const m = of(now, t.id), o = of(before, t.id), old = was?.tracks.get(t.id), fresh = Boolean(a) && !old, notes = Boolean(old) && line(a, t.id, s) !== line(b, t.id, s); if (!m) continue;
      // when the others leave, the tune is alone because somebody wanted it so: too loud is only one that got louder itself
      if (TUNE.has(t.role) && o?.over !== undefined && m.over !== undefined && Math.abs(m.over - o.over) >= 2 && !meant.has(t.id)) { const far = m.over > 9 && m.level - o.level >= 2 || m.over < -4; if (far) add(`tune ${t.id}`, { text: `${t.name}: ${signed(m.over)} dB against all others in ${at}, ${signed(o.over)} before (a tune is clear at -3 to +6)`, plain: `${t.name} ${m.over > 0 ? 'far in front of the others' : 'covered by the others'}`, heavy: true }); }
      if (fresh) { const weak = t.role !== 'fx' && m.rel < -14 && share(now, m) < -12, back = !CORE.has(t.role) && m.rel > -20; add(`new ${t.id}`, { text: `${t.name}: ${r(m.rel)} dB against all together in ${at}${weak ? back ? ': in the background, not big' : ': hardly to be heard' : ''}`, plain: weak ? `${t.name} ${back ? 'only in the background' : 'very quiet'}` : '', heavy: weak && !back }); }
      else if (o && t.role !== 'fx' && Math.abs(m.level - o.level) >= 3 && !meant.has(t.id) && (notes || HEARD(old) !== HEARD(t))) add(`level ${t.id}`, { text: `${t.name}: ${r(Math.abs(m.level - o.level))} dB ${m.level > o.level ? 'louder' : 'quieter'} than before in ${at}`, plain: `${t.name} ${m.level > o.level ? 'louder' : 'quieter'}` });
      if ((notes || fresh) && t.role !== 'fx') { const l = silent(b, t, s, parts, now.all); if (l.length) add(`faint ${t.id}`, { text: `What ${t.name} plays in ${l.length > 1 ? 'bars' : 'bar'} ${l.join(', ')} is more than 30 dB under the rest: nobody will hear it. Louder, or leave it out`, plain: `${t.name} too quiet to be heard in ${l.length > 1 ? 'bars' : 'bar'} ${l.join(', ')}`, heavy: true }); }
    }
  }
  return [...out].map(([key, e]) => ({ key, ...e }));
}
/** Bars whose hits or notes drown. Against the other instruments, not the mix: that has been through the effects and the level of the whole song. */
function silent(p, t, s, parts, all) {
  const n = p.bar * 60 / p.bpm * parts.rate, loud = (id, k) => { const [l, x] = parts.tracks[id], from = Math.round(k * n), to = Math.min(Math.round((k + 1) * n), l.length); return power(l, from, to) + power(x, from, to); }, out = [];
  for (let k = 0; k * p.bar < s.to - s.from - 0.01; k++) { const from = s.from + k * p.bar; if (!sounding(p, t.id, from, from + p.bar).some(h => h.t >= from - 0.01)) continue; let rest = 0; for (const id in parts.tracks) if (id !== t.id) rest += loud(id, k); if (db(rest) > all - 20 && db(loud(t.id, k)) < db(rest) - 30) out.push(Math.round(from / p.bar) + 1); } return out;
}
export function heardIn(found) { const by = new Map(); for (const e of found) if (e.plain) by.set(e.in, [...(by.get(e.in) || []), e.plain]); return [...by].map(([at, l]) => `Measured in ${at}: ${l.join(', ')}.`); }
