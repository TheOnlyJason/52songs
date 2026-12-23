// What stays of a jam: everything that was played, the strongest moments of it, and a song made from any stretch. Pure.
// A chapter is a stretch with one count of beats: {bpm, one, bar, per, key, came, end, you: [{b, n, v, l, s: sound}], band: [{who, b, n, v, l, x?}], marks: [{b, kind}], moves: [{b, kind, to}], heat: [[b, value]], laid: [[b, seconds]]}
import { emptySong, prepare } from '../model.js';
import { keyName } from './ear.js';
import { BAND, DRUMS, SAMPLES, SCALE, yours } from './kit.js';
const mod = (a, n) => ((a % n) + n) % n, R = x => Math.round(x * 1e4) / 1e4, COLOR = { drums: '#d95d5d', bass: '#3fb68b', keys: '#5aa9e6', lead: '#e86a92', you: '#f2b134' };

/** the chapter a jam is in. sounds: [[seconds, sound]] what the person played with, from when on */
export function chapterOf(jam, sounds = []) {
  if (!jam.clock || !jam.key || !jam.log.length) return null; const from = jam.since ?? -Infinity, end = jam.beatOf(jam.now), soundAt = t => sounds.findLast(s => s[0] <= t)?.[1] || 'electric', laid = jam.laidAll || jam.clock.laid, whole = laid.filter(l => l[0] >= jam.came), a = whole[0], z = whole.at(-1); if (!a || z[0] - a[0] < 4) return null;
  return { bpm: 60 * (z[0] - a[0]) / (z[1] - a[1]), one: jam.one, bar: jam.bar, per: jam.per, key: jam.key, came: jam.came, end, t: a[1], you: jam.notes.filter(m => m.b !== null && m.t >= from).map(m => ({ b: m.b, n: m.n, v: m.v, l: m.l, t: m.t, s: soundAt(m.t) })), band: jam.log.filter(m => m.t >= from && m.b <= end + 0.01), marks: jam.marks.filter(m => m.t >= from), moves: jam.boss.done.map(d => ({ ...d })), heat: jam.heats || [], laid };
}
const NAMES = { down: 'Breakdown', drums: 'Drums', build: 'Build', drop: 'Drop', break: 'Stop', solo: 'Solo', trade: 'Trading phrases', all: 'Everybody', chord: 'New chord' };
/** why this stretch: words for the person, the weightiest first */
const WHY = { nod: 'You said this was nice', drop: 'The drop', trade: 'You and the lead trade phrases', solo: 'The solo', hot: 'You played hardest here', full: 'Everybody together' };
/**
 * the strongest stretches of a chapter, best first: [{from, to: beats, why: [words], score, seconds}]. bars: how long they are
 * What counts: that the person said so; a drop, a trade, a solo; how hard they played against the rest of the jam; everybody playing; nobody waiting or searching.
 */
