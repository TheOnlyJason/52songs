export const LONGEST = 7 * 60;
const number = (x, a = -1e6, b = 1e6) => typeof x === 'number' && x >= a && x <= b, plain = o => o !== null && typeof o === 'object' && !Array.isArray(o), toned = o => plain(o) && plain(o.tone) && ['rumble', 'low', 'mud', 'warm', 'body', 'bite', 'air', 'top', 'bright'].every(z => number(o.tone[z])) && Array.isArray(o.bands) && o.bands.length === 39 && o.bands.every(x => number(x)) && number(o.wide);
const THIRD = 0.02, is = (f, x) => Math.abs(f / x - 1) < THIRD;
/** The tempos the person can choose instead: at these the bar lines stay bar lines. In three, a slow beat holds three quick ones (6/8), so the third comes first. */
export const choices = g => (g.bar === 2 ? [g.bpm * 3] : [...(g.bar === 3 ? [g.bpm / 3] : []), ...g.others.filter(b => is(b / g.bpm, 2) || is(b / g.bpm, 0.5))]).filter(b => b >= 30 && b <= 300).map(b => Math.round(b * 100) / 100);
/** The same measurements, counted at another of these tempos. */
export function retimed(g, bpm) {
  const f = bpm / g.bpm, half = f < 1, bar = is(f, 3) ? 3 : is(f, 1 / 3) ? 2 : g.bar, last = g.curve.length, start = at => half ? Math.floor((at - 1) / 2) + 1 : (at - 1) * 2 + 1, curve = half ? Array.from({ length: Math.ceil(last / 2) }, (_, i) => { const l = g.curve.slice(2 * i, 2 * i + 2); return Math.round(Math.sqrt(l.reduce((a, x) => a + x * x, 0) / l.length) * 100) / 100; }) : g.curve.flatMap(x => [x, x]);
  const sections = g.sections.map((s, i) => ({ ...s, at: start(s.at), bars: (g.sections[i + 1] ? start(g.sections[i + 1].at) : curve.length + 1) - start(s.at) })).filter(s => s.bars > 0), per = x => Math.round(x / f * 10) / 10;
  return { ...g, bpm, bar, others: [g.bpm, ...g.others.filter(b => Math.abs(b / bpm - 1) > 0.02)].slice(0, 3), curve, sections, drums: { ...g.drums, busy: per(g.drums.busy), low: per(g.drums.low), swing: null } };
}
export const rekeyed = (g, key) => ({ ...g, key, keySure: 1, keyOther: null });
/** Sections that sound alike are named together. A song has one hook: the one the studio had guessed gives way, and what is told about the hook is that of the new one. */
export function renamed(g, i, kind) {
  const { same } = g.sections[i], sections = g.sections.map(s => s.same === same ? { ...s, kind, sure: 1, by: 'you' } : kind === 'hook' && s.kind === 'hook' && !s.by ? { ...s, kind: 'other', sure: 0 } : s), hooks = sections.filter(s => s.kind === 'hook'), best = (hooks.length ? hooks : sections).map(s => g.sounds?.[s.same]).filter(Boolean).sort((a, b) => b.loud - a.loud)[0];
  return { ...g, sections, hook: best ? { loud: best.loud, tone: best.tone, bands: best.bands, wide: best.wide } : g.hook };
}

const known = new WeakMap();
/** A project may come from another device or an older page: what is damaged counts as no guide, so that no tool has to look. */
export function guideOf(p) {
  const g = p?.brain?.guide; if (!plain(g)) return null; if (known.has(g)) return known.get(g);
  const sound = g.v === 1 && typeof g.name === 'string' && ['seconds', 'loud', 'peak', 'range', 'first', 'bar', 'steady', 'bpmSure', 'keySure'].every(k => number(g[k])) && (g.bpm === null || number(g.bpm, 20, 400)) && [g.key, g.keyOther ?? null].every(k => k === null || typeof k === 'string' && /^[A-G][#b]? \S/.test(k)) && Array.isArray(g.others) && g.others.every(x => number(x, 20, 500)) && toned(g) && toned(g.hook) && number(g.hook.loud) && plain(g.drums) && ['busy', 'low', 'sure'].every(k => number(g.drums[k])) && (g.drums.swing === null || number(g.drums.swing)) && (g.sounds === undefined || plain(g.sounds) && Object.values(g.sounds).every(s => toned(s) && number(s.loud))) && Array.isArray(g.curve) && g.curve.length > 0 && g.curve.every(x => number(x)) && Array.isArray(g.sections) && g.sections.length > 0 && g.sections.every(s => plain(s) && typeof s.kind === 'string' && ['from', 'to', 'at', 'bars', 'energy', 'loud', 'same', 'sure'].every(k => number(s[k])));
  known.set(g, sound ? g : null); return known.get(g);
}
