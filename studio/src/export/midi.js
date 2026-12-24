// Project -> Standard MIDI File (type 1) for any music workstation: the notes compile() plays, one named track per studio track.
import { get } from '../sounds/library.js';
import { compile, glides, isPitched } from '../compile.js';
import * as B from '../bend.js';
import { lengthOf, notesOnly, rowOf } from '../model.js';
import { curve, lineAt } from '../mixer/lines.js';
import { groupOf } from '../mixer/groups.js';
import { isCompound, parseKey } from '../theory.js';

const PPQ = 480, DRUM_CHANNEL = 9, CHANNELS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13, 14, 15];   // counted from 0: channel 10 is for drums only
const FIRST = 0, OFF = 1, TEXT = 2, ON = 3;   // order of events at the same tick

/** General MIDI programs, counted from 0. The first rule that fits "name, role sound" counts. */
const PROGRAMS = [
  [/talk ?box|vocoder/, 85], [/music ?box|\bbox\b/, 10], [/glocken|twinkl|sparkl/, 9], [/\bvib(es|ra)/, 11], [/marimba/, 12], [/steel[ -]?(pan|drum)/, 114], [/kalimba|thumb[ -]piano/, 108],
  [/door ?bell|tubular|chime/, 14], [/(electric|\be)[ -]?piano|rhodes|suitcase/, 4], [/piano/, 0], [/harmonium/, 20], [/accordion/, 21], [/melodica|harmonica/, 22], [/\borgan\b/, 16],
  [/upright|double bass/, 32], [/fretless/, 35], [/slap.*bass/, 36], [/bass guitar|electric bass/, 33], [/nylon/, 24], [/guitar.*(saw|square|pulse)/, 30], [/guitar|mandolin/, 25], [/\bguit /, 27], [/banjo|tumbi/, 105], [/\bharp\b/, 46],
  [/bass (pluck|fm)/, 33], [/bass (beep|mod sine)/, 39], [/\bbass /, 38],
  [/orch\w*[ -]hit/, 55], [/cello/, 42], [/string/, 48], [/trumpet/, 59], [/brass|horn/, 61], [/\bsax/, 66], [/flute/, 73], [/whistl|theremin/, 78],
  [/(vocal|backing) (beep|d?tri|mod (sine|tri)|hollow)/, 53], [/vocal /, 85], [/choir|backing /, 52],
  [/chip/, 80], [/(pad|chords|keys) .*(saw|prophet|square|pulse)/, 90], [/pad /, 89], [/pretty bell/, 9], [/bell/, 14], [/pluck/, 25], [/\bfm/, 5], [/(chords|keys) /, 89],
  [/noise/, 122], [/(beep|tri|sine)$/, 79], [/(square|pulse)$/, 80], [/./, 81],
];
/** General MIDI drum notes, best first. The first rule that fits "name length" of a row counts, or else the first that fits one of its sounds. */
const DRUMS = [
  [/revers|swell|riser|sweep|w?oosh|swash/, 57, 52, 55, 59], [/stick|\brim/, 37, 75, 76], [/clap|snap/, 39, 37, 40],
  [/kick|\bbd\b|drum bass|bass drum|stomp|heartbeat/, 36, 35, 41], [/snare|\bsn\b|brush|drum roll/, 38, 40, 37],
  [/open.*hat|hat.*open|cymbal open/, 46, 55], [/pedal/, 44, 42], [/\b(hi-?)?hats?\b|cymbal closed/, 42, 44, 70], [/crash|cymbal hard/, 49, 57, 52], [/splash/, 55, 52], [/\bride\b|cymbal/, 51, 59, 53],
  [/hi(gh)? .*tom|tom hi/, 50, 48], [/mid.*tom|tom mid/, 47, 48, 45], [/floor.*tom/, 43, 41, 45], [/(lo|low) .*tom|tom lo/, 45, 43, 41], [/\btoms?\b/, 47, 45, 48, 43, 50, 41],
  [/shak|shekere|maraca|\bloop|\bbreak|\bamen\b/, 70, 69, 42], [/cabasa/, 69, 70], [/tambourine|sleigh|jingle/, 54, 80], [/cowbell/, 56, 67], [/agogo/, 67, 68], [/clave/, 75, 76],
  [/\blow (conga|dhol)|(conga|dhol).*\blow|tabla (gh|k)e|surdo/, 64, 61], [/conga/, 63, 64, 62], [/bong/, 60, 61], [/timbale/, 65, 66], [/tabla|dhol|hand.?drum/, 62, 63, 60],
  [/tick|clock|click|wood|block|knock/, 76, 77, 75], [/scratch|rewind|spin|ratchet|guiro|\bzip/, 74, 73], [/whistle/, 72, 71], [/triangle/, 81, 80, 53],
  [/chime|bell|coin|\bding|\btill\b|glass|harmonics/, 81, 53, 80, 67, 68], [/blip|beep|\bping|\bpop\b|plip/, 80, 67, 68], [/\bring|tone|phone|buzz/, 67, 68, 56],
  [/boom|thu[dm]|impact|door/, 41, 35], [/breath|\bwind\b|\brain|hiss|static|vinyl/, 69, 70, 58], [/noise.*short/, 70, 69, 42], [/noise/, 57, 52, 55, 59], [/\b808\b/, 36, 35, 41],
];
const OTHER = [79, 78, 58, 71, 72, 66, 65, 68, 67];   // for what no drum kit has, and when a rule has run out of drums

