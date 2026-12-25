import { inOrder } from '../order.js';
import { painted } from '../palette.js';
import { kindOf, facts } from '../brain/facts.js';
import { parseKey } from '../brain/keys.js';
import { checks } from '../brain/checks.js';
import { chordsOf } from '../brain/harmony.js';
import { setKey, setPart } from '../brain/corrections.js';
import { best, read } from '../arrange/cast.js';
import { arranged, asItStands, begun } from '../arrange/again.js';
import { build } from '../arrange/build.js';
import { courseIn, shapeIn } from '../arrange/shape.js';
import { FORMS, plan, secondsOf, suits, sungAs } from '../arrange/forms.js';
import { newId } from '../times.js';
import { COLORS, addClip, addNote, addPattern, addTrack, index, lengthOf, prepare, removeClips, removeTrack, resizeClip, round, setNotes, setTrack, splitClips } from '../model.js';
import { linesOf, sounding } from '../score.js';
import { isMade } from '../sing/one.js';
import { sectionOf } from '../words/fit.js';
import { voicesIn } from '../maker.js';
import { EPS, dice, isMinor, mod, near, pc, triad } from './context.js';
import { HARMONIC, TUNE, addAnswer, addPart, harmonize, keyFor, openings, chordsFor, lay, moved, stylesFor, tune } from './compose.js';
import { filled, kit, level } from './drums.js';
import { harmonic, looping } from '../loop/follow.js';
import { endings } from './finish.js';
import { hookOf } from './hooks.js';
import { alike } from './melody.js';
import { lead } from './parts.js';
import { carried, linesIn, resung, wordless as unsung } from './words.js';

const LOOP = 8, seedOf = s => [...String(s)].reduce((a, c) => (a * 33 + c.charCodeAt(0)) >>> 0, 5381);
const bare = s => s.name.replace(/\s*\([^)]*\)\s*$/, '') || s.name;

// a tune on bells or a piano is still the tune when nobody else has one
function lone(p) { const F = facts(p); if (F.tracks.some(t => TUNE.has(t.part) && t.plays.length)) return null; const l = F.tracks.filter(t => !t.mute && ['keys', 'chords', 'arp'].includes(t.part) && t.plays.length && t.poly && t.poly < 1.15 && t.perBar <= 6 && t.low >= 55); return l.length === 1 && p.brain?.parts?.[l[0].id] === undefined ? l[0].id : null; }
function look(p) {
  const F = facts(p), live = F.tracks.filter(t => !t.mute && p.patterns.some(q => q.track === t.id && q.notes.length) && index(p).lanes.get(t.id)?.length), of = f => live.filter(t => f(t.part)).map(t => t.id), clips = p.clips.filter(c => !c.mute && index(p).pats.get(c.p).notes.length);
  const tunes = of(x => TUNE.has(x) || x === 'backing'), first = tunes.length ? null : lone(p), from = clips.length ? Math.floor(Math.min(...clips.map(c => c.t)) / p.bar + 0.004) * p.bar : 0, end = clips.length ? Math.max(...clips.map(c => c.t + c.len)) : 0;
  return { F, live, tune: first ? [first] : tunes, chords: of(x => HARMONIC.has(x) && x !== 'bass').filter(id => id !== first), bass: of(x => x === 'bass'), drums: of(x => x === 'drums'), from, end, bars: Math.ceil((end - from) / p.bar - 0.004) };
}
// Accompaniments are repeated, and a tune in notes that fits a whole number of times: a hook half without its tune would be half empty. What was recorded stays as long as it is.
function even(p, L, to) {
  let q = p; const tunes = L.tune.filter(id => { const t = index(p).tracks.get(id), l = index(p).lanes.get(id).filter(c => !c.mute); return t.kind === 'notes' && l.length === 1 && (to / index(p).pats.get(l[0].p).len) % 1 < 1e-3; });
  for (const id of [...L.chords, ...L.bass, ...L.drums, ...tunes]) { const lane = index(q).lanes.get(id).filter(c => !c.mute), c = lane.at(-1);
    // several blocks in a row are one round: only the last of them made longer would play its fill bar after bar
    const start = lane[0]?.t, end = c && c.t + c.len, turns = c && (to - start) / (end - start); if (lane.length > 1 && turns > 1.5 && Math.abs(turns - Math.round(turns)) < 1e-3) { const more = []; for (let k = 1; k < Math.round(turns); k++) for (const o of lane) more.push({ ...o, id: newId(), t: round(o.t + k * (end - start)) }); q = prepare({ ...q, length: Math.max(q.length, to), clips: [...q.clips, ...more].sort((a, b) => a.t - b.t) }); continue; }
    if (!c || c.t + c.len > to - EPS || c.t + c.len < to - EPS && lane.some(o => o.t >= to)) continue; const len = index(q).pats.get(c.p).len; q = Math.abs(len / q.bar - Math.round(len / q.bar)) < 0.01 ? resizeClip(q, c.id, 'r', to) : q; } return q;
}
function inKey(p0) { const t = lone(p0), p = t ? prepare(setPart(p0, t, 'lead')) : p0, key = keyFor(p); return key ? [prepare(setKey(p, key)), `in ${key}, as your notes sound`] : [p, '']; }

