import * as M from '../model.js';
import * as B from '../bend.js';
import * as R from '../rack/steps.js';
import { hearKey, simpleKey } from '../brain/keys.js';
import { DRUMS as DRUM } from '../sounds/library.js';
import { namedKind } from '../sounds/folder/words.js';

const round = M.round, clamp = (x, a, b) => Math.min(Math.max(x, a), b), MANY = 60, STEP = 0.25, count = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;
const NAMELESS = /^(flex|3x ?osc|sytrus|harmor|harmless|sampler|serum|vital|massive|nexus|kontakt|omnisphere|sylenth\d?|purity|fpc|audio clip|channel|untitled|simple?synth|gms|sakura|morphine|poizone|toxic biohazard|directwave|fruity .*|bass ?boom|mini ?synth|autogun|ogun|sawer|transistor bass)( ?\(.*\))?[ #\d]*$/i;
export const baseOf = path => path.replace(/\\/g, '/').split('/').pop();
/** drums that lie on the keys of one channel: a drum machine, or a channel called "Drums" */
const machine = (c, notes) => /^fpc\b/i.test(c.plugin) || /\b(drum ?(kit|machine)|drums|beat)\b/i.test(c.name) && new Set(notes.map(n => n.n)).size > 1;
const PIECES = [[[35, 36], 'kick', 'Kick'], [[37], 'rim', 'Rim'], [[38, 40], 'snare', 'Snare'], [[39], 'clap', 'Clap'], [[42, 44], 'hat', 'Hat'], [[46], 'open hat', 'Open hat'], [[41, 43, 45, 47, 48, 50], 'tom', 'Tom'], [[49, 51, 52, 53, 55, 57, 59], 'cymbal', 'Cymbal']], pieceOf = n => PIECES.find(([l]) => l.includes(n)) || [[], 'perc', 'Percussion'];
const spoken = text => text.replace(/\.\w{2,4}$/, '').replace(/^[^:]*:\s*/, '').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_\-.#()[\]]+/g, ' ').replace(/break ?beats?|break(?=\b)/gi, ' ').replace(/bassdrums?/gi, 'bass drum').replace(/bell/gi, ' bell').replace(/\b(?!808|909|707|606)\d+\b/g, ' ').replace(/\s+/g, ' ').trim();
/** the names by which a channel can be recognised, the clearest first: [name, path that tells its kind] */
export const namesOf = c => [[c.name, c.name], [c.sample && baseOf(c.sample), c.sample.replace(/\\/g, '/')], [c.plugin, c.plugin]].filter(([s]) => s && !NAMELESS.test(s.trim())).map(([s, path]) => [spoken(s), path.replace(/^[^:/]{3,}:\s*/, '').split('/').map((x, i, l) => i === l.length - 1 ? spoken(x) : x.replace(/break ?beats?/gi, '')).join('/')]).filter(([s]) => s);
const middle = l => [...l].sort((a, b) => a - b)[l.length >> 1];
function chosen(c, notes, find, own) {
  const mine = own.get(c.id); if (mine) return { sound: mine, own: true };
  const low = middle(notes.map(n => n.n)), pitches = new Set(notes.map(n => n.n)).size, one = new Set(notes.map(n => n.n)).size === 1, together = new Set(notes.map(n => n.t)).size < notes.length * 0.7;
  for (const [name, path] of namesOf(c)) { const kind = namedKind(path), [hit] = find(name, ['sample', 'loop'].includes(kind) ? {} : { kind }); if (hit && !(DRUM.has(hit.sound.kind) && pitches > 4)) return { sound: hit.sound, by: name }; }
  const kind = one && c.kind === 'sampler' ? 'perc' : low < 48 ? 'bass' : together ? 'keys' : 'lead'; return { sound: find(kind)[0].sound, by: null, kind };
}
/** FL plays a slide as a note of its own that pulls the notes sounding then to its pitch. Here that is a line in the note itself */
export function slid(notes) {
  const out = notes.filter(n => !n.slide).map(n => ({ ...n })), left = []; let turned = 0;
  for (const s of notes.filter(n => n.slide).sort((a, b) => a.t - b.t)) {
    const on = out.filter(n => n.color === s.color && n.t <= s.t + 1e-3 && n.t + n.l > s.t + 0.01); if (!on.length) { left.push(s); continue; } turned++;
    for (const n of on) { const l = n.points ||= [[0, 0]], at = Math.max(s.t - n.t, 0), end = Math.min(at + Math.max(s.l, 0.02), n.l); if (at > l.at(-1)[0] + 0.01) l.push([at, l.at(-1)[1], 0]); if (end > at + 0.01) l.push([end, s.n - n.n, 0]); else l.at(-1)[1] = s.n - n.n; }
  }
  return { notes: out, turned, lost: left.length };
}
const most = (list, least = 0) => list.reduce((a, b) => Math.max(a, b), least);
const colourful = c => { if (!c) return false; const v = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)); return Math.max(...v) - Math.min(...v) > 40; };

