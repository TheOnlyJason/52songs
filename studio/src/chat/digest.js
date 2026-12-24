import { knobOf } from '../mixer/knobs.js';
import { barBeat, clock, noteName, parseKey } from '../theory.js';
import { all as effectsOf, words } from '../times.js';
import { makersOf } from '../maker.js';
import { nameOf } from '../naming.js';
import { stopOf } from '../players/feel.js';
import { index, lengthOf } from '../model.js';
import { effectOf } from '../mixer/effects.js';
import { groupsOf, membersOf } from '../mixer/groups.js';
import { rowSettings } from '../rack/steps.js';
import { facts as read } from '../brain/facts.js';
import { barList, counts, noteBar, sounding, tail, toText, wordsOf } from '../score.js';

const EPS = 1e-4, dash = ([a, b]) => a === b ? `${a}` : `${a}-${b}`, db = v => `${v >= 1 ? '+' : ''}${(20 * Math.log10(Math.max(v, 1e-3))).toFixed(1).replace(/\.0$/, '')} dB`;

export function chordLine(f, [a, b]) {
  const bars = []; for (let n = a; n <= b; n++) { const from = (n - 1) * f.bar, l = f.chords.filter(c => c.at < from + f.bar - EPS && c.at + c.len > from + EPS).map(c => c.name || '-'); bars.push(l.filter((c, i) => c !== l[i - 1]).join(' ') || '-'); }
  if (bars.every(x => x === '-')) return ''; const out = []; for (let i = 0; i < bars.length;) {
    let best = null; for (const size of [8, 4, 2, 1]) { let k = 1; while (i + (k + 1) * size <= bars.length && bars.slice(i, i + size).every((x, j) => x === bars[i + k * size + j])) k++; if (k > 1 && (!best || k * size > best.k * best.size || (k * size === best.k * best.size && size < best.size))) best = { k, size }; }
    if (best) { const r = bars.slice(i, i + best.size).join(' | '); out.push(best.size === 1 ? `${r} x${best.k}` : `(${r}) x${best.k}`); i += best.k * best.size; } else out.push(bars[i++]);
  }
  return out.join(' | ');
}
const range = (l, of) => { const v = l.map(([, y]) => of(y)), a = Math.min(...v), b = Math.max(...v); return a === b ? `${a}` : `${a} to ${b}`; }, side = y => Math.round((y - 1) * 100);
const curves = lines => [lines?.vol?.length && `volume curve, ${range(lines.vol, y => Math.round(y * 100))} %`, lines?.tone?.length && `filter curve, ${range(lines.tone, side)} (-100 closed, 0 open, 100 thin)`, lines?.pan?.length && `balance curve, ${range(lines.pan, side)} (-100 left, 100 right)`].filter(Boolean);
/** what lies on the whole song and makes every instrument sound different */
function wholeMix(p) {
  const m = p.mix || {}, s = m.strip || {}, out = [...(Math.abs((m.vol ?? 1) - 1) > 0.02 ? [`fader ${db(m.vol)}`] : []), ...curves(m.lines), ...(Object.keys(s).some(k => k !== 'comp' && k !== 'drive') ? ['equalizer'] : []), ...(s.comp ? ['compressed'] : []), ...(s.drive ? ['driven'] : []), ...(m.rack || []).filter(u => !u.off).map(u => effectOf(u)?.name?.toLowerCase() || u.fx)]; return out.length ? out.join(', ') : '';
}
const rowsOf = track => track.rows.map((r, k) => { const s = rowSettings(track, k), v = 20 * Math.log10(Math.max(s.vol, 1e-3)); return `${r}${!track.voices.some(x => (x.row ?? 0) === k) ? ' (no sound yet)' : s.mute ? ' (OFF)' : Math.abs(v) >= 1.5 ? ` (${v > 0 ? '+' : ''}${Math.round(v)} dB)` : ''}`; }).join(', ');
function loopOf(p, track) { for (const v of track.voices || []) { const of = p.samples[v.layers?.[0]?.y?.slice(1)]?.of; if (of?.loop) return `a loop that was dropped in${of.loop.key ? `, ${of.loop.key} in itself` : ''}, fitted to this tempo and key`; } return ''; }
function channel(f, t, track) {
  const s = track.strip || {}, out = []; if (t.mute) out.push('MUTED'); if (t.solo) out.push('SOLO: only it is heard'); if (Math.abs(t.vol - 1) > 0.02) out.push(`fader ${db(t.vol)}`); if (t.pan) out.push(`${Math.round(Math.abs(t.pan) * 100)} % ${t.pan < 0 ? 'left' : 'right'}`);
  if (s.hp) out.push(`low cut ${s.hp} Hz`); if (s.lp) out.push(`high cut ${s.lp} Hz`); for (const [k, w] of [['low', 'below'], ['a', 'at'], ['b', 'at'], ['high', 'above']]) if (s[k]) out.push(`${s[k][1] > 0 ? '+' : ''}${s[k][1]} dB ${w} ${s[k][0]} Hz`); if (s.comp) out.push('compressed'); if (s.drive) out.push('driven');
  if (t.duck) { const by = f.tracks.find(x => x.id === t.duck.by); out.push(`steps back ${t.duck.db} dB for ${by?.name || 'another one'}`); } out.push(...curves(track.lines)); if (track.send) out.push(`shared reverb ${Math.round(track.send * 100)} %`); { const l = [...new Set([...Object.keys(track.lines || {}).filter(k => !/^(?:vol|tone|pan)$/.test(k)), ...Object.keys(track.moves || {})])].map(k => knobOf(track, k)?.name).filter(Boolean); if (l.length) out.push(`knobs that move over the song: ${l.join(', ')}`); } if (t.effects.length) out.push(`effects: ${[...new Set(t.effects.map(x => x.replace(/^studio_/, '')))].join(', ')}`); return out;
}
/** the instruments of a finished song have no name in the library, and "why does it sound like a game" is a question about them */
const madeOf = t => { if (t.kind !== 'notes') return []; const l = [...new Set(t.voices.flatMap(v => v.layers.filter(y => y.m === 's').map(y => String(y.y).replace(/_/g, ' '))))].slice(0, 3); return l.length ? [`a synth (${l.join(', ')})`] : []; };
const WRITER = { me: 'the person', studio: 'the page', claude: 'you, Claude' };
const authors = (p, t, track) => { const l = track.kind === 'notes' && ['vocal', 'lead', 'backing'].includes(t.part) ? makersOf(p, t.id) : []; return l.length ? `; tune by ${l.map(m => `${WRITER[m.who]}${m.changed ? ', changed since' : ''}${l.length > 1 ? ` (bars ${barList(m.bars)})` : ''}`).join(', by ')}` : ''; };
export function overview(p, brain = null) {
  const f = brain?.facts || read(p), key = parseKey(p.key), out = [], x = index(p), name = id => x.tracks.get(id)?.name || id, off = f.tracks.filter(t => t.mute || (f.tracks.some(k => k.solo) && !t.solo)).map(t => t.id);
  out.push(`${nameOf(p) ? `"${nameOf(p)}"` : 'A song without a title yet'}${p.genre ? `, ${p.genre}` : ''}. ${f.key}, ${f.bpm} BPM, ${String(f.meter).replace(/\s*\(bar = .*?\)/, '')}: ${counts(p)} counts in a bar. ${f.bars} bars, ${clock(lengthOf(p), p)}; a bar lasts ${(p.bar * 60 / p.bpm).toFixed(1)} s.`); if (p.feel?.by) out.push(`Feel of the band: ${stopOf(p).name.toLowerCase()} already (every hit a little different in time and strength, on top of the notes below)${p.tracks.some(t => t.exact) ? `, but not ${p.tracks.filter(t => t.exact).map(t => t.name).join(', ')}` : ''}.`);
  if (f.sections.length) {
    out.push('', 'Sections: bars, how much plays there (0-10), who plays there, chords bar by bar'); const all = f.tracks.filter(t => t.plays.length).map(t => t.id);
    for (const s of f.sections) { const heard = s.plays.filter(id => !off.includes(id)), rest = all.filter(id => !s.plays.includes(id)), chords = chordLine(f, s.bars); out.push(`- ${s.name}${s.hook && !/hook/i.test(s.name) ? ' (the hook)' : ''}: ${dash(s.bars)}, ${Math.round(s.energy * 10)}, ${!heard.length ? 'nobody' : rest.length && rest.length < heard.length ? `all but ${rest.map(name).join(', ')}` : rest.length ? heard.map(name).join(', ') : 'all'}${chords ? `; ${chords}` : ''}`); }
  }
  out.push('', 'Instruments: role, range, bars in which they play, settings'); if (!f.tracks.length) out.push('- none yet: the song is empty');
  for (const t of f.tracks) { const track = x.tracks.get(t.id), more = [...(track.sound ? [`sound ${track.sound}`] : madeOf(track)), ...channel(f, t, track)], many = t.plays.length > 9; out.push(`- ${t.name}: ${t.role}${t.kind === 'audio' ? `, ${loopOf(p, track) || 'a recording (its notes cannot be read)'}` : ''}${t.low === null ? '' : `, ${noteName(t.low, key)} to ${noteName(t.high, key)}`}${track.rows?.length ? `, rows ${rowsOf(track)}` : ''}${authors(p, t, track)}; ${t.plays.length ? `${many ? `${t.plays[0][0]}-${t.plays.at(-1)[1]} with pauses` : t.plays.map(dash).join(',')}` : 'does not play'}${more.length ? `; ${more.join('; ')}` : ''}`); }
  const all_ = wholeMix(p); if (all_) out.push('', `The whole mix, on top of all instruments: ${all_}.`);
  const groups = groupsOf(p); if (groups.length) out.push('', 'Groups: one fader and one row of effects for several instruments (group and effect {group} change them):', ...groups.map(g => { const s = g.strip || {}, more = [...(Math.abs((g.vol ?? 1) - 1) > 0.02 ? [`fader ${db(g.vol)}`] : []), ...(Object.keys(s).some(k => k !== 'comp' && k !== 'drive') ? ['equalizer'] : []), ...(s.comp ? ['compressed'] : []), ...(s.drive ? ['driven'] : []), ...(g.rack || []).filter(u => !u.off).map(u => effectOf(u)?.id || u.fx)]; return `- ${g.name}: ${membersOf(p, g.id).map(t => t.name).join(', ')}${more.length ? `; ${more.join(', ')}` : ''}`; }));
  const fx = effectsOf(p); if (fx.length) out.push('', 'Time effects (time_effect changes them):', ...fx.slice(0, 40).map(o => `- ${o.clip ? name(x.pats.get(o.clip.p).track) : o.e.track ? name(o.e.track) : 'whole song'}, from ${barBeat(o.t, p)} to ${barBeat(o.t + o.len, p)}: ${words(o.e)}`));
  const notes = brain?.notes || [], habits = (brain?.habits?.() || []).slice(0, 5).map(h => typeof h === 'string' ? h : h?.text).filter(Boolean);
  if (notes.length) out.push('', 'Written down for this song (keep to it):', ...notes.slice(-12).map(n => `- ${n.text}`)); if (habits.length) out.push('', 'How this person works:', ...habits.map(h => `- ${h}`));
  return out.join('\n');
}

