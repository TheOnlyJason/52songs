// The judgement of the Mix Doctor: what was heard -> what is wrong with it, worst first, in words for the person. Pure.
// The limits were set with the two finished songs (nothing to report) and with some sixty faults put into them on purpose (test/doctor-trials.cjs).
import { facts } from '../brain/facts.js';
import { MIDDLES } from './ear.js';
import { inZone, measure, quantile } from './measure.js';

/** a frequency as one says it: 360, 1500 */
export const nice = hz => { const u = hz < 100 ? 1 : hz < 1000 ? 10 : 100; return Math.round(hz / u) * u; };
/** "Drums hiss", "Bass hisses": is the name a plural? */
export const many = name => /[^s'’]s$/i.test(name.trim());
const and = l => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`, one = x => String(Math.round(x * 10) / 10);
/** "the hook should hit hardest", typed by the person or written down by Claude */
export const hardest = notes => (notes || []).some(n => /hook|chorus|drop|refrain/i.test(n.text) && /hard|loud|big|lift|punch|power|hit|stronger|huge/i.test(n.text) && !/\b(not|less|never|softer|quieter|n't)\b/i.test(n.text));
/** the limits; `score` 0 = just at the limit, 1 = clearly wrong */
export const LIMIT = { clash: 13.9, spoilt: 8, margin: -3, clear: 5.8, lift: 1.7, wished: 2.6, lost: 1.3, under: -27, press: 0.15, hard: 0.01, mud: 0.3, mudBody: 3.5, bite: 0.085, air: 0.06, bright: 0.02, rumble: 0.011, lean: 2, wide: 2, boomy: 0.82 };
/** how far past its limit a fix has to bring what it is for */
const SPARE = { lost: 0.5, masked: 0.3 };
const WEIGHT = { limiter: 1, masked: 1, boomy: 0.9, clash: 0.95, lift: 0.9, lopsided: 0.75, hollow: 0.75, mud: 0.7, harsh: 0.7, dull: 0.7, rumble: 0.55, lost: 0.5 };

/** what is wrong, as numbers only: [{id, kind, key: which stretch, score, tracks, hz?, value, ...}]. Cheap: this is what a fix is tried against. strict: the kind that has to be past its limit by a margin, not just at it */
export function weigh(p, heards, notes, strict) {
  const f = facts(p), out = [], add = (kind, key, score, more) => { if (score + (kind === strict ? SPARE[kind] ?? 0.15 : 0) > 0) out.push({ id: [kind, ...(more.tracks || []).slice(0, kind === 'lost' ? 1 : 0)].join(':'), kind, key, score: Math.max(Math.min(score, 3), 0.02), ...more }); }, L = LIMIT, M = heards.map(h => [h, measure(h, p, f)]), role = new Map(f.tracks.map(t => [t.id, t.part]));
  for (const [h, m] of M) {
    const c = m.clash, l = m.lead, t = m.tone, s = m.squeeze, loudest = (zone, but) => { const z = inZone(m, zone).filter(q => q.id !== but); return z.filter((x, i) => !i || x.share > Math.max(0.2, z[0].share * 0.5)).slice(0, 2); };
    if (c && c.free - c.left > L.spoilt) add('clash', h.key, (L.clash - c.left) / 6, { tracks: [c.bass, h.kickOf], hz: c.hz, value: c.left, over: c.over });
    if (l) add('masked', h.key, Math.max((L.margin - l.margin) / 5, (L.clear - l.clear) / 3), { tracks: [l.track, ...l.against.slice(0, 1)], hz: Math.round(MIDDLES[l.at]), value: l.margin, dark: l.dark });
    add('limiter', h.key, Math.max((s.mean - L.press) / 0.7, (s.hard - L.hard) * 15), { tracks: [], value: s.mean, hot: s.hot });
    if (t.around > 0.05 && loudest('mud', l?.track).length) add('mud', h.key, Math.min((t.mudAround - L.mud) / 0.15, (t.mudBody - L.mudBody) / 2), { ...who(loudest('mud', l?.track)), value: t.mudAround });
    add('harsh', h.key, Math.max((t.bite - L.bite) / 0.06, (t.air - L.air) / 0.05), { ...who(loudest(t.bite - L.bite > t.air - L.air ? 'bite' : 'air')), value: t.top, airy: t.air - L.air > t.bite - L.bite });
    add('dull', h.key, (L.bright - t.bright) / 0.015, { tracks: [], value: t.top });
    add('boomy', h.key, (t.rumble + t.low - L.boomy) / 0.1, { ...who(loudest('low')), value: t.rumble + t.low });
    let low = 0; const deep = inZone(m, 'rumble').filter(x => role.get(x.id) !== 'bass'); for (const x of deep) low += x.share; add('rumble', h.key, (low * t.rumble - L.rumble) / 0.02, { ...who(deep.slice(0, 1)), value: low * t.rumble });
    const base = c?.bass ?? f.tracks.find(x => x.part === 'bass')?.id, b = base && m.tracks[base], off = b && !b.silent ? 10 * Math.log10(Math.max(b.left, 1e-12) / Math.max(b.right, 1e-12)) : 0, lean = m.sides.lean;
    add('lopsided', h.key, Math.max((Math.abs(lean) - L.lean) / 3, (Math.abs(off) - 4) / 6), { tracks: leaning(m, lean, f, off, base), value: lean, off });
    add('hollow', h.key, (L.wide - m.sides.wide) / 3, { tracks: Object.entries(m.tracks).filter(([, x]) => !x.silent && x.both < 0).sort((a, b) => a[1].both - b[1].both).slice(0, 2).map(x => x[0]), value: m.sides.wide });
  }
  const [hook, verse] = ['hook', 'verse'].map(k => M.find(([h]) => h.key === k)), kinds = f.sections, real = hook && verse && (kinds[hook[0].i]?.hook || kinds[hook[0].i]?.kind === 'hook') && kinds[verse[0].i]?.kind === 'verse';
  if (real) { const d = hook[1].loud - verse[1].loud, aim = hardest(notes) ? L.wished : L.lift; add('lift', 'hook', (aim - d) / 2, { tracks: [], value: d, aim }); }
  for (const t of f.tracks) {   // heard nowhere, in no stretch in which it plays
    if (t.mute || t.vol === 0) continue; const on = M.map(([, m]) => m.tracks[t.id]).filter(x => x && !x.silent && x.frames > 3); if (!on.length) continue; const best = Math.max(...on.map(x => x.clear)), near = Math.max(...on.map(x => x.under)); add('lost', M.find(([, m]) => m.tracks[t.id] === on[0])[0].key, Math.max((L.lost - best) / L.lost, (L.under - near) / 10), { tracks: [t.id], value: near });
  }
  // the same trouble in both stretches is one; dullness that comes from mud is mud, a drowning low end explains the dullness, too
  const first = new Map(); for (const x of out) { const o = first.get(x.id); if (!o) first.set(x.id, { ...x, keys: [x.key] }); else { o.keys.push(x.key); if (x.score > o.score) first.set(x.id, { ...x, keys: o.keys }); } }
  if (strict !== 'dull' && (first.has('mud') || first.has('boomy'))) first.delete('dull'); return [...first.values()].sort((a, b) => b.score * WEIGHT[b.kind] - a.score * WEIGHT[a.kind]);
}
const who = l => ({ tracks: l.map(x => x.id), hz: l[0]?.hz });
function leaning(m, lean, f, off, base) { if (Math.abs(lean) <= LIMIT.lean && Math.abs(off) > 4) return [base]; const side = Math.sign(lean), l = Object.entries(m.tracks).filter(([, x]) => !x.silent).map(([id, x]) => [id, (x.left - x.right) * side]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]); return l.filter(x => x[1] > (l[0]?.[1] || 0) * 0.15).map(x => x[0]).slice(0, 4); }

/** 'Chorus 1', without what stands in brackets */
export const plainly = name => String(name).replace(/\s*\([^)]*\)/g, '').trim() || name;
const bars = ([a, b]) => a === b ? `bar ${a}` : `bars ${a}–${b}`;
/**
 * The findings, worst first: [{id, kind, title, text, tracks, bars, hz?, weight, score, key, value}]. title: one plain sentence; text: why it matters and where it was measured.
 * notes: the aims and wishes of the Brain
 */
export function examine(p, heards, notes) {
  const f = facts(p), name = id => f.tracks.find(t => t.id === id)?.name ?? id, low = s => s.replace(/^[A-Z](?=[a-z])/, c => c.toLowerCase()), v = (n, more, verb) => many(n) ? more : verb;
  return weigh(p, heards, notes).map(x => {
    const h = heards.find(k => k.key === x.key), at = `Measured in ${plainly(h.name)}, ${bars(h.bars)}`, both = x.keys.length > 1 ? `${at}, and in ${plainly(heards.find(k => k !== h).name)}.` : `${at}.`, [a, b] = x.tracks.map(name), hz = x.hz >= 1000 ? `${one(nice(x.hz) / 1000)} kHz` : `${nice(x.hz)} Hz`;
    const hook = heards.find(k => k.key === 'hook'), verse = heards.find(k => k.key === 'verse'), [title, text] = {
      clash: () => [`${a} and kick clash at ${hz}`, `Both are strongest on the same low note at the same moment, so the kick loses its punch. ${both}`],
      masked: () => [`${a} ${v(a, 'get', 'gets')} lost${b ? ` behind ${low(b)}` : ''}`, `${x.dark < -14 && x.value > LIMIT.margin ? 'It is loud enough but too dark to stand out' : 'It is hard to follow where the ear listens for a voice'}, worst around ${hz}. ${both}`],
      lift: () => [x.value > 0.3 ? `${plainly(hook.name)} is only ${one(x.value)} dB louder than ${plainly(verse.name)}` : x.value > -0.3 ? `${plainly(hook.name)} is no louder than ${plainly(verse.name)}` : `${plainly(hook.name)} is ${one(-x.value)} dB quieter than ${plainly(verse.name)}`, `The hook should hit hardest: 2 to 6 dB above the verse is usual. Measured in ${bars(hook.bars)} and ${bars(verse.bars)}.`],
      lost: () => [`Nobody can hear ${low(a)}`, `Everything else covers it wherever it plays. ${at}.`],
      limiter: () => ['The whole mix is too loud and gets squashed', `The limiter at the end presses it down ${Math.round(x.hot * 100) || 1} % of the time, which takes the punch away and can crackle. ${both}`],
      mud: () => [b ? `${a} and ${low(b)} sound muddy together around ${hz}` : `${a || 'The mix'} ${v(a || '', 'sound', 'sounds')} muddy around ${hz}`, `Too much of the sound sits between 250 and 500 Hz, which hides everything else. ${both}`],
      boomy: () => [`${a} ${v(a, 'drown', 'drowns')} everything else`, `${Math.round(x.value * 100)} % of the sound is below 250 Hz; 45 to 65 % is usual. ${both}`],
      harsh: () => [`${a} ${x.airy ? v(a, 'hiss', 'hisses') : v(a, 'sound sharp', 'sounds sharp')} around ${hz}`, `${Math.round(x.value * 100)} % of the sound is above 2.5 kHz; 3 to 8 % is usual. It gets tiring to listen to. ${both}`],
      dull: () => ['The mix sounds dull', `${x.value < 0.005 ? 'Hardly anything' : `Only ${one(x.value * 100)} %`} of the sound is above 2.5 kHz; 3 to 8 % is usual. ${both}`],
      rumble: () => [`${a} ${v(a, 'rumble', 'rumbles')} below 36 Hz`, `Hardly any loudspeaker plays that, but it takes room from the bass and the kick. ${both}`],
      lopsided: () => Math.abs(x.value) <= LIMIT.lean ? [`${a} ${v(a, 'sit', 'sits')} on the ${x.off > 0 ? 'left' : 'right'}`, `Low sounds belong in the middle, or one loudspeaker does all the work. ${both}`] : [`The mix leans to the ${x.value > 0 ? 'left' : 'right'}`, `That side is ${one(Math.abs(x.value))} dB louder, mostly because of ${and(x.tracks.slice(0, 2).map(id => low(name(id))))}. ${both}`],
      hollow: () => [`${a ? `${a} ${v(a, 'sound', 'sounds')}` : 'The mix sounds'} hollow`, `Its left and right work against each other, so much of it disappears on a phone or in a club. ${both}`],
    }[x.kind](); return { ...x, title, text, bars: x.kind === 'lift' ? hook.bars : h.bars, weight: x.score * WEIGHT[x.kind] };
  });
}
/** the few numbers that show how the mix stands: [{name, value, usual, ok}] */
export function vitals(p, heards) {
  const f = facts(p), named = () => ['hook', 'verse'].every(k => { const s = f.sections[heards.find(h => h.key === k)?.i]; return k === 'hook' ? s?.hook || s?.kind === 'hook' : s?.kind === k; }), M = new Map(heards.map(h => [h.key, measure(h, p, f)])), hook = M.get('hook'), verse = M.get('verse'), out = []; if (!hook) return out; const f1 = x => `${x > 0 ? '+' : x < 0 ? '−' : ''}${one(Math.abs(x))} dB`;
  if (verse && named()) out.push({ id: 'lift', name: 'Hook above the verse', value: f1(hook.loud - verse.loud), usual: '2 to 6 dB', ok: hook.loud - verse.loud >= LIMIT.lift });
  if (hook.lead) out.push({ id: 'lead', name: `${f.tracks.find(t => t.id === hook.lead.track).name} against the rest`, value: f1(hook.lead.margin), usual: '0 to 8 dB', ok: hook.lead.margin >= LIMIT.margin });
  if (hook.clash) out.push({ id: 'kick', name: 'Kick heard through the bass', value: hook.clash.left >= LIMIT.clash ? 'clear' : 'covered', usual: 'clear', ok: hook.clash.left >= LIMIT.clash });
  out.push({ id: 'low', name: 'Low end, below 250 Hz', value: `${Math.round((hook.tone.rumble + hook.tone.low) * 100)} %`, usual: '45 to 65 %', ok: hook.tone.rumble + hook.tone.low < 0.75 }, { id: 'top', name: 'Top, above 2.5 kHz', value: `${one(hook.tone.top * 100)} %`, usual: '3 to 8 %', ok: hook.tone.bright >= LIMIT.bright && hook.tone.top < 0.14 }, { id: 'room', name: 'Limiter at work', value: `${Math.round(hook.squeeze.hot * 100)} % of the time`, usual: 'hardly ever', ok: hook.squeeze.mean <= LIMIT.press }); return out;
}
export { quantile };
