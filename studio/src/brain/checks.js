// What a listener would hear as a mistake: a note that rubs against its chord, two basses at once, notes from another key. Pure; quiet on songs that are right.
import { round } from '../model.js';
import { barList, sounding } from '../score.js';
import { facts } from './facts.js';
import { chordAt } from './harmony.js';
import { parseKey, spell } from './keys.js';

const EPS = 1e-4, mod = (a, n) => ((a % n) + n) % n, known = new WeakMap(), TUNE = new Set(['vocal', 'lead', 'backing']), BACK = new Set(['keys', 'chords', 'pad', 'arp', 'bass']);
const oct = (n, key) => { const name = spell(n, key), b = name.length > 1 ? name[1] === '#' ? 1 : -1 : 0; return `${name}${Math.floor((Math.round(n) - b) / 12) - 1}`; };

/**
 * [{kind: 'rub' | 'bass' | 'layers' | 'key', bar, bars, at, len, tracks: [ids], notes: [names], text, weight 0..1}], worst first; the same mistake in several bars is told once.
 * spans: [[from, to]] in beats: only what begins there. rub: a tune against its chord; bass: two low notes at once; layers: two instruments of the backing against each other; key: a note from another key that leads nowhere.
 */
export function checks(p, spans = null) {
  const all = known.get(p) || known.set(p, look(p)).get(p); if (!spans) return all.map(gather); return all.map(g => ({ ...g, hits: g.hits.filter(h => spans.some(([a, z]) => h.at >= a - EPS && h.at < z - EPS)) })).filter(g => g.hits.length).map(gather);
}
const gather = g => { const { hits, say, ...rest } = g, bars = [...new Set(hits.map(h => h.bar))].sort((a, b) => a - b), where = `bar${bars.length > 1 ? 's' : ''} ${barList(bars).replace(/,/g, ', ')}`; return { ...rest, bar: bars[0], bars, at: hits[0].at, len: hits[0].len, text: say(where) }; };

/** the same note struck again and again counts as one that is held */
function runsOf(notes) {
  const last = new Map(), out = []; for (const s of notes) { const k = `${s.id}|${s.n}`, r = last.get(k); if (r && s.t - r.z < 0.45 && s.t - r.s < 1.05) { r.z = Math.max(r.z, s.z); r.s = s.t; } else { const n = { ...s, s: s.t }; last.set(k, n); out.push(n); } } return out;
}