// The notes do not show the level of the block that plays them: without this a chorus with a 6 dB louder bass reads like the others.
export function blockLevels(p, id, spans = [[0, Infinity]]) {
  const x = index(p), by = new Map(); for (const c of x.lanes.get(id) || []) { const v = Math.round(20 * Math.log10(Math.max(c.g ?? 1, 1e-3)) * 2) / 2; if (c.mute || !v || !spans.some(([a, b]) => c.t < b - EPS && c.t + c.len > a + EPS)) continue; if (!by.has(v)) by.set(v, new Set()); for (let k = Math.floor(c.t / p.bar + EPS); k * p.bar < c.t + c.len - EPS; k++) by.get(v).add(k + 1); }
  return by.size ? `(on top of the notes, whole blocks: ${[...by].map(([v, bars]) => `${v > 0 ? '+' : ''}${v} dB in bars ${barList([...bars].sort((a, b) => a - b))}`).join('; ')})` : '';
}

const WEIGHT = { vocal: 0, bass: 1, chords: 2, keys: 2, drums: 3, lead: 3, backing: 4, pad: 4, perc: 5, fx: 6 };
export function exactNotes(p, { focus = [], tracks = [], limit = 12000, only = false, among = [] } = {}) {
  const whole = [[0, lengthOf(p) + p.bar]], spans = focus.length ? focus : [], every = p.tracks.filter(t => t.kind !== 'audio'), small = among.length > 0 && every.reduce((n, t) => n + toText(p, t.id, [[0, lengthOf(p) + p.bar]]).join('\n').length, 0) <= limit, own = every.filter(t => small || !among.length || among.includes(t.id)), rest = p.tracks.filter(t => t.kind !== 'audio' && !own.includes(t)), rank = t => (tracks.includes(t.id) ? -10 : 0) + (WEIGHT[t.role] ?? 3), order = own.map((t, i) => [t, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map(e => e[0]);
  const say = (t, s) => { const l = toText(p, t.id, s); return l.length ? [blockLevels(p, t.id, s), ...l].filter(Boolean).join('\n') : ''; }, got = new Map(), full = new Set(), none = []; let size = 0;
  if (spans.length) for (const t of order) { const s = say(t, spans); if (s && size + s.length > limit) { none.push(t); continue; } got.set(t, s); size += s.length + 30; }
  if (!only || !spans.length) for (const t of order) { if (none.includes(t)) continue; const s = say(t, whole), more = s.length - (got.get(t)?.length || 0); if (size + more + 30 > limit) continue; got.set(t, s); full.add(t); size += more; }
  const at = barList([...new Set(spans.flatMap(([a, b]) => { const l = []; for (let k = Math.floor(a / p.bar + EPS); k * p.bar < b - EPS; k++) l.push(k + 1); return l; }))].sort((a, b) => a - b)), text = own.filter(t => got.get(t)).map(t => `${t.name}${full.has(t) ? '' : ` (here only bars ${at})`}\n${got.get(t)}`).join('\n\n');
  const partly = own.filter(t => got.has(t) && !full.has(t)), away = [...own.filter(t => !got.has(t)), ...rest], names = l => l.map(t => t.name).join(', '); return { text, left: [partly.length && `${names(partly)}: other bars than ${at}`, away.length && `${names(away)}: everything`].filter(Boolean).join('; ') };
}

export function meant(p, words) {
  const f = read(p), s = ` ${String(words).toLowerCase().replace(/[^a-z0-9]+/g, ' ')} `, KIND = { 'pre chorus': 'pre', prechorus: 'pre', intro: 'intro', beginning: 'intro', outro: 'outro', ending: 'outro', verse: 'verse', chorus: 'hook', hook: 'hook', refrain: 'hook', drop: 'hook', bridge: 'bridge', breakdown: 'break', break: 'break' }, NTH = { first: 0, '1st': 0, second: 1, '2nd': 1, third: 2, '3rd': 2, last: -1, final: -1 }, out = new Set();
  let left = s; for (const [w, kind] of Object.entries(KIND)) {
    const re = new RegExp(` (?:(first|second|third|last|final|1st|2nd|3rd) )?${w}(?:e?s)?(?: (\\d))?(?= )`, 'g'), all = f.sections.filter(x => x.kind === kind); if (!all.length) continue;
    left = left.replace(re, (m, nth, k, at) => { const one = nth ? all.at(NTH[nth]) : k ? all[+k - 1] : null, list = one ? [one] : (nth || k) && all.length > 1 ? [] : all; for (const x of list) { if (/ (before|into|to|towards|leading to)( the)?$/.test(left.slice(0, at)) && x.i) out.add(x.i - 1); out.add(x.i); } return ' '.repeat(m.length); });
  }
  for (const m of s.matchAll(/ bars? (\d+)(?: (?:to |until |and )?(\d+))?(?= )/g)) for (const x of f.sections) if (x.bars[0] <= +(m[2] || m[1]) && x.bars[1] >= +m[1]) out.add(x.i);
  return [...out].sort((a, b) => a - b);
}

/** the words of the song, section by section: what it is about, without a single note */
export function lyrics(p, limit = 3000) {
  const x = index(p), out = []; let size = 0; for (const s of p.sections) { const l = p.clips.filter(c => !c.mute && c.t >= s.t - EPS && c.t < s.t + s.len - EPS && x.pats.get(c.p).notes.some(n => n.w)).sort((a, b) => a.t - b.t).map(c => ({ who: x.tracks.get(x.pats.get(c.p).track).name, text: wordsOf(x.pats.get(c.p).notes) })).filter(e => e.text); if (!l.length) continue; const line = `${s.name}: ${l.map((e, i) => `${!i || l[i - 1].who !== e.who ? `[${e.who}] ` : ''}${e.text}`).join(' / ')}`; if (size + line.length > limit) { out.push('(and more: "look" with words)'); break; } size += line.length; out.push(line); }
  return out.join('\n');
}

export function aim(p, { about = null, notes = [], pattern = null, clip = null, sel = [], loop = null, spot = null } = {}) {
  const x = index(p), key = parseKey(p.key), nums = (a, b) => [Math.floor(a / p.bar + EPS) + 1, Math.max(Math.ceil(b / p.bar - EPS), Math.floor(a / p.bar + EPS) + 1)], bars = (a, b) => { const [m, n] = nums(a, b); return m === n ? `bar ${m}` : `bars ${m}–${n}`; }, at = t => p.sections.filter(s => s.t <= t + EPS).at(-1), within = t => at(t) ? ` in ${at(t).name}` : '';
  if (about?.song) return { kind: 'song', label: 'The whole song', text: 'nothing is selected, the whole song is meant', spans: [], tracks: [] };
  if (about?.section !== undefined && p.sections[about.section]) { const s = p.sections[about.section]; return { kind: 'section', label: `${s.name}, ${bars(s.t, s.t + s.len)}`, text: `the section ${s.name} (${bars(s.t, s.t + s.len)})`, spans: [[s.t, s.t + s.len]], tracks: [] }; }
  if (about?.track && x.tracks.has(about.track)) { const t = x.tracks.get(about.track); return { kind: 'track', label: `${t.name}, whole song`, text: `the instrument ${t.name}, in the whole song`, spans: [], tracks: [t.id] }; }
  const c = x.clips.get(clip), q = c && x.pats.get(c.p), chosen = new Set(notes);
  if (q && q.id === pattern && chosen.size) {
    const t = x.tracks.get(q.track), l = sounding(p, t.id, c.t, c.t + c.len).filter(h => h.c.id === c.id && chosen.has(h.m.i)), all = q.notes.filter(n => chosen.has(n.i)).length;
    if (l.length) { const a = l[0].t, b = Math.max(...l.map(h => h.t)) + 0.01, what = t.kind === 'drums' ? (all === 1 ? 'hit' : 'hits') : all === 1 ? 'note' : 'notes', line = t.kind === 'drums' ? [...new Set(l.map(h => t.rows[h.row]))].join(', ') : noteBar(p, l.slice(0, 24), key, nums(a, b)[0] * p.bar - p.bar, tail(p, t.id));
      return { kind: 'notes', label: `${all} ${what} of ${t.name}, ${bars(a, b)}`, text: `${all} ${what} of ${t.name} in ${bars(a, b)}${within(a)}: ${line}${t.kind === 'drums' ? '' : ` (positions counted from bar ${nums(a, b)[0]})`}`, spans: [[(nums(a, b)[0] - 1) * p.bar, nums(a, b)[1] * p.bar]], tracks: [t.id] }; }
  }
  const blocks = [...sel].map(id => x.clips.get(id)).filter(Boolean); if (blocks.length) {
    const ids = [...new Set(blocks.map(b => x.pats.get(b.p).track))], a = Math.min(...blocks.map(b => b.t)), b = Math.max(...blocks.map(k => k.t + k.len)), names = ids.map(id => x.tracks.get(id).name), who = names.length > 3 ? `${names.length} instruments` : names.join(', '), far = nums(a, b)[1] - nums(a, b)[0] > blocks.length * 16 + 16, sung = blocks.length < 5 && ids.length === 1 ? wordsOf(blocks.flatMap(k => x.pats.get(k.p).notes)) : '';
    return { kind: 'blocks', label: `${who}, ${bars(a, b)}`, text: `${blocks.length === 1 ? 'one block' : `${blocks.length} blocks`}: ${names.join(', ')}, ${far ? [...new Set(blocks.map(k => bars(k.t, k.t + k.len)))].slice(0, 12).join('; ') : bars(a, b)}${within(a)}${sung ? `, sung "${sung.slice(0, 200)}"` : ''}`, spans: far ? blocks.map(k => [k.t, k.t + k.len]) : [[a, b]], tracks: ids };
  }
  if (loop) { const s = p.sections.find(k => Math.abs(k.t - loop[0]) < EPS && Math.abs(k.t + k.len - loop[1]) < EPS), name = s ? `${s.name}, ` : ''; return { kind: 'marked', label: `${name}${bars(loop[0], loop[1])}`, text: `the marked part, ${name}${bars(loop[0], loop[1])}${s ? '' : within(loop[0])}`, spans: [[loop[0], loop[1]]], tracks: [] }; }
  const s = spot !== null && spot > EPS && at(spot); if (s) return { kind: 'here', label: `Where you are: ${s.name}, bar ${nums(spot, spot)[0]}`, text: `nothing is selected; the playhead stands in bar ${nums(spot, spot)[0]}, in ${s.name}`, spans: [[s.t, s.t + s.len]], tracks: [] };
  return { kind: 'song', label: 'The whole song', text: 'nothing is selected', spans: [], tracks: [] };
}
