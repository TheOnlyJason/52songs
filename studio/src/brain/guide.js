export const LONGEST = 7 * 60;
const number = (x, a = -1e6, b = 1e6) => typeof x === 'number' && x >= a && x <= b, plain = o => o !== null && typeof o === 'object' && !Array.isArray(o), toned = o => plain(o) && plain(o.tone) && ['rumble', 'low', 'mud', 'warm', 'body', 'bite', 'air', 'top', 'bright'].every(z => number(o.tone[z])) && Array.isArray(o.bands) && o.bands.length === 39 && o.bands.every(x => number(x)) && number(o.wide);
const known = new WeakMap();
/** A project may come from another device or an older page: what is damaged counts as no guide, so that no tool has to look. */
export function guideOf(p) {
  const g = p?.brain?.guide; if (!plain(g)) return null; if (known.has(g)) return known.get(g);
  const sound = g.v === 1 && typeof g.name === 'string' && ['seconds', 'loud', 'peak', 'range', 'first', 'bar', 'steady', 'bpmSure', 'keySure'].every(k => number(g[k])) && (g.bpm === null || number(g.bpm, 20, 400)) && (g.key === null || /^[A-G][#b]? \S/.test(g.key)) && Array.isArray(g.others) && toned(g) && toned(g.hook) && number(g.hook.loud) && plain(g.drums) && ['busy', 'low', 'sure'].every(k => number(g.drums[k])) && (g.drums.swing === null || number(g.drums.swing)) && Array.isArray(g.curve) && g.curve.length > 0 && g.curve.every(x => number(x)) && Array.isArray(g.sections) && g.sections.length > 0 && g.sections.every(s => plain(s) && typeof s.kind === 'string' && ['from', 'to', 'at', 'bars', 'energy', 'loud', 'same', 'sure'].every(k => number(s[k])));
  known.set(g, sound ? g : null); return known.get(g);
}