const rule = (table, text) => table.find(([re]) => re.test(text.toLowerCase()))?.slice(1);
const level = la => Math.max(la.amp, ...(la.c || []).map(c => c.a.amp ?? 0));   // some start softly and come up later
const loudest = layers => layers.reduce((a, b) => level(b) > level(a) ? b : a);
const soundOf = voice => loudest(voice.layers).y.replace('*', '').replace(/_/g, ' ');

const programOf = t => { const s = get(t.sound); return rule(PROGRAMS, s ? `${s.kind === '808' ? 'synth bass 808' : s.name} ${s.kind}, ${t.role} ${s.kind}` : `${t.name}, ${t.role} ${soundOf(t.voices[0])}`)[0]; };   // a sound of the library says what it is
/** one drum note per row of a kit: every row its first choice if it is free, then what is left */
function drumNotes(t) {
  const out = [], wishes = t.rows.map((name, row) => {
    const voices = t.voices.filter(v => v.row === row), length = voices[0]?.len < 0.5 ? 'short' : 'long';
    return [name, ...voices.map(soundOf)].map(s => rule(DRUMS, `${s} ${length}`)).find(Boolean) || OTHER;
  });
  wishes.forEach(([best], i) => { if (!out.includes(best)) out[i] = best; });
  wishes.forEach((w, i) => { out[i] ??= [...w, ...OTHER].find(n => !out.includes(n)) ?? w[0]; });
  return out;
}
/** every melodic track gets its own channel; more than 15 tracks have to share, those with the same program first */
function shareChannels(parts) {
  const taken = [];   // the program on each channel given out
  parts.forEach((x, i) => {
    let c = parts.length - i > CHANNELS.length - taken.length ? taken.indexOf(x.program) : -1;
    if (c < 0) c = taken.length < CHANNELS.length ? taken.push(x.program) - 1 : i % CHANNELS.length;
    x.channel = CHANNELS[c];
  });
}

/** General MIDI synths play at the square of velocity and volume: twice the level is 1.4 times the number */
const scaled = (normal, times) => Math.min(Math.round(normal * Math.sqrt(times)), 127);
/**
 * Velocity of the notes of a track, 0 = not to be heard. 90 is the usual level of the tune, or of the drum row: that of its first voice, which is the one used most.
 * If some notes are more than twice as loud, the loudest gets 127 and the others make room, so that no accent is lost.
 */
function velocities(p, t) {
  const main = t.voices.map(({ layers }) => loudest(t.kind === 'notes' && layers.some(isPitched) ? layers.filter(isPitched) : layers)), blocks = new Map(p.clips.map(c => [c.id, c.g ?? 1]));
  const kind = x => `${t.voices[x].row} ${main[x].y}`, normal = new Map();   // levels of different sounds do not compare
  main.forEach((la, x) => { if (!normal.has(kind(x))) normal.set(kind(x), level(la) / (t.voices[x].vol || 1)); });
  for (const q of p.patterns) if (q.track === t.id) for (const { x = 0, v = 1 } of q.notes) normal.set(kind(x), Math.max(normal.get(kind(x)), level(main[x]) * v / 2));
  return ({ clip, note: { x = 0, v = 1 } }) => scaled(90, level(main[x]) * v * blocks.get(clip) / normal.get(kind(x)));
}