export function moments(c, { bars = 8, most = 4 } = {}) {
  const { bar, one } = c, len = bars * bar, first = Math.ceil((c.came - one) / bar) * bar + one, out = [], last = Math.floor((c.end - one) / bar) * bar + one; if (last - first < 2 * bar) return []; const size = Math.min(len, last - first), step = Math.max(bar, 1), loud = (l, a, z) => { let v = 0; for (const m of l) if (m.b >= a - 0.1 && m.b < z - 0.1) v += m.v; return v / (z - a); };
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
/** sections of a stretch, from what was asked for and dared */
function sections(c, from, to) {
  const cuts = [{ t: 0, name: 'Groove' }]; for (const m of c.moves) { if (m.b < from - 0.01 || m.b >= to - 0.01 || !NAMES[m.kind] || m.kind === 'chord' || m.kind === 'all') continue; const t = m.b - from; if (t === cuts.at(-1).t) cuts.at(-1).name = NAMES[m.kind]; else cuts.push({ t, name: NAMES[m.kind] }); const back = m.to; if (back && back < to - 0.01) cuts.push({ t: back - from, name: m.kind === 'build' || m.kind === 'drop' ? 'Drop' : 'Groove' }); }
  cuts.sort((a, b) => a.t - b.t); const l = cuts.filter((x, i) => i === cuts.length - 1 || cuts[i + 1].t > x.t), n = {}; for (const x of l) n[x.name] = (n[x.name] || 0) + 1; const k = {}; return l.map((x, i) => { k[x.name] = (k[x.name] || 0) + 1; return { name: n[x.name] > 1 ? `${x.name} ${k[x.name]}` : x.name, t: x.t, len: (l[i + 1]?.t ?? to - from) - x.t }; });
}
/** a song in the studio's format: these beats of a chapter, every player and every sound of the person as an instrument, in loops of four bars. tidy: 0 as it was played … 1 exactly on the grid */
export function songOf(c, { from, to, title = 'My jam', week, tidy = 0 } = {}) {
  const { bar } = c, len = R(to - from), key = keyName(c.key), song = emptySong({ title, bpm: Math.round(c.bpm * 100) / 100, key, bar, meter: `${bar}/4 (bar = ${bar} beats)`, bars: Math.ceil(len / bar), ...(week ? { week } : {}) }), piece = 4 * bar, tracks = [], patterns = [], clips = [];
  const lane = (id, track, notes) => {
    if (!notes.length) return; tracks.push({ fx: [], ...track, id }); let k = 0; for (let at = 0; at < len - 0.01; at += piece) {
      const size = R(Math.min(piece, len - at)), l = notes.filter(m => m.b >= at - 1e-6 && m.b < at + size - 1e-6).map(m => ({ t: R(m.b - at), n: m.n, l: R(Math.max(Math.min(m.l, len - m.b), 0.05)), v: R(Math.min(m.v, 1.3)), ...(m.x ? { x: m.x } : {}) })).sort((x, y) => x.t - y.t || x.n - y.n).map((m, i) => ({ ...m, i })); if (!l.length) continue; k++; const p = `${id}-${k}`;
      patterns.push({ id: p, track: id, name: `${track.name} ${k}`, len: size, notes: l }); clips.push({ id: `c-${p}`, p, t: at, len: size }); } };
  const near = b => { if (!tidy) return b; const g = c.per === 3 ? 1 / 3 : 0.25; return b + tidy * (Math.round(b / g) * g - b); }, into = m => ({ ...m, b: Math.max(near(m.b - from), 0) }), inside = m => m.b >= from - 0.12 && m.b < to - 0.12;
  const used = [...new Set(c.you.filter(inside).map(m => m.s))]; for (const s of used) { const y = yours(s); lane(`you-${s}`, { ...y, name: used.length > 1 ? `You, ${s}` : 'You', color: COLOR.you }, c.you.filter(m => inside(m) && m.s === s).map(into)); }
  for (const who of ['lead', 'keys', 'bass', 'drums']) lane(who, { ...BAND[who], color: COLOR[who] }, c.band.filter(m => m.who === who && m.b >= from - 0.01 && m.b < to - 0.01).map(m => ({ ...into(m), ...(m.x ? { x: DRUMS.indexOf(m.x) } : {}) })));
  return prepare({ ...song, length: Math.ceil(len / bar) * bar, sections: sections(c, from, to), samples: SAMPLES, scale: SCALE, tracks, patterns, clips });
}
/** the notes of a stretch to be played again on the stage: [{t: seconds from its beginning, who | sound, n, v, d, x?, up?, over?}] */
export function again(c, from, to) { const p = 60 / c.bpm, out = []; for (const m of c.band) if (m.b >= from - 0.01 && m.b < to - 0.01) out.push({ ...m, t: Math.max(m.b - from, 0) * p, d: Math.min(m.l, to - m.b) * p }); for (const m of c.you) if (m.b >= from - 0.12 && m.b < to - 0.12) out.push({ sound: m.s, n: m.n, v: m.v, t: Math.max(m.b - from, 0) * p, d: Math.min(m.l, to - m.b) * p }); return out.sort((a, b) => a.t - b.t); }
