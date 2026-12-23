// What makes a song this song: its rows of chords, what stands out, what the person wants from it, how loud it was when somebody listened, and what is different from the last visit. Pure.
import { step } from '../model.js';
import { barList, sounding } from '../score.js';
import { checks } from './checks.js';
import { facts } from './facts.js';
import { parseKey } from './keys.js';

const EPS = 1e-4, list = l => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`, bars = l => `bar${l.length > 1 ? 's' : ''} ${barList(l).replace(/,/g, ', ').replace(/(\d)-(\d)/g, '$1 to $2')}`;
/** the name of a section without what stands in brackets behind it */
export const shortName = s => s.name.replace(/\s*\((?!\d+\))[^)]*\)\s*$/, '') || s.name;
/** the chords of a stretch bar by bar: [{bar, name, by, sure}], name: 'E', 'C G', or null */
export function chordBars(f, from, to) { const out = []; for (let b = from; b <= to; b++) { const l = f.chords.filter(c => c.at >= (b - 1) * f.bar - EPS && c.at < b * f.bar - EPS), n = l.filter(c => c.name); out.push({ bar: b, name: n.length ? n.map(c => c.name).join(' ') : null, by: l.some(c => c.by), sure: n.length ? Math.min(...n.map(c => c.sure)) : 0 }); } return out; }
/** the row of chords that a section goes round: {row: ['E', 'A', 'C#m', 'B'], times: 4} or {row, times: 1}; each: how many bars every chord lasts. Bars without harmony at its edges are left out, and one bar in eight may differ, never where the person has named a chord */
export function rowOf(f, s) {
  let c = chordBars(f, ...s.bars); while (c.length && !c[0].name) c = c.slice(1); while (c.length && !c.at(-1).name) c = c.slice(0, -1); const l = c.map(x => x.name), own = new Set(c.flatMap((x, i) => x.by ? [i] : []));   // what the person named has to be in the row as they named it
  if (!l.length) return { row: [], times: 0, each: 1 }; const bare = n => (n || '').replace(/5$/, '');
  const round = (m, n) => { if (m.length < n * 2) return null; const row = Array.from({ length: n }, (_, k) => { const c = new Map(); for (let i = k; i < m.length; i += n) c.set(m[i], (c.get(m[i]) || 0) + 1); return [...c].sort((a, b) => b[1] - a[1])[0][0]; }), off = m.filter((x, i) => bare(x) !== bare(row[i % n])).length; return row.every(Boolean) && off <= m.length / 8 && !m.some((x, i) => x !== row[i % n] && m.some((_, j) => j % n === i % n && own.has(j + l.length - m.length))) ? row : null; };
  for (const drop of [0, 1]) for (const n of [1, 2, 4, 8]) { const m = l.slice(drop), row = (m.length % n === 0 || !drop && l.length % n !== 1) && round(m, n); if (!row) continue; const runs = []; for (const x of row) if (x === runs.at(-1)?.[0]) runs.at(-1)[1]++; else runs.push([x, 1]); const each = runs.length > 1 && runs.every(x => x[1] === runs[0][1]) ? runs[0][1] : 1; return { row: each > 1 ? runs.map(x => x[0]) : row, times: Math.round(m.length / n), each }; }   // a count-in bar in front is not part of it
  const row = []; for (const x of l) { if (x && x === row.at(-1)?.name) row.at(-1).n++; else if (x) row.push({ name: x, n: 1 }); } return { row: row.map(x => x.name), times: 1, each: 1 };
}

/** aims that the tools understand: brain.aims gives their ids */
export const AIMS = [['hook', 'The hook should hit hardest', /(hook|chorus|drop)\b.*\b(hard|loud|big|strong|full|punch|peak|lift|explode|hit)|(lift|biggest|loudest).*\b(hook|chorus|drop)/i], ['vocal', 'Keep the lead vocal on top', /(vocal|voice|singer|words|lyrics)\b.*\b(top|front|clear|loud|first|understand)|(hear|understand)\b.*\b(word|vocal|voice|lyric)/i], ['bass', 'The low end should be felt', /(bass|808|low end|sub)\b.*\b(felt|feel|big|heavy|loud|front|shake|fat)/i], ['space', 'Leave room, keep it sparse', /\b(sparse|space|room to breathe|leave room|minimal|empty|simple)\b/i], ['warm', 'Warm and dark, nothing sharp', /\b(warm|dark|soft|mellow|not harsh|nothing sharp)\b/i], ['bright', 'Bright and clear', /\b(bright|crisp|sparkl|clear and|airy)/i], ['raw', 'Raw, not too polished', /\b(raw|rough|dirty|lo-?fi|not too (clean|polished))\b/i], ['clip', 'Made for a short clip', /\b(tiktok|clip|short video|reels?)\b/i]];
/** 'the bass is not to be loud' and 'the bass is too loud' are no wish for a loud bass: a part of the sentence that says no counts for nothing */
export const aimOf = text => { const no = /\b(not?|never|without|less|too|don'?t|doesn'?t|isn'?t|shouldn'?t|must ?n'?t|can'?t|won'?t|avoid|quieter|softer)\b|n[’']t\b/i, yes = /not harsh|nothing sharp|not too (clean|polished)/gi, bare = text.replace(yes, ''), parts = no.test(bare) ? text.split(/[.,;:!?]+|\bbut\b/i).filter(t => !no.test(t.replace(yes, ''))) : [text]; return AIMS.filter(([, , re]) => parts.some(t => re.test(t))).map(a => a[0]); };

const hash = s => { let a = 5381, b = 52711; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = (a * 33) ^ c; b = (b * 31) ^ c; } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };
const setting = t => hash(JSON.stringify([t.vol ?? 1, t.pan || 0, t.strip || 0, t.rack || 0, t.duck || 0, t.lines || 0, t.tr || 0])), kits = new WeakMap(), soundOf = t => { if (!kits.has(t.voices)) kits.set(t.voices, hash(JSON.stringify(t.voices))); return kits.get(t.voices); };
const notesIn = (p, t, s) => { const l = t.mute ? [] : sounding(p, t.id, s.t, s.t + s.len); return l.length ? hash(l.map(n => `${(n.t - s.t).toFixed(3)},${n.n},${n.m.l},${n.m.v ?? 1},${n.c.g ?? 1},${n.m.x || 0}`).join()) : ''; };
/** a mark for everything that is heard in a section: the same mark, the same sound. Measurements are kept under it */
const marks = new WeakMap();
export function soundMark(p, i) { let l = marks.get(p); if (!l) marks.set(p, l = []); return l[i] ??= markOf(p, i); }
function markOf(p, i) { const s = p.sections[i], solo = p.tracks.some(t => t.solo); return hash(JSON.stringify([p.bpm, s.len, p.mix || 0, p.tracks.filter(t => !solo || t.solo).map(t => [t.id, setting(t), soundOf(t), notesIn(p, t, s)]).filter(x => x[3])])); }

/**
 * What stands out: [{id, kind: 'look' | 'is', text, bars?: [first, last], do?: {key} | {unsolo} | {unmute}}]. 'look': worth a look, the weightiest first; 'is': what is special about the song. levels: measured dB of each section, or null.
 */
export function standsOut(p, levels = null) {
  const f = facts(p), look = [], is = [], S = f.sections, bass = f.tracks.filter(t => t.part === 'bass' && !t.mute).map(t => t.id), beat = f.tracks.filter(t => t.part === 'drums' && !t.mute).map(t => t.id), tune = f.tracks.filter(t => t.part === 'vocal' || t.part === 'lead').map(t => t.id), add = (l, id, weight, text, more = {}) => l.push({ id, kind: l === look ? 'look' : 'is', weight, text, ...more }), has = (s, ids) => s.plays.some(t => ids.includes(t));
  if (!f.tracks.some(t => t.plays.length)) return []; const hooks = S.filter(s => s.hook), verses = S.filter(s => s.kind === 'verse'), db = s => levels?.[s.i] ?? null;
  if (f.heard && !f.heard.agrees && f.heard.sure > 0.25) add(look, 'key', 0.95, `The notes sound like ${f.heard.key}, but the song says ${f.key}`, { do: { key: f.heard.key } });
  const solo = f.tracks.filter(t => t.solo); if (solo.length) add(look, 'solo', 0.9, `Only ${list(solo.map(t => t.name))} can be heard: solo is on`, { do: { unsolo: solo.map(t => t.id) } }); const mute = f.tracks.filter(t => t.mute && t.plays.length); if (mute.length) add(look, 'mute', 0.5, `${list(mute.map(t => t.name))} ${mute.length > 1 ? 'are' : 'is'} muted`, { do: { unmute: mute.map(t => t.id) } });
  for (const h of hooks) {   // against the verse before it
    const v = verses.filter(x => x.i < h.i).at(-1) || verses[0]; if (!v) continue; const a = db(h), b = db(v), said = shortName(h), other = shortName(v); if (a !== null && b !== null) { if (a - b < 1) add(look, `lift:${h.id}`, 0.85, `${said} is ${a - b < -0.5 ? `${(b - a).toFixed(1)} dB quieter than` : 'no louder than'} ${other} (measured)`, { bars: h.bars }); } else if (h.energy < v.energy * 1.06) add(look, `lift:${h.id}`, 0.8, `${said} is not fuller than ${other}`, { bars: h.bars });
  }
  if (bass.length) { const no = S.filter(s => ['hook', 'verse'].includes(s.kind) && s.bars[1] - s.bars[0] > 2 && !has(s, bass)); if (no.length && no.length < S.length) add(look, 'nobass', 0.7, `No bass in ${list(no.map(shortName))}`, { bars: no[0].bars }); }
  if (beat.length) { const no = hooks.filter(s => !has(s, beat)); if (no.length) add(look, 'nodrums', 0.7, `No drums in ${list(no.map(shortName))}`, { bars: no[0].bars }); } if (tune.length) { const no = hooks.filter(s => !has(s, tune)); if (no.length) add(look, 'notune', 0.6, `Nobody has the melody in ${list(no.map(shortName))}`, { bars: no[0].bars }); }
  const on = new Uint8Array(f.bars + 2); for (const t of f.tracks) if (!t.mute) for (const [a, z] of t.plays) on.fill(1, a, z + 1); let from = 0; for (let b = 1; b <= f.bars + 1; b++) { if (b <= f.bars && !on[b]) { from ||= b; continue; } if (from && (b - from >= 2 || (b <= f.bars && b - from >= 1 && f.bar * 60 / f.bpm > 3)) && f.bars > 2) add(look, `silent:${from}`, b > f.bars ? 0.25 : 0.6, b > f.bars ? `The last ${b - from} bars are empty` : `Nothing plays in ${bars(Array.from({ length: b - from }, (_, i) => from + i))}`, { bars: [from, b - 1] }); from = 0; }
  for (const t of f.tracks) if (!t.plays.length && p.patterns.some(q => q.track === t.id && q.notes.length)) add(look, `idle:${t.id}`, 0.3, `${t.name} is not on the timeline`);
  checks(p).slice(0, 4).forEach((c, k) => add(look, `check:${c.kind}:${c.tracks.join()}:${c.notes.join()}`, 0.75 * c.weight + 0.1 - k * 0.01, c.text, { bars: [c.bar, c.bar], at: c.at }));
  // what it is made of
  const key = parseKey(f.key), top = hooks.at(-1) && hooks.reduce((m, s) => (db(s) ?? s.energy) >= (db(m) ?? m.energy) ? s : m), full = S.length > 2 && S.reduce((m, s) => s.energy > m.energy ? s : m); if (hooks.length) { const r = rowOf(f, hooks[0]); if (r.row.length) add(is, 'row', 0.9, `The hook goes ${r.times > 1 ? `round ${r.row.join(', ')}` : r.row.slice(0, 8).join(', ')}`, { bars: hooks[0].bars }); }
  if (full && S.some(s => s.energy < full.energy - 0.1)) { const v = verses[0], a = top && db(top), b = v && db(v); add(is, 'peak', 0.8, a !== null && a !== undefined && b !== null && b !== undefined && a - b >= 1 ? `${shortName(top)} is ${(a - b).toFixed(1)} dB louder than ${shortName(v)} (measured)` : `${shortName(full)} is the fullest part`, { bars: full.bars }); }
  const out = new Map(); for (const c of f.chords) if (c.name && c.sure >= 0.7 && [...c.pcs].some(x => !key.pcs.has(x)) && !S.some(s => s.key && c.at >= s.from - EPS && c.at < s.to - EPS)) { const n = c.name.split('/')[0]; if (!out.has(n)) out.set(n, new Set()); out.get(n).add(Math.floor(c.at / f.bar + EPS) + 1); } if (!f.heard || f.heard.agrees) for (const [n, b] of [...out].sort((a, z) => z[1].size - a[1].size).slice(0, 2)) if (b.size > 1) add(is, `outside:${n}`, 0.7, `${n} comes from outside ${f.key}: ${bars([...b])}`, { bars: [[...b][0], [...b][0]] });
  for (const s of S) if (s.key) add(is, `moved:${s.id}`, 0.85, `${shortName(s)} is in ${s.key}`, { bars: s.bars }); const calm = S.length > 4 && S.filter(s => !['intro', 'outro'].includes(s.kind)).reduce((m, s) => s.energy < m.energy ? s : m); if (calm && calm.energy < 0.35) add(is, 'calm', 0.6, `Everything thins out in ${shortName(calm)}`, { bars: calm.bars });
  return [...look.sort((a, b) => b.weight - a.weight), ...is.sort((a, b) => b.weight - a.weight)];
}

/** a small picture of the song, to tell later what is different: {bpm, key, sections: [[id, name, len]], tracks: {id: [name, settings, sound, muted, volume, transposed, {section: mark}]}} */
export function snapshot(p) { return { bpm: p.bpm, key: p.key, sections: p.sections.map((s, i) => [`${s.i ?? i}/${s.k || 0}`, shortName(s), s.len]), tracks: Object.fromEntries(p.tracks.map(t => [t.id, [t.name, setting({ ...t, vol: 1, tr: 0 }), soundOf(t), t.mute ? 1 : 0, t.vol ?? 1, t.tr || 0, Object.fromEntries(p.sections.map((s, i) => [`${s.i ?? i}/${s.k || 0}`, notesIn({ ...p, tracks: p.tracks }, { ...t, mute: false }, s)]))]])) }; }
/** what is different between two pictures, in sentences */
export function since(a, b) {
  const out = [], A = new Map(a.sections.map(s => [s[0], s])), B = new Map(b.sections.map(s => [s[0], s])); if (a.bpm !== b.bpm) out.push(`Tempo ${a.bpm} to ${b.bpm} BPM`); if (a.key !== b.key) out.push(`Key ${a.key} to ${b.key}`);
  const more = b.sections.filter(s => !A.has(s[0])), less = a.sections.filter(s => !B.has(s[0])); if (more.length) out.push(`New: ${list(more.map(s => s[1]))}`); if (less.length) out.push(`Taken out: ${list(less.map(s => s[1]))}`); for (const s of b.sections) { const o = A.get(s[0]); if (o && o[1] !== s[1]) out.push(`${o[1]} is now called ${s[1]}`); else if (o && o[2] !== s[2]) out.push(`${s[1]} is ${s[2] > o[2] ? 'longer' : 'shorter'}`); }
  const both = b.sections.filter(s => A.has(s[0])).map(s => s[0]); if (both.join() !== a.sections.filter(s => B.has(s[0])).map(s => s[0]).join()) out.push('The sections are in another order');
  for (const id in b.tracks) {
    const t = b.tracks[id], o = a.tracks[id]; if (!o) { out.push(`${t[0]}: new instrument`); continue; } const parts = [], db = 20 * Math.log10(Math.max(t[4], 0.001) / Math.max(o[4], 0.001)), changed = both.filter(s => (t[6][s] || '') !== (o[6][s] || '')).map(s => B.get(s)[1]); if (o[2] !== t[2]) parts.push('another sound'); if (Math.abs(db) >= 0.3) parts.push(`${Math.abs(db).toFixed(1)} dB ${db > 0 ? 'louder' : 'quieter'}`); if (o[1] !== t[1]) parts.push('tone, balance or effects changed'); if (o[5] !== t[5]) parts.push(step(t[5] - o[5])); if (o[3] !== t[3]) parts.push(t[3] ? 'muted' : 'heard again');
    if (changed.length && o[5] === t[5]) parts.push(`plays differently in ${changed.length === both.length && both.length > 1 ? 'the whole song' : changed.length > 4 ? `${changed.length} sections` : list(changed)}`); if (parts.length) out.push(`${t[0]}: ${parts.join(', ')}`); else if (o[0] !== t[0]) out.push(`${o[0]} is now called ${t[0]}`);
  }
  for (const id in a.tracks) if (!b.tracks[id]) out.push(`${a.tracks[id][0]}: taken out`); return out;
}