/**
 * An FL Studio project as a song. find(words) -> [{sound}] from the library, put = its put(); own: Map channel -> sound, for the samples that are there.
 * -> {project, rows: [{state: 'same' | 'other' | 'missing' | 'fx', name, text, channel?, track?, row?}], audio: [{channel, name, file, at}]}
 */
export function songOf(flp, { find, put, own = new Map(), week, title }) {
  const rows = [], tell = (state, name, text, more = {}) => rows.push({ state, name, text, ...more }), bpm = clamp(flp.bpm || 140, 40, 260), three = flp.meter && flp.meter[1] === 4 && flp.meter[0] >= 2 && flp.meter[0] <= 7, beats = three ? flp.meter[0] : 4;
  const channels = new Map(flp.channels.map(c => [c.id, c])), byPattern = new Map(flp.patterns.map(q => [q.id, q])), notesOf = new Map(), heard = new Set(flp.blocks.filter(b => b.pattern).map(b => b.pattern)), loose = !heard.size, blocks = flp.blocks.filter(b => b.pattern && byPattern.get(b.pattern)?.notes.length && b.len > 0.001);
  if (loose) { let t = 0; for (const q of flp.patterns) if (q.notes.length) { const len = Math.max(Math.ceil(most(q.notes.map(n => n.t + Math.min(n.l, 0.1))) / beats - 1e-3), 1) * beats; blocks.push({ t, len, pattern: q.id, from: 0, row: 0, mute: false }); t += len; heard.add(q.id); } }
  for (const q of flp.patterns) if (heard.has(q.id)) for (const n of q.notes) { if (!notesOf.has(n.channel)) notesOf.set(n.channel, []); notesOf.get(n.channel).push(n); }
  const played = [...notesOf].map(([id, notes]) => ({ c: channels.get(id) || { id, name: `Channel ${id + 1}`, plugin: '', sample: '', kind: 'sampler', on: true, vol: 1, pan: 0 }, notes })).filter(x => x.c.kind !== 'automation').sort((a, b) => a.c.id - b.c.id).flatMap(x => { if (!machine(x.c, x.notes)) return [x]; const by = new Map(); for (const n of x.notes) { const p = pieceOf(n.n); if (!by.has(p[1])) by.set(p[1], { ...x, piece: p, notes: [] }); by.get(p[1]).notes.push(n); } return [...by.values()]; }).map(x => x.piece ? { ...x, sound: find(x.piece[1], { kind: x.piece[1] })[0].sound, by: x.piece[2] } : x).map(x => x.sound ? x : ({ ...x, ...chosen(x.c, x.notes, find, own) })), drums = played.filter(x => DRUM.has(x.sound.kind)), others = played.filter(x => !DRUM.has(x.sound.kind));
  let p = M.emptySong({ week, title: title || flp.title || 'FL Studio project', genre: flp.genre, bpm, key: 'C minor', bar: beats, meter: `${beats}/4` }), kit = null; const place = new Map(), keyOf = x => x.piece ? `${x.c.id} ${x.piece[1]}` : x.c.id, called = x => x.piece ? `${named(x.c)}: ${x.piece[2]}` : named(x.c), named = c => c.name || spoken(c.sample ? baseOf(c.sample) : c.plugin) || `Channel ${c.id + 1}`;
  for (const x of drums) { let id; [p, id] = put(p, kit, x.sound.id, kit ? { row: 'new', name: called(x).slice(0, 40) } : { name: 'Drums' }); if (!kit) { kit = id; p = M.setTrack(p, kit, { rows: [called(x).slice(0, 40)] }); } const t = M.index(p).tracks.get(kit), row = t.rows.length - 1; place.set(keyOf(x), { track: kit, row, voice: t.voices.findIndex(v => v.row === row), piece: x.piece?.[1] }); }
  for (const x of others.slice(0, MANY)) { let id; [p, id] = put(p, null, x.sound.id, { name: named(x.c).slice(0, 60) }); place.set(x.c.id, { track: id }); }
  for (const x of played) {
    const at = place.get(keyOf(x)), about = { channel: x.c.id, track: at?.track, row: at?.row }, name = called(x); if (!at) { tell('missing', name, 'More instruments than a song can hold here', about); continue; }
    const i = flp.inserts.find(k => k.id === x.c.insert), vol = round(clamp(x.c.vol * (i?.vol ?? 1), 0, 2)), pan = round(clamp(x.c.pan + (i?.pan || 0), -1, 1)); if (at.row !== undefined) p = R.setRow(p, at.track, at.row, { vol, pan, ...(x.c.on ? {} : { mute: true }) }); else p = M.setTrack(p, at.track, { vol, ...(pan ? { pan } : {}), ...(x.c.on ? {} : { mute: true }), ...(colourful(x.c.color) ? { color: x.c.color } : {}) });
    const was = [x.c.plugin, x.c.sample && baseOf(x.c.sample)].filter(Boolean)[0]; tell(x.own ? 'same' : 'other', name, x.own ? 'Plays with its own sample' : `Plays with ${x.sound.name}${was ? ` instead of ${was}` : ''}${x.by ? '' : ', chosen by its notes only'}`, { ...about, ...(!x.own && x.c.sample ? { sample: x.c.sample } : {}) });
  }
  const loops = new Map(), patterns = [], clips = []; let turned = 0, lost = 0, tooShort = 0;
  const loopsFor = q => {
    if (!loops.has(q.id)) {
      const groups = new Map(); for (const [k, at] of place) { const id = parseInt(k, 10), own_ = q.notes.filter(n => n.channel === id && (!at.piece || pieceOf(n.n)[1] === at.piece)).map(n => at.piece ? { ...n, n: 60, fine: 0 } : n); if (!own_.length) continue; const s = slid(own_); turned += s.turned; lost += s.lost; if (!groups.has(at.track)) groups.set(at.track, []); groups.get(at.track).push(...s.notes.map(n => ({ n, at }))); }
      const reach = most(blocks.filter(k => k.pattern === q.id).map(k => k.from + k.len)), made = []; for (const [track, l] of groups) {
        const end = most(l.map(({ n }) => n.t + 0.01), reach), len = Math.max(Math.ceil(end / beats - 1e-3), 1) * beats, id = `flp.${q.id}.${track}`; patterns.push({ id, track, name: (q.name || `Pattern ${q.id}`).slice(0, 60), len, notes: l.sort((x, y) => x.n.t - y.n.t || x.n.n - y.n.n).map(({ n, at }, i) => {
          const l_ = round(n.l > 0.01 ? n.l : STEP), v = round(clamp(n.v, 0.02, 2)), line = n.points && B.tidy({ p: n.points }, l_); return { t: round(n.t), n: round(clamp(n.n + (n.fine || 0), 0, 127)), l: l_, ...(v !== 1 ? { v } : {}), ...(at.voice ? { x: at.voice } : {}), ...(line ? { s: line } : {}), ...(n.p ? { p: n.p } : {}), i };
        }) }); made.push(id);
      } loops.set(q.id, made);
    } return loops.get(q.id);
  };
  for (const b of blocks) {
    const ids = loopsFor(byPattern.get(b.pattern)); if (b.len < 0.05) { tooShort++; continue; } for (const id of ids) clips.push({ id: `f${clips.length}`, p: id, t: round(b.t), len: round(b.len), ...(b.from > 1e-3 ? { off: round(b.from) } : {}), ...(b.mute ? { mute: true } : {}) });
  }
  const used = loops.size, notes = patterns.reduce((n, q) => n + q.notes.length, 0), idle = flp.patterns.filter(q => q.notes.length && !heard.has(q.id)).map(q => ({ name: q.name || `Pattern ${q.id}`, ids: loopsFor(q) }));   // as in FL: a pattern that no block plays is there all the same
  const audio = flp.blocks.filter(b => b.channel !== undefined && channels.get(b.channel)?.kind !== 'automation').reduce((m, b) => { const c = channels.get(b.channel); if (!m.has(b.channel)) m.set(b.channel, { channel: b.channel, name: c ? named(c) : `Channel ${b.channel + 1}`, file: c?.sample ? baseOf(c.sample) : '', path: c?.sample || '', at: [] }); m.get(b.channel).at.push({ t: b.t, len: b.len, from: b.from, mute: b.mute }); return m; }, new Map());
  const end = most([...clips.map(c => c.t + c.len), ...[...audio.values()].flatMap(a => a.at.map(x => x.t + x.len))], beats), length = Math.ceil(end / beats - 1e-3) * beats, marks = flp.markers.filter(m => !m.sign && m.name && m.t < length - 0.01).map(m => ({ t: round(Math.round(m.t / beats) * beats), name: m.name.slice(0, 60) })).filter((m, i, l) => !i || m.t > l[i - 1].t);
  if (!marks.length || marks[0].t > 0) marks.unshift({ t: 0, name: marks.length ? 'Start' : 'Song' }); p = M.prepare({ ...p, length, patterns, clips: clips.sort((a, b) => a.t - b.t), sections: marks.map((m, i) => ({ name: m.name, t: m.t, len: round((marks[i + 1]?.t ?? length) - m.t) })) });
  const tones = Array(12).fill(0); for (const x of others) for (const n of x.notes) if (!n.slide) tones[((n.n % 12) + 12) % 12] += Math.max(n.l, 0.1); const key = hearKey(tones); if (key) p = { ...p, key: simpleKey(key.name) }; const at16 = flp.swing > 0.005; if (at16) p = R.setSwing(p, clamp(flp.swing, 0, 1));
  tell('same', 'Notes', `${count(notes, 'note')} in ${count(used, 'pattern')}, ${count(clips.length, 'block')} on the timeline${loose ? '. The playlist is empty: the patterns stand one after the other' : ''}`); tell('same', 'Tempo', `${round(bpm)} BPM${flp.bpm ? '' : ', a guess: the file names none'}`);
  tell('other', 'Key', `${p.key}, heard from the notes: the file does not name one`); if (flp.meter && !three && flp.meter.join() !== '4,4') tell('other', 'Meter', `${flp.meter.join('/')} is counted as 4/4 here`); if (at16) tell('other', 'Swing', `${Math.round(flp.swing * 100)} %, on every second 16th of the whole song`); if (turned) tell('same', 'Slides', count(turned, 'slide')); if (lost) tell('missing', 'Slides', `${count(lost, 'slide')} with no note under ${lost === 1 ? 'it' : 'them'}`);
  tell('other', 'Volume and balance', 'From the channels and the mixer, as near as the file tells. Listen once and set the faders'); const ready = idle.filter(q => q.ids.length), left = idle.filter(q => !q.ids.length); for (const q of ready.slice(0, 12)) tell('same', q.name, 'Not in the playlist: it lies among the loops of its instruments and does not play', { loops: q.ids }); if (ready.length > 12) tell('same', 'More patterns not in the playlist', `${ready.slice(12).map(q => q.name).slice(0, 20).join(', ')}: among the loops of their instruments`); if (left.length) tell('missing', 'Patterns not in the playlist', `${left.map(q => q.name).slice(0, 8).join(', ')}: for instruments that play nowhere in the song`);
  const auto = flp.channels.filter(c => c.kind === 'automation').length; if (auto) tell('missing', 'Automation', `${count(auto, 'automation clip')}: draw the volume or filter in the mixer`); if (flp.channels.some(c => c.kind === 'plugin' && !own.has(c.id)) || flp.inserts.some(i => i.name || i.effects.length)) tell('missing', 'Plugins and mixer effects', `Their settings cannot be read here${flp.inserts.some(i => i.effects.length) ? '. Which effect sat where stands at the end' : ''}`);
  const wrapped = /^fruity wrapper$/i, sat = i => i.effects.map(e => wrapped.test(e.plugin) ? e.name || 'a plugin of another maker' : e.name && e.name !== e.plugin ? `${e.plugin} (“${e.name}”)` : e.plugin).filter(Boolean).join(', ');
  for (const i of flp.inserts.filter(k => k.effects.length)) { const on = i.id ? [...new Map(played.filter(x => x.c.insert === i.id).map(x => [x.c.id, x])).values()] : []; tell('fx', i.id ? on.map(x => named(x.c)).join(', ') || i.name || `Mixer channel ${i.id}` : 'The whole song', sat(i), i.id && on.length ? { track: place.get(keyOf(on[0]))?.track } : { track: i.id ? undefined : 'mix' }); }
  const quiet = clips.filter(c => c.mute).length; if (quiet) tell('same', 'Muted blocks', `${count(quiet, 'block')} of ${clips.length} ${quiet === 1 ? 'is' : 'are'} muted, as in FL Studio`, { muted: true });
  if (tooShort) tell('missing', 'Very short blocks', count(tooShort, 'block')); if (flp.cut) tell('missing', 'The end of the file', 'The file breaks off: what came before the break is here'); for (const o of new Set(flp.odd)) tell('missing', 'Not understood', `${o[0].toUpperCase()}${o.slice(1)}`);
  return { project: p, rows, audio: [...audio.values()] };
}
/** the notes of a score file for an open instrument; `notes` as in a loop, from its first beat */
export function scoreOf(flp) { const q = flp.patterns.find(x => x.notes.length); if (!q) return null; const s = slid(q.notes); return { notes: s.notes.map((n, i) => { const l = round(n.l > 0.01 ? n.l : STEP), v = round(clamp(n.v, 0.02, 2)), line = n.points && B.tidy({ p: n.points }, l); return { t: round(n.t), n: round(clamp(n.n + (n.fine || 0), 0, 127)), l, ...(v !== 1 ? { v } : {}), ...(line ? { s: line } : {}), ...(n.p ? { p: n.p } : {}), i }; }), slides: s.turned, lost: s.lost }; }