/** [beats after the start, pitch] of every pitch a note arrives at: just its own for most, a whole line for a voice that glides */
function pitches(n, lead) {
  const out = [[0, Math.round(n.n)]]; let slide = lead.a.note_slide ?? 0;   // stays as it was last set
  const moves = (lead.c || []).map(({ dt, a }) => ({ dt, dn: a.dn, again: 'amp' in a, slide: slide = a.note_slide ?? slide })).filter(m => m.dn !== undefined && m.dt < n.note.l);
  moves.forEach((m, i) => {
    const last = out[out.length - 1], pitch = Math.round(n.n + m.dn);
    if (m.slide > ((moves[i + 1]?.dt ?? n.note.l) - m.dt) / 2) return;   // more way than stay: a lead-in to the next note or a long fall
    if (m.dt - last[0] < 0.1) last[1] = pitch;   // right at the start: a scoop up to the real note
    else if (pitch !== last[1] || m.again) out.push([m.dt, pitch]);   // a new level on the same pitch: the next syllable
  });
  return out;
}
/** Notes in order of time. Two of one pitch on one channel cannot sound together: the earlier one ends where the next begins, doubled notes of a track become one. */
function untangle(notes) {
  const sounding = new Map(), out = [];
  for (const n of notes) {
    const id = n.channel * 128 + n.pitch, before = sounding.get(id) || [], twin = before.find(m => m.t === n.t && m.part === n.part);
    if (twin) { twin.end = Math.max(twin.end, n.end); twin.v = Math.max(twin.v, n.v); continue; }
    for (const m of before) if (m.t < n.t) m.end = Math.min(m.end, n.t);
    sounding.set(id, [...before.filter(m => m.t === n.t), n]); out.push(n);
  }
  return out;
}

const RANGES = [2, 12, 24, 48], LEGATO = 0.12;   // semitones a pitch wheel can be told to reach; beats by which a note may overlap the next one of its line
/**
 * Notes with a pitch line (bend.js) move the pitch wheel, and that moves every note of its channel. A bent note that sounds together with others of its track goes to
 * a channel nobody uses, with the same program; where there is none left it stays straight. Returns {ranges: Map channel -> semitones, extra: Map track -> channels it got}.
 */
function wheels(all, used, tick) {
  const free = CHANNELS.filter(c => !used.has(c)), busy = new Map(), ranges = new Map(), extra = new Map(), near = tick(LEGATO);
  for (const n of all) {
    if (!n.bend) continue; const mates = all.filter(m => m !== n && m.channel === n.channel && m.t < n.end && m.end > n.t && !(m.t === n.t && m.pitch === n.pitch && !m.bend));
    const joined = m => m.t < n.t ? m.end - n.t <= near : m.t > n.t && n.end - m.t <= near;
    if (mates.every(joined)) for (const m of mates) if (m.t < n.t) m.end = n.t; else n.end = m.t;
    if (mates.some(m => !joined(m))) {
      const c = free.find(k => (busy.get(k) || []).every(b => (b.part === n.part) && (b.end <= n.t || b.t >= n.end))); if (c === undefined) { n.bend = undefined; continue; }
      if (!busy.has(c)) busy.set(c, []); busy.get(c).push(n); n.channel = c; if (!extra.has(n.part)) extra.set(n.part, new Set()); extra.get(n.part).add(c);
    }
    const far = Math.max(...n.bend.map(x => Math.abs(x[1]))); ranges.set(n.channel, Math.max(ranges.get(n.channel) || 0, RANGES.find(r => r >= far - 1e-3) ?? 48));
  }
  return { ranges, extra };
}
/** events that turn the wheel along with these notes; a straight note on a channel that has been bent begins with the wheel in the middle */
function turns(own, ranges) {
  const out = [], at = new Map(); for (const n of [...own].sort((a, b) => a.t - b.t)) {
    const range = ranges.get(n.channel); if (!range) continue; for (const [t, up] of n.bend || [[0, 0]]) { const v = Math.min(Math.max(Math.round(up / range * 8192) + 8192, 0), 16383); if (n.t + t < Math.max(n.end, n.t + 1) && at.get(n.channel) !== v) { at.set(n.channel, v); out.push([n.t + t, TEXT, [0xe0 | n.channel, v & 127, v >> 7]]); } }
  }
  return out;
}

const bytes = (n, size) => Array.from({ length: size }, (_, i) => (n >>> 8 * (size - 1 - i)) & 255);
const varLen = n => n < 128 ? [n] : [...varLen(n >>> 7).map(b => b | 128), n & 127];
const meta = (type, data) => [0xff, type, ...varLen(data.length), ...data];
const text = (type, s) => meta(type, [...new TextEncoder().encode(s)]);
const chunk = (id, data) => [...new TextEncoder().encode(id), ...bytes(data.length, 4), ...data];
/** events [tick, order, bytes] -> a track that ends at tick `end` */
function track(events, end) {
  const data = []; let at = 0;
  for (const [t, , b] of events.sort((a, b) => a[0] - b[0] || a[1] - b[1])) { data.push(...varLen(t - at), ...b); at = t; }
  return chunk('MTrk', [...data, ...varLen(end - at), ...meta(0x2f, [])]);
}