const PART = { chords: 'Chords', bass: 'A bass', drums: 'A beat', melody: 'A melody', pad: 'A soft pad' };
const SUNG = 'sung-notes';
// what the page found in a recording stands beside it as notes while a part is made, so key, chords and rubs go by the voice itself
export function besideVoice(p, sung) { if (!sung?.length) return p; let [q, id] = addTrack(p, { id: SUNG, name: SUNG, kind: 'notes', role: 'lead', voices: [{ layers: [] }] }), loop; const end = Math.ceil(Math.max(...sung.map(m => m.t + m.l)) / p.bar) * p.bar; [q, loop] = addPattern(q, id, end); [q] = addClip(q, loop, 0); for (const m of sung) [q] = addNote(q, loop, m); return prepare(q); }
export const silent = p => index(p).tracks.has(SUNG) ? removeTrack(p, SUNG) : p;
export function wholeSong(p, recent) { const L = look(p); if (!L.live.length || arranged(p)) return null; const from = L.from + Math.max(LOOP, Math.min(Math.ceil(L.bars / 4) * 4, 16)) * p.bar; return song(p, L, from, recent)[0]; }
export function unworded(p) {
  const by = new Map(); for (const l of linesOf(p)) by.set(l.track, (by.get(l.track) || 0) + 1); const [track] = [...by].sort((a, b) => b[1] - a[1])[0] || []; if (!track) return []; const all = linesOf(p, 0, Infinity, { track, tune: true }).filter(l => l.text || l.syl.length > 1);
  return p.sections.flatMap((s, i) => { const l = all.filter(k => sectionOf(p, k) === i), open = l.filter(k => !k.text); return open.length && !voicesIn(p, s.t, s.t + s.len).length ? [{ section: i, name: s.name, line: open[0] }] : []; });
}
function loopSteps(p, { aims = [], sung = null, keyed = false, recent }) {
  let later = []; const L = look(p), steps = [], has = k => L[k].length > 0, main = L.tune[0], c = main && index(p).lanes.get(main).find(k => !k.mute), q = c && index(p).pats.get(c.p), alone = c && index(p).lanes.get(main).filter(k => !k.mute).length === 1, n = q ? new Set(q.notes.map(m => Math.floor(m.t / p.bar + 0.004))).size : 0;
  const bars = Math.max(LOOP, Math.min(Math.ceil(L.bars / 4) * 4, 16)), to = L.from + bars * p.bar, under = has('tune') ? 'under the melody' : has('drums') && !has('chords') && !has('bass') ? 'over the beat' : 'to go with it';
  if (alone && q.notes.length > 1 && n < LOOP && c.len < LOOP * p.bar - EPS) steps.push({ id: 'finish', ways: 3, text: `Finish the melody: ${LOOP} bars with an ending`, make: way => { const [k, said] = inKey(p), l = endings(k, { pattern: q.id, clip: c.id }), r = l[way]; return r && { project: r.project, title: `Melody finished, ${r.bars} bars`, name: r.title, note: said, from: c.t, to: c.t + r.bars * p.bar }; } });
  const part = (id, text) => ({ id, ways: Math.min(3, stylesFor(p, id).length), text, make: way => {
    const [k, heard] = inKey(besideVoice(p, voice)), said = voice ? heard.replace('your notes sound', 'your voice sounds') : heard, r = addPart(even(k, L, to), id, { from: L.from, to, way }); return r && { project: silent(r.project), title: text, name: `In the manner of ${r.style.name}`, note: said, from: L.from, to, track: r.track }; } });
  const own = id => index(p).tracks.get(id), recorded = L.live.some(t => t.kind === 'audio' && !['drums', 'perc', 'fx'].includes(t.part) && !looping(p, own(t.id))), written = L.live.some(t => t.kind === 'notes' && !['drums', 'perc', 'fx'].includes(t.part) || harmonic(p, own(t.id))), voice = recorded && Array.isArray(sung) && sung.length > 3 ? sung : null, unsure = recorded && !written && !voice && !keyed && p.brain?.key === undefined;
  if (unsure) steps.push(sung === 'busy' ? { id: 'wait', text: 'Finding the notes in your recording', wait: true } : { id: 'key', text: `In which key is your recording? The song says ${p.key}, and chords go by it`, button: 'Choose' });
  const order = has('tune') ? ['chords', 'bass', 'drums'] : has('chords') || has('bass') ? ['drums', 'bass', 'chords', 'melody'] : has('drums') ? ['chords', 'bass', 'melody'] : ['drums', 'chords'];
  for (const k of order) if (!has(k === 'melody' ? 'tune' : k) && (k === 'drums' || !unsure)) steps.push(part(k, k === 'drums' ? has('tune') || has('chords') ? 'A beat for it' : 'A beat to start with' : `${PART[k]} ${L.live.length ? under : 'to start with'}`));
  const parts = ['tune', 'chords', 'bass', 'drums'].filter(has).length; if (parts >= 3 || parts >= 2 && L.bars >= LOOP) { const l = song(p, L, to, recent); steps.splice(parts >= 4 || !steps.length ? 0 : steps.length, 0, l[0]); later = l.slice(1); }
  if (parts === 4 && L.live.length < 6 && !aims.includes('space') && !L.F.tracks.some(t => t.part === 'pad')) steps.push(part('pad', 'A soft pad behind it')); return [...steps, ...later];
}
// what somebody recorded must not vanish without a word
const playing = p => new Set(p.clips.filter(c => !c.mute).map(c => index(p).pats.get(c.p).track)), homeless = (p, q) => { const now = playing(q); return p.tracks.filter(t => !t.mute && playing(p).has(t.id) && !now.has(t.id)).map(t => t.name); };
const clock = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, SAID = { verse: 'verse', pre: 'build', hook: 'chorus', bridge: 'bridge', break: 'breakdown' };
// who has made a verse and a chorus wants a song of these two, not three minutes in which one has to look for them
function standing(p) {
  const x = asItStands(p), project = build(p, x), s = Math.round(secondsOf(p, x)), l = x.sections.filter(k => k.same && SAID[k.kind]), many = Object.entries(l.reduce((n, k) => ({ ...n, [k.kind]: (n[k.kind] || 0) + 1 }), {})).map(([k, n]) => n > 1 ? `your ${n} ${SAID[k]}${/s$/.test(SAID[k]) ? 'es' : 's'}` : `your ${SAID[k]}`), added = [x.sections[0].same ? '' : 'a beginning', x.sections.at(-1).same ? '' : 'an end'].filter(Boolean), all = [...many, ...added], said = all.length > 1 ? `${all.slice(0, -1).join(', ')} and ${all.at(-1)}` : all[0];
  return { project, title: 'A whole song', name: `${clock(s)}, ${said}`, note: 'What you made stays as it is', from: 0, to: Math.min(lengthOf(project), 16 * p.bar) };
}
function song(p, L, to, recent = []) {
  const q = prepare(even(p, L, to)), b = best(q), take = [b.from, b.to], M = read(q, take), first = suits(q, M), forms = [first, ...['pop', 'hiphop', 'ballad', 'club'].filter(f => f !== first)].slice(0, 3), bar = p.bar * 60 / p.bpm, beat = id => M.tracks.get(id).part === 'drums';
  // who sang over the loop may have meant the verse as well as the hook, so the second version takes it the other way round
  const as = sungAs(q, take), other = as === 'hook' ? 'verse' : 'hook', role = way => as && { voice: way === 1 ? other : as };
  // the first idea runs differently from the songs before, the second one differently from the first
  const usual = recent.length ? { recent } : {}, open = () => plan(q, { take, ...usual, ...role(0) }), planned = (turn, way) => !turn && way === 2 ? plan(q, { take, form: 'short', ...role(way) }) : turn ? plan(q, { take, form: FORMS.find(f => f.id === forms[(as ? turn : turn + way) % forms.length]), ...role(way) }) : !way ? open() : as ? plan(q, { take, ...usual, ...role(way) }) : plan(q, { take, recent: [...recent, shapeIn(open().sections.map(s => ({ ...s, beat: s.play.some(beat) })), bar)] });
  const lost = p.tracks.some(t => t.kind === 'audio') ? homeless(q, build(q, open())) : []; return forms.map((_, turn) => ({ id: turn ? `song:${turn}` : 'song', ways: 3, text: turn ? `Another course: ${FORMS.find(f => f.id === forms[turn]).name.toLowerCase()}` : lost.length ? `Make it a song. ${lost.join(' and ')} would not be in it` : 'Make it a song', make: way => {
    if (!turn && !way && begun(p)) return standing(p);
    const x = planned(turn, way), s = Math.round(secondsOf(q, x)), project = p.tint === undefined ? inOrder(build(q, x)) : painted(inOrder(build(q, x)), COLORS), hook = project.sections.find(k => k.hook) || project.sections[0], lead = Math.min(4 * p.bar, hook.t);
    return { project, title: 'A whole song', name: `${clock(s)}, ${courseIn(x, bar, beat)}`, note: homeless(q, project).map(n => `Without ${n}`).join('. ') || (as ? `Your voice is the ${x.voice}` : FORMS.find(f => f.id === x.form)?.about || ''), from: hook.t - lead, to: hook.t + Math.min(hook.len, 8 * p.bar) }; } }));
}