function look(p) {
  const f = facts(p), found = new Map(), name = id => f.tracks.find(t => t.id === id).name, solo = f.tracks.some(t => t.solo), play = f.tracks.filter(t => t.kind === 'notes' && !t.mute && (!solo || t.solo)), notes = new Map(play.map(t => [t.id, sounding(p, t.id).map(s => ({ t: s.t, z: s.t + Math.min(s.m.l, s.c.t + s.c.len - s.t), n: Math.round(s.n), v: (s.m.v ?? 1) * (s.c.g ?? 1), w: s.m.w })).filter(s => s.v > 0.1)]));
  const songKey = parseKey(p.key), keys = f.sections.map(s => ({ from: s.from, to: s.to, key: s.key ? parseKey(s.key) : songKey })), keyAt = t => keys.find(k => t >= k.from - EPS && t < k.to - EPS)?.key || songKey, sure = !f.heard || f.heard.agrees;
  const add = (kind, id, tracks, names, at, len, weight, say) => { const k = `${kind}|${id}`; if (!found.has(k)) found.set(k, { kind, tracks, notes: names, weight, say, hits: [] }); const g = found.get(k); g.hits.push({ at: round(at), len: round(len), bar: Math.floor(at / p.bar + EPS) + 1 }); g.weight = Math.max(g.weight, weight); };
  const strong = t => { const x = mod(t + 0.03, p.bar) - 0.03, half = p.bar / 2; return Math.abs(x) < 0.04 || (p.bar >= 3.5 && Math.abs(x - half) < 0.04); };
  // what the backing holds at a moment
  const back = play.filter(t => BACK.has(t.part) || (t.part === 'backing' && t.poly >= 1.5)).flatMap(t => notes.get(t.id).map(s => ({ ...s, id: t.id, part: t.part }))).sort((a, b) => a.t - b.t), longest = back.reduce((m, s) => Math.max(m, s.z - s.t), 0);
  const holding = (a, z, fn) => { let lo = 0, hi = back.length; while (lo < hi) { const m = (lo + hi) >> 1; if (back[m].t < a - longest) lo = m + 1; else hi = m; } for (let i = lo; i < back.length && back[i].t < z; i++) if (back[i].z > a + 0.05) fn(back[i], Math.min(z, back[i].z) - Math.max(a, back[i].t)); };

  for (const t of play) {
    const l = notes.get(t.id), tune = TUNE.has(t.part) && t.poly < 1.5; if (!tune) continue;
    for (let i = 0; i < l.length; i++) {
      const s = l[i], len = s.z - s.t, pc = mod(s.n, 12), next = l[i + 1], before = l[i - 1], c = chordAt(p, s.t + 0.06), key = keyAt(s.t); if (!c?.name || c.sure < 0.45) continue; if (c.full.has(pc) || pc === c.bass) continue;
      const leads = next && next.t - s.z < 0.6 && Math.abs(next.n - s.n) <= 2 && Math.abs(next.n - s.n) > 0, comes = before && s.t - before.z < 0.6 && Math.abs(before.n - s.n) <= 2, heavy = strong(s.t) && len >= 0.45, long = len >= 1.4; if (!heavy && !long) continue;
      let rub = null; holding(s.t, s.z, (b, d) => { if (b.t < c.at - 0.06 && b.z - c.at < 2) return; if (b.part === 'bass' && !c.pcs.has(mod(b.n, 12))) return; const x = mod(b.n - s.n, 12); if ((x === 1 || x === 11) && d >= Math.min(0.4, len * 0.6) && c.full.has(mod(b.n, 12)) && (!rub || d > rub.d)) rub = { n: b.n, d, id: b.id, x }; });
      const home = key.pcs.has(pc), blue = !home && key.pcs.has((key.tonic + 4) % 12) && [3, 10].includes(mod(pc - key.tonic, 12)) && l.filter(o => mod(o.n, 12) === pc).length > 2, soft = leads && len <= (home ? 1.05 : heavy ? 0.3 : 0.55); if (blue && len < 2) continue; if (rub && !soft && !(home && leads && comes) && !(home && rub.x === 1 && c.root === mod(pc + 1, 12) && len < 1.4)) {
        const tone = spell(pc, key), against = spell(rub.n, key), w = Math.min((home ? 0.45 : 0.75) + (heavy ? 0.1 : 0) + Math.min(rub.d, 3) * 0.07, 1); add('rub', `${t.id}|${pc}|${c.name}`, [t.id, rub.id], [oct(s.n, key), oct(rub.n, key)], s.t, len, w, where => `${t.name} has ${tone} over ${c.name} in ${where}: it rubs against the ${against} of ${name(rub.id)}`); continue;
      }
      if (sure && !home && !(leads && comes && !heavy) && !soft) add('key', `${t.id}|${pc}`, [t.id], [oct(s.n, key)], s.t, len, long || heavy ? 0.5 : 0.35, where => `${t.name} has ${spell(pc, key)} in ${where}, which is not in ${p.key}`);
    }
  }
  // a bass beside the chord that everybody else plays
  const deep = f.tracks.find(t => t.part === 'bass' && notes.get(t.id)?.length); if (deep) for (const c of f.chords) { if (!c.name || c.by || c.bass === c.root || c.pcs.has(c.bass) || c.len < 0.9 || ![1, 11].some(d => c.pcs.has((c.bass + d) % 12))) continue; const key = keyAt(c.at), s = notes.get(deep.id).find(o => o.t < c.at + c.len && o.z > c.at && mod(o.n, 12) === c.bass); if (!s || (key.pcs.has(c.bass) && ![1, 11].includes(mod(c.bass - c.root, 12)))) continue;
    const top = c.name.split('/')[0]; add('rub', `${deep.id}|${c.bass}|${top}`, [deep.id], [oct(s.n, key)], c.at, c.len, 0.85, where => `${deep.name} plays ${spell(c.bass, key)} while the others hold ${top} in ${where}`); }
  // two low notes at once
  const low = back.filter(s => s.part === 'bass' && s.n < 55); for (let i = 0; i < low.length; i++) for (let k = i + 1; k < low.length && low[k].t < low[i].z - 0.2; k++) {
    const a = low[i], b = low[k], x = mod(a.n - b.n, 12), d = Math.min(a.z, b.z) - b.t; if (!x || d < 0.3 || (a.id === b.id && d < (a.z - a.t) * 0.4)) continue; const key = keyAt(b.t), same = a.id === b.id;
    add('bass', [a.id, b.id].sort().join(), same ? [a.id] : [a.id, b.id], [oct(a.n, key), oct(b.n, key)], b.t, d, Math.min(0.55 + d * 0.1 + (x === 1 || x === 11 ? 0.2 : 0), 1), where => same ? `${name(a.id)} plays two different low notes at once in ${where}` : `${name(a.id)} and ${name(b.id)} play different low notes at once in ${where}`);
  }
  // two instruments of the backing against each other
  const runs = runsOf(back); for (let i = 0; i < runs.length; i++) { const a = runs[i]; if (a.z - a.t < 0.7) continue; for (let k = i + 1; k < runs.length && runs[k].t < a.z - 0.6; k++) {
    const b = runs[k], x = Math.abs(a.n - b.n); if (x % 12 !== 1 || x > 25 || a.id === b.id) continue; const d = Math.min(a.z, b.z) - b.t; if (d < 0.7 || (d < 1.6 && a.t < b.t - 0.5)) continue; const c = chordAt(p, b.t + 0.06); if (c && a.t < c.at - 0.06 && a.z - c.at < 2) continue; const pa = mod(a.n, 12), pb = mod(b.n, 12); if (!c?.name || (c.full.has(pa) && c.full.has(pb))) continue; const key = keyAt(b.t);
    add('layers', [[a.id, pa], [b.id, pb]].map(String).sort().join('|'), [a.id, b.id], [oct(a.n, key), oct(b.n, key)], b.t, d, Math.min(0.55 + d * 0.08, 1), where => `${name(a.id)} (${spell(pa, key)}) and ${name(b.id)} (${spell(pb, key)}) rub against each other in ${where}`);
  } }
  // a held note of the backing that belongs neither to the key nor to any other moment of the song
  if (sure) { const often = new Float64Array(12); let sum = 0; for (const s of back) { const d = Math.min(s.z - s.t, p.bar); often[mod(s.n, 12)] += d; sum += d; } for (const s of back) { const pc = mod(s.n, 12), key = keyAt(s.t); if (key.pcs.has(pc) || s.z - s.t < 0.7 || often[pc] > sum * 0.012 || often[pc] > p.bar * 2.5) continue; const c = chordAt(p, s.t + 0.06), odd = !c?.name || c.sure < 0.8 || !c.pcs.has(pc); if (odd) add('key', `${s.id}|${pc}`, [s.id], [oct(s.n, key)], s.t, s.z - s.t, 0.45, where => `${name(s.id)} has ${spell(pc, key)} in ${where} and nowhere else; it is not in ${p.key}`); } }
  return [...found.values()].sort((a, b) => b.weight - a.weight || b.hits.length - a.hits.length);
}