/** tempo, bars, key and sections. A key signature knows only major and minor: other modes become the one on the same tonic. */
function songTrack(p, quarters, tick) {
  const under = +(/^\s*\d+\s*\/\s*(\d+)/.exec(p.meter) || [0, 4])[1], over = Math.round(p.bar * quarters * under / 4);
  const key = parseKey(p.key), minor = key.pcs.has((key.tonic + 3) % 12), fifths = (key.tonic * 7 + (minor ? 9 : 0)) % 12, sharps = fifths > 7 || (fifths > 4 && key.flats) ? fifths - 12 : fifths;
  return [[0, FIRST, text(3, p.title)], [0, FIRST, meta(0x51, bytes(Math.round(6e7 / (p.bpm * quarters)), 3))], [0, FIRST, meta(0x58, [over, Math.log2(under), 24 * quarters, 8])], [0, FIRST, meta(0x59, [sharps & 255, +minor])],
    ...p.sections.map(s => [tick(s.t), TEXT, text(6, s.name)])];
}

const FULL = 127 / Math.sqrt(1.5);   // a curve goes up to 1.5 times the usual level; controller 11 has nothing above 127
/** volume curves and fades as controller 11, which a music program multiplies with the level of the track: [[tick, 0..127], …], nothing when there are none */
function expression(p, id, tick, end) {
  const both = [id && curve(p, id), curve(p, 'mix')].filter(Boolean); if (!both.length) return []; const at = b => Math.round(Math.min(FULL * Math.sqrt(both.reduce((v, c) => v * c.at(b), 1)), 127)), out = [[0, at(0)]], STEP = 1 / 8;
  for (let b = STEP; tick(b) <= end; b += STEP) { const v = at(b); if (v !== out.at(-1)[1]) out.push([tick(b), v]); } return out;
}

/** notes that stand to one side, as controller 10 just before they start. All drums share a channel, where it would move the whole kit: there it is left out */
function places(t, own) {
  const out = [], at = new Map(), here = new Map(), base = t.pan || 0; if (!own.some(n => n.side)) return out; for (const n of own) { const k = `${n.channel} ${n.t}`; if (!here.has(k)) here.set(k, { t: n.t, channel: n.channel, l: [] }); here.get(k).l.push(n.side || 0); }
  for (const { t: tick, channel, l } of here.values()) { const v = Math.round(64 + 63 * Math.min(Math.max(base + l.reduce((a, b) => a + b, 0) / l.length, -1), 1)); if (v !== at.get(channel)) { at.set(channel, v); out.push([tick, FIRST, [0xb0 | channel, 10, v]]); } } return out;
}
function sides(t, tick, end) { const l = t.lines?.pan; if (!l?.length) return []; const at = b => Math.round(64 + 63 * Math.min(Math.max((t.pan || 0) + lineAt(l, b) - 1, -1), 1)), out = [[0, at(0)]]; for (let b = 1 / 8; tick(b) <= end; b += 1 / 8) { const v = at(b); if (v !== out.at(-1)[1]) out.push([tick(b), v]); } return out; }