export const inside = (p, id, s) => sounding(p, id, s.t, s.t + s.len).filter(m => m.t >= s.t - EPS).map(m => ({ t: round(m.t - s.t), n: m.n, l: round(Math.min(m.m.l, s.t + s.len - m.t)), v: m.m.v ?? 1, x: m.m.x || 0, ...carried(m.m) }));
export function emptied(p, id, s) { let q = p; for (const at of [s.t, s.t + s.len]) q = splitClips(q, index(q).lanes.get(id).map(c => c.id), at)[0]; return removeClips(q, index(q).lanes.get(id).filter(c => c.t >= s.t - EPS && c.t < s.t + s.len - EPS).map(c => c.id)); }
export const heardAt = (p, from) => { const l = chordsOf(p); return t => l.findLast(c => c.at <= from + t + 0.02 && c.name) || null; };

// [beat, length] for two bars each. One rhythm for every bridge is what gives away that the same hand wrote all songs
const TALK = { 4: [[[[0.5, 0.5], [1, 0.5], [1.5, 1], [2.5, 0.5], [3, 1]], [[0, 1.5], [1.5, 0.5], [2, 1.75]]], [[[1.5, 0.5], [2, 1.5], [3.5, 0.5]], [[0, 1], [1, 2]]], [[[0, 1], [1, 1], [2, 1], [3, 1]], [[0, 3]]], [[[0, 0.75], [0.75, 0.75], [1.5, 0.5], [2, 1.75]], [[0.5, 0.5], [1, 0.5], [1.5, 2.25]]], [[[0, 0.5], [0.5, 0.5], [1, 1], [2.5, 0.5], [3, 0.5], [3.5, 0.5]], [[0, 2.5]]], [[[1, 1], [2, 0.5], [2.5, 1.5]], [[1, 0.5], [1.5, 0.5], [2, 1.75]]]],
  3: [[[[0, 1.5], [1.5, 0.5], [2, 1]], [[0, 2.5]]], [[[1, 0.5], [1.5, 0.5], [2, 1]], [[0, 1], [1, 1.75]]], [[[0, 0.5], [0.5, 0.5], [1, 2]], [[0, 1], [1, 1], [2, 0.75]]]], 2: [[[[0, 2 / 3], [2 / 3, 1 / 3], [1, 1 / 3], [4 / 3, 2 / 3]], [[0, 1.5]]], [[[1 / 3, 1 / 3], [2 / 3, 1 / 3], [1, 1]], [[0, 2 / 3], [2 / 3, 1]]], [[[0, 1], [1, 1 / 3], [4 / 3, 1 / 3], [5 / 3, 1 / 3]], [[0, 1.6]]]] };
