import { emptySong, prepare } from '../model.js';
import { keyName } from './ear.js';
import { BAND, DRUMS, MIX, SAMPLES, SCALE, yours } from './kit.js';
const mod = (a, n) => ((a % n) + n) % n, R = x => Math.round(x * 1e4) / 1e4, COLOR = { drums: '#d95d5d', bass: '#3fb68b', keys: '#5aa9e6', lead: '#e86a92', you: '#f2b134' };

export function chapterOf(jam, sounds = []) {
  if (!jam.clock || !jam.key || !jam.log.length) return null; const from = jam.since ?? -Infinity, end = jam.beatOf(jam.now), soundAt = t => sounds.findLast(s => s[0] <= t)?.[1] || 'electric', { laid } = jam.clock, whole = laid.filter(l => l[0] >= jam.came), a = whole[0], z = whole.at(-1); if (!a || z[0] - a[0] < 4) return null;
  // where the band waited for somebody, the bars began anew. What was before is moved to the bar lines of what came after: at most a bar of rest stands between them
  const more = jam.slips.map(q => ({ ...q, by: -jam.bar * Math.ceil(q.up / jam.bar - 1e-9) })), at = b => more.reduce((x, q) => b < q.b - 1e-6 ? x + q.up + q.by : x, b), you = m => m.b + more.reduce((x, q) => m.t < q.t - 0.02 ? x + q.by : x, 0), put = m => ({ ...m, b: at(m.b) });
  return { bpm: 60 * (z[0] - a[0]) / (z[1] - a[1]), one: jam.one, bar: jam.bar, per: jam.per, key: jam.key, came: at(jam.came), end, t: a[1], you: jam.notes.filter(m => m.b !== null && m.t >= from).map(m => ({ b: you(m), n: m.n, v: m.v, l: m.l, t: m.t, s: soundAt(m.t) })), band: jam.log.filter(m => m.t >= from && m.b <= end + 0.01).map(put), marks: jam.marks.filter(m => m.t >= from).map(put), moves: jam.boss.done.map(d => ({ ...put(d), ...(d.to ? { to: at(d.to) } : {}) })), heat: jam.heats || [], laid: laid.map(([b, t]) => [at(b), t]) };
}
const NAMES = { down: 'Breakdown', drums: 'Drums', build: 'Build', drop: 'Drop', break: 'Stop', solo: 'Solo', trade: 'Trading phrases', all: 'Everybody', chord: 'New chord' };
const WHY = { nod: 'You said this was nice', drop: 'The drop', trade: 'You and the lead trade phrases', solo: 'The solo', hot: 'You played hardest here', full: 'Everybody together' };
export function moments(c, { bars = 8, most = 4 } = {}) {
  const { bar, one } = c, len = bars * bar; if (!c.you.length) return []; let first = Math.ceil((c.came - one) / bar) * bar + one, out = [], rests = Math.max(...c.you.map(m => m.b + Math.min(m.l, bar))), last = Math.min(Math.floor((c.end - one) / bar), Math.ceil((rests - one - 0.1) / bar)) * bar + one; first = Math.max(Math.min(first, last - len), Math.min(first, Math.floor((c.you[0].b - one + 0.12) / bar) * bar + one)); if (last - first < 2 * bar) return []; const size = Math.min(len, last - first), step = Math.max(bar, 1), loud = (l, a, z) => { let v = 0; for (const m of l) if (m.b >= a - 0.1 && m.b < z - 0.1) v += m.v; return v / (z - a); };
  const usual = loud(c.you, first, last) || 1, near = (kind, a, z) => c.marks.filter(m => m.kind === kind && m.b > a && m.b <= z).length;
  for (let a = first; a + size <= last + 1e-6; a += step) {
    const z = a + size, why = new Map(), add = (k, w) => why.set(k, (why.get(k) || 0) + w); const nods = c.marks.filter(m => m.kind === 'nod' && m.b > a + 2 * bar && m.b <= z + bar); for (const m of nods) add('nod', 3 - 0.6 * Math.abs(z - m.b - 2 * bar) / size);   // what is praised has just been heard
    for (const m of c.marks) if (m.kind === 'drop' && m.b >= a - 0.1 && m.b < z - 2 * bar) add('drop', 1.6 - 1.1 * Math.abs(m.b - a) / size); if (near('trade', a, z)) add('trade', 1.3 * Math.min(near('trade', a, z), 2) / 2 + 0.4); if (c.moves.some(m => m.kind === 'solo' && m.b >= a - 0.1 && m.b < z - 2 * bar)) add('solo', 0.8);
    const heat = Math.log2(Math.max(loud(c.you, a, z), 0.02) / usual); if (heat > 0.12) add('hot', Math.min(heat * 2, 1.4)); const who = ['drums', 'bass', 'keys', 'lead'].filter(w => c.band.some(m => m.who === w && m.b >= a && m.b < z)).length; if (who > 2) add('full', 0.25 * who - 0.35);
    let alone = 0; for (let b = a; b < z; b += bar) if (!c.you.some(m => m.b < b + bar && m.b + m.l > b)) alone++; const cut = c.moves.some(m => m.kind === 'stop' && m.b < z && m.b >= a) ? 0.6 : 0, score = [...why.values()].reduce((x, y) => x + y, 0) + 0.7 * Math.min(heat, 0) - 0.35 * alone * (near('solo', a, z) ? 0.3 : 1) - cut - (who < 3 ? 0.5 : 0) + 0.0001 * a / size;
    out.push({ from: a, to: z, score, seconds: size * 60 / c.bpm, why: [...why].sort((x, y) => y[1] - x[1]).slice(0, 2).map(([k]) => WHY[k]) });
  }
  const kept = []; for (const m of out.sort((x, y) => y.score - x.score)) { if (kept.length >= most) break; if (kept.some(k => m.from < k.to - size * 0.25 && k.from < m.to - size * 0.25)) continue; kept.push(m); } if (kept.length && !kept[0].why.length) kept[0].why = ['The fullest part']; for (const m of kept) if (!m.why.length) m.why = ['Steady groove']; return kept;
}
function sections(c, from, to) {
  const cuts = [{ t: 0, name: 'Groove' }]; for (const m of c.moves) { if (m.b < from - 0.01 || m.b >= to - 0.01 || !NAMES[m.kind] || m.kind === 'chord' || m.kind === 'all') continue; const t = m.b - from; if (t === cuts.at(-1).t) cuts.at(-1).name = NAMES[m.kind]; else cuts.push({ t, name: NAMES[m.kind] }); const back = m.to; if (back && back < to - 0.01) cuts.push({ t: back - from, name: m.kind === 'build' || m.kind === 'drop' ? 'Drop' : 'Groove' }); }
  cuts.sort((a, b) => a.t - b.t); const l = cuts.filter((x, i) => i === cuts.length - 1 || cuts[i + 1].t > x.t), n = {}; for (const x of l) n[x.name] = (n[x.name] || 0) + 1; const k = {}; return l.map((x, i) => { k[x.name] = (k[x.name] || 0) + 1; return { name: n[x.name] > 1 ? `${x.name} ${k[x.name]}` : x.name, t: x.t, len: (l[i + 1]?.t ?? to - from) - x.t }; });
}
export function songOf(c, { from, to, title = 'My jam', week, tidy = 0 } = {}) {
  const { bar } = c, len = R(to - from), key = keyName(c.key), song = emptySong({ title, bpm: Math.round(c.bpm), key, bar, meter: `${bar}/4 (bar = ${bar} beats)`, bars: Math.ceil(len / bar), ...(week ? { week } : {}) }), piece = 4 * bar, tracks = [], patterns = [], clips = [];
  const lane = (id, track, notes) => {
    if (!notes.length) return; tracks.push({ fx: [], ...track, id }); let k = 0; for (let at = 0; at < len - 0.01; at += piece) {
      const size = R(Math.min(piece, len - at)), l = notes.filter(m => m.b >= at - 1e-6 && m.b < at + size - 1e-6).map(m => ({ t: R(m.b - at), n: m.n, l: R(Math.max(Math.min(m.l, len - m.b), 0.05)), v: R(Math.min(m.v, 1.3)), ...(m.x ? { x: m.x } : {}) })).sort((x, y) => x.t - y.t || x.n - y.n).map((m, i) => ({ ...m, i })); if (!l.length) continue; k++; const p = `${id}-${k}`;
      patterns.push({ id: p, track: id, name: `${track.name} ${k}`, len: size, notes: l }); clips.push({ id: `c-${p}`, p, t: at, len: size }); } };
  const near = b => { if (!tidy) return b; const g = c.per === 3 ? 1 / 3 : 0.25; return b + tidy * (Math.round(b / g) * g - b); }, into = m => ({ ...m, b: Math.max(near(m.b - from), 0) }), inside = m => m.b >= from - 0.12 && m.b < to - 0.12;
  const used = [...new Set(c.you.filter(inside).map(m => m.s))]; for (const s of used) { const y = yours(s); lane(`you-${s}`, { ...y, name: used.length > 1 ? `You, ${s}` : 'You', color: COLOR.you }, c.you.filter(m => inside(m) && m.s === s).map(into)); }
  for (const who of ['lead', 'keys', 'bass', 'drums']) lane(who, { ...BAND[who], color: COLOR[who] }, c.band.filter(m => m.who === who && m.b >= from - 0.01 && m.b < to - 0.01).map(m => ({ ...into(m), ...(m.x ? { x: DRUMS.indexOf(m.x) } : {}) })));
  return prepare({ ...song, length: Math.ceil(len / bar) * bar, sections: sections(c, from, to), mix: MIX, samples: SAMPLES, scale: SCALE, tracks, patterns, clips });
}
export function again(c, from, to) { const p = 60 / c.bpm, out = []; for (const m of c.band) if (m.b >= from - 0.01 && m.b < to - 0.01) out.push({ ...m, t: Math.max(m.b - from, 0) * p, d: Math.min(m.l, to - m.b) * p }); for (const m of c.you) if (m.b >= from - 0.12 && m.b < to - 0.12) out.push({ sound: m.s, n: m.n, v: m.v, t: Math.max(m.b - from, 0) * p, d: Math.min(m.l, to - m.b) * p }); return out.sort((a, b) => a.t - b.t); }