/** The song as it sounds now: what is muted or at level 0 is left out, and all other tracks while one is on solo. Returns the file as a Uint8Array. */
export function midiFile(project) {
  project = notesOnly(project); if (project.groups) project = { ...project, tracks: project.tracks.map(t => { const v = groupOf(project, t.group)?.vol ?? 1; return v === 1 ? t : { ...t, vol: (t.vol ?? 1) * v }; }) };
  const quarters = isCompound(project) ? 1.5 : 1, tick = beats => Math.round(beats * quarters * PPQ);   // compound metres count dotted quarters
  const parts = new Map(project.tracks.map(t => [t.id, { velocity: velocities(project, t), ...(t.kind === 'drums' ? { channel: DRUM_CHANNEL, kit: drumNotes(t) } : { program: programOf(t) }) }]));
  shareChannels([...parts.values()].filter(x => !x.kit));
  const solo = project.tracks.some(t => t.solo), audible = new Map(project.tracks.filter(t => t.vol !== 0 && !t.mute && (t.solo || !solo)).map(t => [t.id, t]));
  const crowd = [...audible.values()].filter(t => t.kind === 'drums').length > 1;   // all kits share one channel: what is told to it would hit the others, so the level goes into the notes
  const all = compile(project).notes.filter(n => audible.has(n.track)).flatMap(n => {
    const t = audible.get(n.track), { channel, kit, velocity } = parts.get(n.track), { layers } = t.voices[n.note.x || 0], v = kit && crowd ? Math.min(Math.round(velocity(n) * Math.sqrt(t.vol ?? 1)), 127) : velocity(n), bare = !kit && !layers.some(isPitched);
    if (!v) return [];
    if (!kit && n.note.s && layers.some(la => glides(project, la))) {   // its pitch line, a step every 5 ms
      const pitch = Math.min(Math.max(Math.round(n.n), 0), 127), len = Math.max(tick(n.t + n.note.l) - tick(n.t), 1), step = quarters * PPQ * project.bpm / 12000, bend = Array.from({ length: Math.ceil(len / step) }, (_, i) => [Math.round(i * step), n.n - pitch + B.at(n.note.s, i * step / quarters / PPQ, 60 / project.bpm)]);
      return [{ part: n.track, channel, pitch, t: tick(n.t), end: tick(n.t) + len, v, w: n.note.w, bare, bend, side: n.note.p }];
    }
    return (kit ? [[0, kit[rowOf(t, n.note)]]] : pitches(n, layers[0])).map(([dt, pitch], i, steps) => {
      const start = tick(n.t + dt), stop = tick(n.t + (steps[i + 1]?.[0] ?? n.note.l));
      return { part: n.track, channel, pitch: Math.min(Math.max(pitch, 0), 127), t: start, end: Math.max(stop, start + 1), v, w: i ? undefined : n.note.w, bare, side: n.note.p };
    });
  }).sort((a, b) => a.t - b.t);
  // a bare sample or noise that starts with a note of its melodic track is the attack of that note; as a note of its own it would be a wrong one
  const { ranges, extra } = wheels(all.filter(n => parts.get(n.part).kit === undefined), new Set([...parts.values()].map(x => x.channel)), tick);
  const notes = untangle(all.filter(n => !n.bare || !all.some(m => m.part === n.part && m.t === n.t && !m.bare)));
  const bar = tick(project.bar), end = Math.ceil(notes.reduce((m, n) => Math.max(m, n.end), tick(lengthOf(project))) / bar) * bar;   // whole bars, with the last note rung out
  const tracks = [...audible.values()].map(t => {
    const { channel, program, kit } = parts.get(t.id), own = notes.filter(n => n.part === t.id), channels = kit ? [] : [channel, ...extra.get(t.id) || []], control = (c, k, v) => [0, FIRST, [0xb0 | c, k, v]];
    const words = new Map(all.filter(n => n.part === t.id && n.w && n.w !== '~').map(n => [`${n.t} ${n.w}`, n]));   // each once, also where blocks of the same words lie on top of each other
    return own.length && track([[0, FIRST, text(3, t.name)], ...channels.map(c => [0, FIRST, [0xc0 | c, program]]), ...(kit ? [channel] : channels).map(c => control(c, 7, scaled(100, (kit && crowd ? 1 : t.vol ?? 1) * (project.mix?.vol ?? 1)))), ...t.pan && !(kit && crowd) && !t.lines?.pan?.length ? (kit ? [channel] : channels).map(c => control(c, 10, Math.round(64 + 63 * t.pan))) : [], ...(kit && crowd ? [] : sides(t, tick, end)).flatMap(([at, v]) => (kit ? [channel] : channels).map(c => [at, FIRST, [0xb0 | c, 10, v]])),
      ...(kit || t.lines?.pan?.length ? [] : places(t, own)),
      ...expression(project, kit && crowd ? null : t.id, tick, end).flatMap(([at, v]) => (kit ? [channel] : channels).map(c => [at, FIRST, [0xb0 | c, 11, v]])),
      ...channels.filter(c => ranges.has(c)).flatMap(c => [[101, 0], [100, 0], [6, ranges.get(c)], [38, 0], [101, 127], [100, 127]].map(([k, v]) => control(c, k, v))), ...turns(own, ranges),
      ...own.flatMap(n => [[n.t, ON, [0x90 | n.channel, n.pitch, n.v]], [n.end, OFF, [0x80 | n.channel, n.pitch, 64]]]),
      // lyric events as the MIDI standard wants them: a space ends a word, no space means it goes on; a held syllable (~) needs none
      ...[...words.values()].map(n => [n.t, TEXT, text(5, n.w.endsWith('-') ? n.w.slice(0, -1) : `${n.w} `)])], end);
  }).filter(Boolean);
  return Uint8Array.from([...chunk('MThd', [...bytes(1, 2), ...bytes(tracks.length + 1, 2), ...bytes(PPQ, 2)]), ...track(songTrack(project, quarters, tick), end), ...tracks.flat()]);
}