const OTHER = ', other chords';
function bridge(p, S, F) {
  const s = S.find(k => k.kind === 'bridge' || k.kind === 'break'), hook = S.find(k => k.kind === 'hook'), key = parseKey(p.key); if (!s || !hook || s.len < p.bar * 4 - EPS || p.clips.some(c => c.t >= s.t - EPS && c.t < s.t + s.len - EPS && index(p).pats.get(c.p).name.includes(OTHER)) || ['bridge', 'break'].some(k => marked(p, k).some(q => heardIn(p, q, [s])))) return null; const row = k => Array.from({ length: Math.min(Math.round(k.len / p.bar), LOOP) }, (_, i) => heardAt(p, k.t)(i * p.bar)?.root ?? null), a = row(s), b = row(hook), known = l => l.filter(x => x === null || b.includes(x)).length / l.length; 
  // before a hook in a higher key the last two beats already belong to that key
  const after = F.sections.find(k => Math.abs(k.from - s.t - s.len) < EPS), door = after?.hook && after.key ? s.len - 2 : Infinity, free = door < Infinity ? a.slice(0, -1) : a; if (!free.some(x => x !== null) || known(free) < 0.8) return null;
  const roots = l => l.map(d => triad(key, d).root), rows = (isMinor(key) ? [[6, 3, 4, 5], [4, 6, 7, 5], [3, 7, 6, 5]] : [[6, 3, 4, 5], [4, 6, 2, 5], [2, 6, 4, 5]]).filter(l => known(roots(l).slice(0, Math.min(free.length, 4))) < 0.8), playing = F.tracks.filter(t => t.kind === 'notes' && (HARMONIC.has(t.part) || TUNE.has(t.part)) && !t.mute && inside(p, t.id, s).length); if (!rows.length || !playing.some(t => HARMONIC.has(t.part))) return null;
  const talk = (id, way) => { const l = TALK[p.bar]; if (!l) return null; const sung = inside(p, id, hook), one = [0, 1].map(b => sung.filter(m => Math.floor(m.t / p.bar + 0.004) === b).map(m => ({ t: m.t - b * p.bar }))), own = l.map(r => r.map(b => b.map(([t, len]) => ({ t, l: len, v: 0.95 })))).filter(r => alike(r[0], one[0]) < 0.75), from = own.length > 1 ? own : l.map(r => r.map(b => b.map(([t, len]) => ({ t, l: len, v: 0.95 })))), roll = dice(seedOf(`${p.title} ${p.genre} ${sung.slice(0, 12).map(m => `${m.n} ${m.t}`)}`)), a = Math.floor(roll() * from.length), b = Math.floor(roll() * l.length); return [from[(a + way) % from.length][0], l[(b + way * 2) % l.length][1].map(([t, len]) => ({ t, l: len, v: 0.95 }))]; };
  const ushered = (made, had) => door === Infinity ? made : [...made.filter(m => m.t < door - EPS).map(m => m.t + m.l > door ? { ...m, l: round(door - m.t) } : m), ...had.filter(m => m.t >= door - EPS)];
  return { id: 'bridge', ways: rows.length, text: `Other chords in the ${s.kind === 'bridge' ? 'bridge' : 'break'}`, make: way => {
    const bars = Math.round(s.len / p.bar), was = heardAt(p, s.t), five = mod(key.tonic + 7, 12), now = t => { const i = Math.min(Math.floor(t / p.bar + 0.004), bars - 1), d = i === bars - 1 ? 5 : rows[way % rows.length][i % 4], c = triad(key, d); return d === 5 && i === bars - 1 && isMinor(key) ? { ...c, pcs: new Set([five, mod(five + 4, 12), mod(five + 7, 12)]) } : c; }; let q = p;
    for (const t of playing) { const notes = inside(p, t.id, s), tr = index(p).tracks.get(t.id).tr || 0, mean = notes.reduce((x, m) => x + m.n, 0) / notes.length, to = TUNE.has(t.part) ? tune({ key, p, bars, chord: now, rhythm: talk(t.id, way) || Array.from({ length: bars }, (_, i) => notes.filter(m => Math.floor(m.t / p.bar + 0.004) === i).map(m => ({ t: m.t - i * p.bar, l: m.l, v: m.v }))), centre: mean + 2, seed: seedOf(p.week) + way + 5, home: false }) : moved(notes, t.part, was, now, key, p.bar); const lines = TUNE.has(t.part) ? linesIn(p, t.id, s.t, s.t + s.len) : []; q = lay(emptied(q, t.id, s), t.id, ushered(to, notes).map(m => ({ ...(lines.length ? unsung(m) : m), n: m.n - tr })), s.t, s.len, `${bare(s)}${OTHER}`)[0]; if (lines.length) q = resung(prepare(q), t.id, s.t, s.t + s.len, lines); }
    return { project: q, title: `Other chords in the ${s.kind === 'bridge' ? 'bridge' : 'break'}`, note: 'so that the last hook comes as news', from: s.t, to: Math.min(s.t + s.len + p.bar * 2, lengthOf(p)) }; } };
}
function fillBefore(p, S, F) {
  if (!F.drums || F.drums.snare === null) return null; const id = F.drums.track, t = index(p).tracks.get(id), rowed = l => l.map(m => ({ ...m, row: t.voices[m.x].row ?? 0 })), flat = l => l.map(m => `${m.t.toFixed(2)}/${m.row}`).sort().join(), bar = at => rowed(inside(p, id, { t: at, len: p.bar }));
  const s = S.find((k, i) => k.kind === 'hook' && i && k.t >= p.bar * 2 && bar(k.t - p.bar).length > 2 && flat(bar(k.t - p.bar)) === flat(bar(k.t - 2 * p.bar))); if (!s) return null;
  return { id: 'fill', ways: 2, text: `A drum fill into ${bare(s)}`, make: way => { const at = s.t - p.bar, l = bar(at), c = { bar: p.bar, compound: p.bar === 2, notes: l, track: t }, k = kit(t.rows), notes = filled(c, l, { ...k, snare: k.snare < 0 ? F.drums.snare : k.snare }, way, level(c, F.drums.snare)).map(m => ({ t: m.t, l: m.l, v: m.v, n: m.n ?? 60, x: m.i === undefined && m.x === undefined ? t.voices.findIndex(v => (v.row ?? 0) === m.row) : m.x })); return { project: lay(emptied(p, id, { t: at, len: p.bar }), id, notes, at, p.bar, 'Fill')[0], title: `A drum fill into ${bare(s)}`, note: '', from: Math.max(s.t - p.bar * 4, 0), to: s.t + p.bar * 2 }; } };
}
// a hook lifts more when the verse before it stood on other ground
function verseChords(p, S, F) {
  const mine = placed(p, S, 'verse', S.filter(s => s.kind === 'verse'), { text: 'Music of its own for the verse' }); if (mine) return mine;
  const verses = S.filter(s => s.kind === 'verse' && s.len >= 4 * p.bar - EPS), hook = S.find(s => s.kind === 'hook'), backing = F.tracks.filter(t => t.kind === 'notes' && HARMONIC.has(t.part) && !t.mute), tunes = new Set(F.tracks.filter(t => t.kind === 'notes' && TUNE.has(t.part) && !t.mute).map(t => t.id)); if (!verses.length || !hook || !backing.length || !tunes.size) return null; const ids = new Set(backing.map(t => t.id)); if (p.patterns.some(q => ids.has(q.track) && verses.some(v => q.name.replace(/ \(\d+\)$/, '') === bare(v)))) return null;
  const n = s => Math.min(Math.round(s.len / p.bar), LOOP), row = s => Array.from({ length: n(s) }, (_, i) => heardAt(p, s.t)(i * p.bar)?.root ?? null), b = row(hook), like = l => Math.max(...b.map((_, k) => l.filter((x, i) => x === b[(i + k) % b.length]).length / l.length)); if (like(row(verses[0])) < 0.7) return null;
  const own = prepare({ ...p, tracks: p.tracks.filter(t => tunes.has(t.id)), patterns: p.patterns.filter(q => tunes.has(q.track)), clips: p.clips.filter(c => tunes.has(index(p).pats.get(c.p).track)) }), rows = [1, 2, 0].map(way => verses.map(s => harmonize(own, s.t, s.t + s.len, way))).filter(l => l.every(r => like(r.slice(0, LOOP).map(c => c.root)) <= 0.63)); if (!rows.length) return null; let made = null;
  return { id: 'verse', ways: rows.length, text: 'Chords of its own for the verse', make: way => { const s = verses[0]; made ||= rows.map(l => dressed(l)).sort((x, y) => clashing(x) - clashing(y)); return { project: made[way % made.length], title: 'Chords of its own for the verse', note: 'so that the hook opens up', from: s.t, to: Math.min(s.t + LOOP * p.bar, s.t + s.len) }; } };
  function dressed(l) { let q = p; verses.forEach((s, v) => { const chords = l[v], was = heardAt(p, s.t), now = t => chords[Math.min(Math.floor(t / p.bar + 0.004), chords.length - 1)]; for (const t of backing) { const notes = inside(p, t.id, s), tr = index(p).tracks.get(t.id).tr || 0; if (notes.length) q = lay(emptied(q, t.id, s), t.id, moved(notes, t.part, was, now, parseKey(p.key), p.bar).map(m => ({ ...m, n: m.n - tr })), s.t, s.len, bare(s))[0]; } }); return prepare(q); }
}
// one raised note sounds like a slip: the line has to climb to its peak and come down from it
function climbing(l, peak, up, key, at) {
  const line = l.filter(m => !l.some(o => Math.abs(o.t - m.t) < 0.05 && o.n > m.n)), i = line.indexOf(peak), to = new Map([[peak, up]]), fit = (m, want) => { const c = at(m.t), good = n => key.pcs.has(pc(n)) && (m.l < 0.9 || !c || (c.full || c.pcs).has(pc(n))); return [0, -1, 1, -2, 2, -3].map(d => want + d).find(n => good(n) && n < up) ?? m.n; };
  let last = up; for (const m of [line[i - 1], line[i - 2]]) { if (!m || peak.t - m.t > 4 || last - m.n <= 5) break; const n = Math.max(fit(m, last - 4), m.n); to.set(m, n); last = n; } last = up; for (const m of [line[i + 1], line[i + 2]]) { if (!m || m.t - peak.t > 5 || last - m.n <= 5) break; const n = Math.max(fit(m, last - 4), m.n); to.set(m, n); last = n; } return l.map(m => to.has(m) ? { ...m, n: to.get(m) } : m);
}
// a last hook in a higher key, or one that comes back after a false ending, is the song's one event already
const eventful = (p, S, F) => { const hooks = F.sections.filter(s => s.hook); return Boolean(hooks.at(-1)?.key) || hooks.some(s => /once more/i.test(s.name)); };
// the last whole hook: a last line that is sung again behind it is only its echo
function summit(p, S, F) {
  if (F.sections.filter(s => s.hook).at(-1)?.key) return null;
  if (p.patterns.some(q => String(q.part || '').split(/\s+/).includes('last') && index(p).uses.get(q.id)?.length)) return null;
  const hooks = S.filter(s => s.kind === 'hook'), s = hooks.findLast(k => k.len >= 8 * p.bar - EPS) || hooks.at(-1), tune = F.tracks.find(t => TUNE.has(t.part) && t.kind === 'notes' && !t.mute); if (hooks.length < 2 || !tune || s.len < 4 * p.bar - EPS) return null; const all = hooks.flatMap(h => inside(p, tune.id, h)), top = Math.max(...S.flatMap(k => inside(p, tune.id, k)).map(m => m.n)), K = parseKey(p.key), at = heardAt(p, s.t), l = inside(p, tune.id, s), highest = n => !l.some(o => Math.abs(o.t - n.t) < 0.05 && o.n > n.n);
  if (Math.max(...inside(p, tune.id, s).map(m => m.n)) > Math.max(...S.filter(k => k !== s).flatMap(k => inside(p, tune.id, k)).map(m => m.n))) return null; const second = Math.max(...l.filter(m => m.t >= s.len / 2 - EPS).map(m => m.n)), spots = l.filter(m => m.n === second && m.t >= s.len / 2 - EPS && m.t < s.len - p.bar - EPS && m.l >= 0.45 && highest(m)).flatMap(m => { const c = at(m.t), up = c && [1, 2, 3, 4, 5].map(d => top + d).find(n => (c.full || c.pcs).has(pc(n)) && n <= (tune.part === 'vocal' || top <= 79 || l.some(m => m.w) ? 79 : 84)); return up && up - m.n <= 9 ? [{ m, up }] : []; }).sort((a, b) => b.m.t - a.m.t).slice(0, 1); if (!spots.length) return null;
  return { id: 'summit', ways: spots.length, text: `A new highest note in ${bare(s)}`, make: way => { const { m, up } = spots[way % spots.length], tr = index(p).tracks.get(tune.id).tr || 0; return { project: lay(emptied(p, tune.id, s), tune.id, climbing(l, m, up, K, at).map(o => ({ ...o, n: o.n - tr })), s.t, s.len, bare(s))[0], title: `A new highest note in ${bare(s)}`, name: `In bar ${Math.floor((s.t + m.t) / p.bar + 0.004) + 1}`, note: 'kept for the end', from: s.t + Math.max(Math.floor(m.t / p.bar) - 2, 0) * p.bar, to: Math.min(s.t + (Math.floor(m.t / p.bar) + 2) * p.bar, s.t + s.len) }; } };
}
// a song can bring loops along that no block plays yet (pattern.part): written for it, they are better than anything made up here
const marked = (p, part) => p.patterns.filter(q => String(q.part || '').split(/\s+/).includes(part) && q.notes.length);
// what the Arranger had before it when it built the song has had its turn, whatever became of it (`used`, arrange/build.js)
const waiting = (p, part) => marked(p, part).filter(q => !index(p).uses.get(q.id)?.length && !/\bused\b/.test(q.part));
// The Arranger builds with such a loop, too, but plays copies of it, cut or in another key: then it waits no longer
const heardIn = (p, q, sections) => sections.some(s => [0, Math.max(q.len - s.len, 0)].some(from => { const l = q.notes.filter(n => n.t >= from - EPS && n.t < from + s.len - EPS), now = inside(p, q.track, s), moved = [0, 1, 2].map(by => l.filter(n => now.some(m => Math.abs(m.t - n.t + from) < 0.06 && m.n === n.n + by)).length); return l.length > 0 && Math.max(...moved) > l.length * 0.7; }));
function placed(p, S, part, sections, more) {
  const loops = waiting(p, part); sections = sections.filter(s => !loops.some(l => marked(p, 'last').some(q => q.track === l.track && heardIn(p, q, [s])))); if (!sections.length || loops.every(q => heardIn(p, q, sections))) return null; return { id: part, ways: 1, ...more, make: () => { let q = p; for (const s of sections) for (const l of loops) [q] = addClip(emptied(q, l.track, s), l.id, s.t, { len: s.len }); const [s] = sections; return { project: q, title: more.text, note: '', from: s.t, to: s.t + Math.min(s.len, LOOP * p.bar) }; } };
}
function answer(p, S, F) {
  const own = placed(p, S, 'answer', S.filter(s => s.kind === 'hook').slice(waiting(p, 'answer').some(q => /\bhook\b/.test(q.part)) ? 0 : 1), { text: 'A second voice that answers in the hook' }); if (own) return own;
  const hooks = S.filter(s => s.kind === 'hook' && s.len >= 4 * p.bar - EPS), tune = F.tracks.find(t => TUNE.has(t.part) && t.kind === 'notes' && !t.mute && t.poly < 1.6); if (!hooks.length || !tune || F.tracks.some(t => t.part === 'backing' && !t.mute && t.plays.length) || !hooks.some(s => openings(p, tune.id, s).length >= 2)) return null;
  return { id: 'answer', ways: 3, text: 'A second voice that answers the melody in the hook', make: way => { const r = addAnswer(p, { sections: hooks, tuneId: tune.id, way }); return r && { project: r.project, title: 'A second voice in the hook', name: `In the manner of ${r.style.name}`, note: 'only where the melody leaves room', from: hooks[0].t, to: hooks[0].t + Math.min(hooks[0].len, 8 * p.bar) }; } };
}
// louder is no surprise by the third hook: once, the floor goes away and comes back
function drop(p, S, F) {
  const hooks = S.filter(s => s.kind === 'hook'), s = hooks.at(-1); if (hooks.length < 2 || s.len < 8 * p.bar - EPS || /\bdrop\b/i.test(s.name) || eventful(p, S, F)) return null; const out = F.tracks.filter(t => ['drums', 'bass', 'perc'].includes(t.part) && !t.mute), stays = way => Boolean((seedOf(p.week) + way) % 2), at = { t: s.t, len: 2 * p.bar }, on = out.filter(t => inside(p, t.id, at).length); if (!out.some(t => t.part === 'drums') || Array.from({ length: Math.round(s.len / p.bar) }, (_, i) => i).some(i => !out.some(t => t.part === 'drums' && inside(p, t.id, { t: s.t + i * p.bar, len: p.bar }).length)) || !F.tracks.some(t => TUNE.has(t.part) && inside(p, t.id, at).length)) return null;
  return { id: 'drop', ways: 2, text: `${bare(s)}: two bars almost alone, then everybody`, make: way => { let q = p; for (const t of on) if (stays(way) ? t.part !== 'bass' : true) q = emptied(q, t.id, at); return { project: q, title: `${bare(s)} begins almost alone`, name: stays(way) ? 'The bass stays' : 'Without bass and drums', note: 'so that its third bar hits', from: Math.max(s.t - 2 * p.bar, 0), to: s.t + 6 * p.bar }; } };
}
function ending(p, S, F) {
  const end = round(Math.ceil(lengthOf(p) / p.bar - 0.004) * p.bar), last = S.at(-1); if (!last || last.kind === 'outro' || !F.tracks.some(t => !t.mute && inside(p, t.id, { t: end - p.bar, len: p.bar }).length)) return null;
  return { id: 'ending', ways: 1, text: 'An ending that rings out', make: () => {
    const key = parseKey(p.key), home = triad(key, 1), len = 2 * p.bar; let q = { ...p, length: Math.max(p.length, end + len), sections: [...p.sections, { name: 'Outro', t: end, len, i: Math.max(-1, ...p.sections.map((s, i) => s.i ?? i)) + 1 }] };
    for (const t of F.tracks) { const l = inside(p, t.id, { t: Math.max(end - 4 * p.bar, 0), len: Math.min(4 * p.bar, end) }), T = index(p).tracks.get(t.id), tr = T.tr || 0; if (t.mute || !l.length) continue; let notes = null;
      if (t.part === 'drums') { const k = kit(T.rows), rows = [k.kick, k.crash >= 0 ? k.crash : k.open].filter(r => r >= 0), v = r => T.voices.findIndex(x => (x.row ?? 0) === r); notes = rows.map(r => ({ t: 0, l: 0.25, n: l.find(m => m.x === v(r))?.n ?? 60, x: v(r) })); }
      else if (HARMONIC.has(t.part)) { const at = l.at(-1).t, g = [...new Set(l.filter(m => m.t > at - p.bar).map(m => m.n))].slice(0, 4), to = t.part === 'bass' ? [near(g[0], home.root)] : lead(g, null, home, Math.min(...g) - 3, Math.max(...g) + 3); notes = [...new Set(to)].map(n => ({ t: 0, l: len * 0.7, n, v: 0.95, x: 0 })); }
      else if (TUNE.has(t.part)) notes = [{ t: 0, l: len * 0.6, n: near(l.at(-1).n, key.tonic), x: 0 }];
      if (notes?.length) q = lay(q, t.id, notes.map(m => t.part === 'drums' ? m : { ...m, n: m.n - tr }), end, len, 'Ending')[0]; }
    return { project: q, title: 'An ending that rings out', note: '', from: Math.max(end - 4 * p.bar, 0), to: end + len }; } };
}
// what the person added to one hook is most likely meant for all of them, but only they can say so
function everywhere(p, S, F, was) {
  // in a song of one's own, what one hook has and another lacks is the arrangement, not an oversight
  if (!was) return [];
  const hooks = S.filter(s => s.kind === 'hook'), old = index(was), isNew = c => !old.clips.has(c.id); if (hooks.length < 2) return []; return F.tracks.filter(t => !t.mute && !['drums', 'fx'].includes(t.part) && !isMade(t.id)).flatMap(t => {
    const lane = index(p).lanes.get(t.id).filter(c => !c.mute && index(p).pats.get(c.p).notes.length), of = s => lane.filter(c => c.t >= s.t - EPS && c.t + c.len <= s.t + s.len + EPS), none = hooks.filter(s => !lane.some(c => c.t < s.t + s.len - EPS && c.t + c.len > s.t + EPS)), from = hooks.find(s => of(s).some(isNew)); if (!from || !none.length || none.length + 1 !== hooks.length) return [];
    const word = bare(from).replace(/\s*\d+$/, '').toLowerCase(), text = `${t.name} in ${none.length > 1 ? `the other ${word}${/s$/.test(word) ? 'es' : 's'}` : `the other ${word}`}, too`; return [{ id: `all:${t.id}`, ways: 1, text, make: () => { let q = p; for (const s of none) for (const c of of(from)) { const at = c.t - from.t, { id, p: pat, t: _, len, ...rest } = c; if (at < s.len - EPS) [q] = addClip(q, pat, s.t + at, { ...rest, len: round(Math.min(len, s.len - at)) }); } return { project: q, title: text, note: '', from: none[0].t, to: none[0].t + Math.min(none[0].len, 8 * p.bar) }; } }];
  });
}
export function elsewhere(p, was) { const F = facts(p); return everywhere(p, p.sections.map((s, i) => ({ ...s, kind: F.sections[i]?.kind || kindOf(s.name) })), F, was); }
const clashing = p => checks(p).reduce((a, c) => a + c.weight * c.bars.length, 0);
function rubs(p, was) {
  const key = c => `${c.kind} ${c.tracks} ${c.notes}`, old = new Set(was ? checks(was).map(key) : []); return checks(p).filter(c => c.weight >= 0.6 && !old.has(key(c))).slice(0, 2).map(c => ({ id: `rub:${key(c)}`, ways: 1, text: c.text, make: () => {
    const id = key(c); let q = p, name = '', count = 0; for (; count < 8; count++) { const left = checks(q).find(x => key(x) === id), r = left && eased(q, left); if (!r) break; q = r.q; ({ name } = r); }
    return count ? { project: q, title: `${count > 1 ? `${count} notes` : 'One note'} of ${name} moved`, note: c.text, from: Math.max(Math.floor(c.at / p.bar) - 1, 0) * p.bar, to: Math.min((Math.floor(c.at / p.bar) + 3) * p.bar, lengthOf(p)) } : null; } }));
}
function eased(p, c) {
  const K = parseKey(p.key), now = clashing(p); let top = null; for (const id of c.tracks) for (const s of sounding(p, id, c.at - 0.05, c.at + c.len)) for (const d of [-2, -1, 1, 2]) { const q0 = index(p).pats.get(s.c.p), n = s.m.n + d; if (s.t > c.at + 0.05 || !K.pcs.has(pc(s.n + d))) continue; const q = prepare(setNotes(p, q0.id, q0.notes.map(m => m.i === s.m.i ? { ...m, n } : m))), left = clashing(q); if (left < now - 0.2 && (!top || left + Math.abs(d) * 0.1 < top.cost)) top = { q, cost: left + Math.abs(d) * 0.1, name: index(p).tracks.get(id).name }; } return top;
}
function noticed(p, outstanding) {
  return outstanding.filter(o => o.kind === 'look' && o.do && (!o.do.key || keyFor(p)) && !/^(lift|check|silent|idle|mute)/.test(o.id)).map(o => ({ id: `look:${o.id}`, ways: 1, text: o.do.key ? `${o.text}. Go by the notes` : o.do.unsolo ? 'Let all instruments be heard: solo off' : o.text, make: () => {
    let q = p; if (o.do.key) q = setKey(p, o.do.key); for (const id of o.do.unsolo || []) q = setTrack(q, id, { solo: false }); return { project: q, title: o.do.key ? `The key is ${o.do.key}` : o.do.unsolo ? 'Solo off' : 'Switched on', note: '', from: 0, to: Math.min(lengthOf(p), 8 * p.bar) }; } }));
}
// Runs after every edit: what takes long has to wait for make().
export function nextSteps(p, { aims = [], outstanding = [], was = null, sung = null, keyed = false, words = false, tunes = false, recent } = {}) {
  if (!p || p.bar <= 0) return []; const own = /^o/.test(p.week); if (!arranged(p)) return own ? loopSteps(p, { aims, sung, keyed, recent }) : []; const F = facts(p), S = p.sections.map((s, i) => ({ ...s, kind: F.sections[i]?.kind || kindOf(s.name) }));
  const H = own && hookOf(p), bareHook = H && !H.why && !H.voice && !(H.track && sounding(p, H.track, H.from, H.from + H.bars * p.bar).length) ? { id: 'tunes', text: `${bare(H.spans[0])} has no tune yet. Hear five`, button: 'Show' } : null;
  // before the words: they are written over the tune that stays
  const others = tunes && own && !bareHook && !H?.voice && H?.track && !linesOf(p).length ? { id: 'tunes', text: `Hear five other tunes for ${bare(H.spans[0])}, over your band`, button: 'Show' } : null;
  // words go over a tune that is there; a recording has its own
  const wordless = words && own && !bareHook && H?.track && !p.tracks.some(t => t.kind === 'audio') && !linesOf(p).length ? { id: 'words', text: 'Your song has no words yet: write some', button: 'Write' } : null;
  return [bareHook, others, wordless, ...noticed(p, outstanding), ...(own || was && was !== p ? [...everywhere(p, S, F, was), ...rubs(p, was)] : []), ...(own ? [verseChords(p, S, F), bridge(p, S, F), answer(p, S, F), summit(p, S, F), drop(p, S, F), fillBefore(p, S, F), ending(p, S, F)] : [])].filter(Boolean);
}
