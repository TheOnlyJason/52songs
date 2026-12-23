// The Project Brain: what every tool of the studio knows about the song and about the person, and where they write down what they learn.
// facts(project) reads the song itself (pure); what the person corrected (project.brain) wins. Brain (index.js) keeps what is not in the notes: aims, measurements, habits.
// What each field means, with examples: README.md.
import { index, lengthOf, round } from '../model.js';
import { chordsOf } from './harmony.js';
import { sounding } from '../score.js';
import { hearKey, inside, parseKey, scaleOf } from './keys.js';

const EPS = 1e-4, known = new WeakMap(), mod = (a, n) => ((a % n) + n) % n;
/** what kind of section a name means */
export const kindOf = name => { const s = name.toLowerCase(); return /pre[- ]?(chorus|hook|drop)|build|lift|riser/.test(s) ? 'pre' : /intro|count-?in|opening/.test(s) ? 'intro' : /outro|ending|coda|\bend\b|fade ?out|\btag\b/.test(s) ? 'outro' : /chorus|hook|refrain|\bdrop\b/.test(s) ? 'hook' : /verse|strophe|\brap\b/.test(s) ? 'verse' : /bridge|middle/.test(s) ? 'bridge' : /break|interlude|solo|instrumental|turnaround/.test(s) ? 'break' : 'other'; };
export const KINDS = { intro: 'Intro', verse: 'Verse', pre: 'Build-up', hook: 'Hook', bridge: 'Bridge', break: 'Break', outro: 'Outro', other: 'Something else' };
/** the parts an instrument can play, with the word for the person */
export const PARTS = { vocal: 'Lead vocal', backing: 'Backing vocals', lead: 'Lead', arp: 'Arpeggio', keys: 'Keys', chords: 'Chords', pad: 'Pad', bass: 'Bass', drums: 'Drums', perc: 'Percussion', fx: 'Effects' };
/** a section keeps its name in what the Brain remembers, also when it is moved */
export const sectionId = (p, i) => { const s = p.sections[i]; return `${s.i ?? i}/${s.k || 0}`; };
const is = (words, k) => typeof k === 'string' && Object.hasOwn(words, k), saidOf = (all, id) => all?.[id] ?? all?.[id.replace(/\/\d+$/, '/0')];

const WORDS = [['bass', /\b(bass|808|sub|low end)\b/], ['vocal', /\b(vocals?|voice|singer|sung|rap|topline)\b/], ['pad', /\b(pads?|strings|atmosphere|drone)\b/], ['lead', /\b(lead|solo|melody|hook|whistle|flute|sax)\b/], ['arp', /\b(arp|arpeggio|sequence)\b/], ['chords', /\b(chords?|guitars?|organ|stabs?|strum)\b/]];
/** the part an instrument plays: its role where one was given; 'keys' is what every new instrument is called, so there its name and its notes decide */
function partOf(t, n) {
  if (is(PARTS, t.role) && t.role !== 'keys') return t.role; if (t.kind === 'drums') return 'drums'; if (t.kind === 'audio') return 'vocal'; const name = t.name.toLowerCase(); for (const [part, re] of WORDS) if (re.test(name)) return part;
  if (n.count > 3 && n.poly < 1.2 && n.high <= 52 && n.mean < 46) return 'bass'; return 'keys';
}

/** drum rows by what they are called, or by what they are made of */
const ROWS = { open: /open|\boh\b/i, kick: /kick|bass ?drum|\bbd\b|boom/i, snare: /snare|clap|\bsn\b|\bsd\b|rim/i, hat: /hat|\bhh\b|\bch\b|cymbal_closed|cymbal_pedal/i }, CLOTH = { kick: /\*(bd_|drum_heavy_kick|drum_bass|elec_soft_kick|elec_hollow_kick)/, snare: /\*(sn_|drum_snare|elec_snare|elec_.*snare|perc_snap)/, open: /cymbal_open/, hat: /cymbal_(closed|pedal)|elec_tick.*hat/ };
/** {track, kick, snare, hat, open, parts: {kick: {track, row}, ...}, by}: name, sound, or what the row plays: hits on the back beat stand for a snare, the busiest row for the hat */
function drumsOf(p, bars, solid) {
  const rows = p.tracks.filter(t => t.kind === 'drums' && t.rows && t.role !== 'fx').flatMap(t => {
    const notes = sounding(p, t.id), by = t.rows.map(() => []); for (const s of notes) by[s.row]?.push(s.t); return t.rows.map((name, row) => ({ track: t.id, row, name, hits: by[row], made: t.voices.filter(v => (v.row ?? 0) === row).flatMap(v => v.layers.map(l => l.y)).join(' '), perc: t.role === 'perc' }));
  }); if (!rows.length) return null; const parts = {}, by = {}, taken = new Set(), put = (part, r, how) => { if (!r || parts[part]) return; parts[part] = { track: r.track, row: r.row }; by[part] = how; taken.add(r); }, most = l => l.sort((a, b) => a.perc - b.perc || b.hits.length - a.hits.length)[0];
  for (const part of ['open', 'kick', 'snare', 'hat']) put(part, most(rows.filter(r => !taken.has(r) && ROWS[part].test(r.name) && !(part === 'hat' && ROWS.open.test(r.name)))), 'name');
  for (const part of ['kick', 'snare', 'open', 'hat']) put(part, most(rows.filter(r => !taken.has(r) && CLOTH[part].test(r.made) && !/crash|ride|reverse/i.test(r.name))), 'sound');
  const often = r => new Set(r.hits.map(t => Math.floor(t / p.bar + EPS))).size || 1;
  if (!parts.kick) { const r = rows.filter(x => !taken.has(x) && !x.perc && x.hits.length >= 4 && x.hits.length / often(x) <= p.bar * 1.4 && !/crash|cymbal|ride|hat|shak|tick|click/i.test(x.name) && x.hits.filter(t => mod(t + 0.05, p.bar) < 0.1).length >= often(x) * 0.7).sort((a, b) => b.hits.length - a.hits.length)[0]; if (r && !(parts.snare && r.track === parts.snare.track && r.row === parts.snare.row)) put('kick', r, 'part'); }   // on every one
  const kit = parts.kick?.track ?? parts.snare?.track ?? rows.reduce((m, r) => r.hits.length > m.hits.length ? r : m).track, free = rows.filter(r => r.track === kit && !taken.has(r) && r.hits.length >= 4);
  if (!parts.snare) {   // on the back beat, hardly ever on the one
    const back = r => { let on = 0, one = 0; for (const t of r.hits) { const x = mod(t + 0.05, p.bar) - 0.05; if (Math.abs(x) < 0.06) one++; else if (p.bar >= 3.5 ? Math.abs(x - 1) < 0.06 || Math.abs(x - 3) < 0.06 || Math.abs(x - 2) < 0.06 : Math.abs(x - Math.floor(p.bar / 2 + EPS)) < 0.06 || (p.bar >= 3 && Math.abs(x - 2) < 0.06)) on++; } return on > r.hits.length * 0.6 && one < r.hits.length * 0.2 ? on : 0; };
    const s = free.filter(back).sort((a, b) => back(b) - back(a))[0]; if (s) put('snare', s, 'part');
  }
  if (!parts.hat) { const r = free.filter(x => !taken.has(x) && !/crash|cymbal|tom|ride/i.test(x.name)).map(x => ({ x, dense: x.hits.length / often(x) })).sort((a, b) => b.dense - a.dense)[0]; if (r && r.dense >= p.bar * 1.4) put('hat', r.x, 'part'); }
  const own = part => parts[part]?.track === kit ? parts[part].row : null; return { track: kit, kick: own('kick'), snare: own('snare'), hat: own('hat'), open: own('open'), parts, by };
}

/** how much of a song's power an instrument usually has when it plays */
const POWER = { drums: 1, bass: 0.9, vocal: 0.75, chords: 0.6, keys: 0.45, lead: 0.4, backing: 0.3, pad: 0.25, arp: 0.3, perc: 0.15, fx: 0.12 };
const strength = v => v.layers.reduce((a, l) => a + l.amp * l.amp, 0), effectsOf = t => [...(t.fx || []).filter((u, i, l) => l.findIndex(o => o.fx === u.fx) === i).map(u => ({ fx: u.fx, where: 'song' })), ...(t.rack || []).map(u => ({ fx: u.fx, where: 'slot', i: u.i, ...(u.off ? { off: true } : {}) }))];

/**
 * What is in the song: {key, scale, bpm, meter, bar, bars, seconds, sections, tracks, chords, drums, mix, ducks, heard}. Bars count from 1, `from`/`to` are beats.
 * sections: [{i, id, name, kind, from, to, bars: [first, last], hook, energy 0..1, plays: [track ids], key?: when its notes are in another key, by?: 'you' = the person said what it is}]
 * tracks: [{id, name, role, kind, part, low, high, perBar, poly, plays: [[first bar, last bar]], vol, pan, mute, solo, effects: [names], slots, strip, duck, sound, by?}]
 * drums: {track, kick, snare, hat, open} (numbers of rows, or null), parts: the same with the track each is on; or null
 * heard: {key, sure, fits: share of the notes that lie in the song's key, agrees} what the notes say about the key, or null
 */
export function facts(p) {
  let f = known.get(p); if (f) return f; index(p); const bars = Math.max(Math.round(lengthOf(p) / p.bar), 1), end = lengthOf(p), solo = p.tracks.some(t => t.solo), load = new Float64Array(bars), use = new Map(), kept = p.brain || {}, key = parseKey(p.key), tones = Array.from({ length: bars }, () => new Float64Array(12));
  const tracks = p.tracks.map(t => {
    const notes = sounding(p, t.id), on = new Uint8Array(bars), hits = new Uint16Array(bars), power = new Float64Array(bars), starts = new Set(), loud = t.voices.map(strength), tonal = t.kind === 'notes'; let low = Infinity, high = -Infinity, mean = 0;
    for (const s of notes) {
      const b = Math.min(Math.floor(s.t / p.bar + EPS), bars - 1), z = Math.min(s.t + Math.min(s.m.l, s.c.t + s.c.len - s.t), end), v = (s.m.v ?? 1) * (s.c.g ?? 1), w = v * v * (loud[s.m.x || 0] || 1), pc = mod(Math.round(s.n), 12); hits[b]++; starts.add(Math.round(s.t * 24)); on[b] = 1;
      if (!tonal && t.kind !== 'audio') { power[b] += w; continue; } if (tonal) { low = Math.min(low, s.n); high = Math.max(high, s.n); mean += s.n; }
      for (let k = b; k < bars && (k === b || k * p.bar < z - 0.05); k++) { const d = Math.max(Math.min(z, (k + 1) * p.bar) - Math.max(s.t, k * p.bar), 0.05); on[k] = 1; power[k] += w * d; if (tonal && t.role !== 'fx') tones[k][pc] += Math.min(d, 2) * Math.min(v, 1); }
    }
    const plays = []; for (let b = 0; b < bars; b++) if (on[b]) { const l = plays.at(-1); if (l && l[1] === b) l[1] = b + 1; else plays.push([b + 1, b + 1]); }
    const playing = on.reduce((a, v) => a + v, 0), pitched = notes.length && tonal, poly = starts.size ? round(notes.length / starts.size) : 0, own = kept.parts?.[t.id], part = is(PARTS, own) ? own : partOf(t, { count: notes.length, poly, high, mean: mean / (notes.length || 1) });
    if (!t.mute && (!solo || t.solo) && notes.length) { const top = [...power].filter(x => x > 0).sort((a, b) => b - a), ref = top[Math.floor(top.length / 4)] || 1, vol = (t.vol ?? 1) ** 2; for (let b = 0; b < bars; b++) load[b] += POWER[part] * vol * Math.min(power[b] / ref, 3); } use.set(t.id, on);
    return { id: t.id, name: t.name, role: t.role, kind: t.kind, part, low: pitched ? low : null, high: pitched ? high : null, perBar: playing ? round(notes.length / playing) : 0, poly, plays, vol: t.vol ?? 1, pan: t.pan ?? 0, mute: Boolean(t.mute), solo: Boolean(t.solo), effects: [...new Set(effectsOf(t).filter(e => !e.off).map(e => e.fx))], slots: effectsOf(t), strip: t.strip || null, duck: t.duck || null, sound: t.sound || null, ...(is(PARTS, own) ? { by: 'you' } : {}) };
  });
  const chords = chordsOf(p), sum = (a, z) => { const h = new Float64Array(12); for (let b = a; b < z; b++) for (let i = 0; i < 12; i++) h[i] += tones[b][i]; return h; };
  const all = sum(0, bars), roots = new Float64Array(12), sound = chords.filter(c => c.name && c.sure > 0.4); for (const c of sound) roots[c.root] += c.len; const ear = hearKey(all, sound.length > 2 ? roots : null, sound.at(-1)?.root, sound[0]?.root), fits = inside(all, key);
  const home = ear && ear.all.find(k => k.tonic === key.tonic && (k.mode === 'major') === key.pcs.has((key.tonic + 4) % 12)), agrees = !ear || (fits > 0.9 && (home && ear.score - home.score < 0.25)) || inside(all, parseKey(ear.name)) - fits < 0.03 && ear.score - (home?.score ?? 0) < 0.35;
  const sections = p.sections.map((s, i) => {
    const a = Math.min(Math.round(s.t / p.bar), bars - 1), z = Math.min(Math.max(Math.round((s.t + s.len) / p.bar), a + 1), bars), l = [...load.slice(a, z)], id = sectionId(p, i), own = saidOf(kept.kinds, id), kind = is(KINDS, own) ? own : kindOf(s.name), hook = is(KINDS, own) ? own === 'hook' : Boolean(s.hook) || kind === 'hook', other = is(KINDS, own) || kind !== 'other' || !s.hook ? kind : 'hook', moved = agrees ? keyOf(sum(a, z), key) : null;
    return { i, id, name: s.name, kind: other, from: s.t, to: round(s.t + s.len), bars: [a + 1, z], hook, energy: l.reduce((m, v) => m + v, 0) / l.length, plays: tracks.filter(t => use.get(t.id).slice(a, z).some(Boolean)).map(t => t.id), ...(moved ? { key: moved } : {}), ...(is(KINDS, own) ? { by: 'you' } : {}) };
  });
  const most = Math.max(...sections.map(s => s.energy), 1e-9); for (const s of sections) s.energy = round(Math.sqrt(s.energy / most));   // as an amplitude: half is 6 dB less
  f = { key: p.key, scale: scaleOf(key), bpm: p.bpm, meter: p.meter, bar: p.bar, bars, seconds: round(end * 60 / p.bpm), sections, tracks, chords, drums: drumsOf(p), heard: ear && { key: ear.name, sure: round(ear.sure), fits: round(fits), agrees },
    mix: { vol: p.mix?.vol ?? 1, effects: [...(p.master || []).filter(u => u.fx !== 'level').map(u => u.fx), ...(p.mix?.rack || []).filter(u => !u.off).map(u => u.fx)], strip: p.mix?.strip || null }, ducks: tracks.filter(t => t.duck).map(t => ({ track: t.id, by: t.duck.by, row: t.duck.row ?? null, db: t.duck.db, ms: t.duck.ms })) };
  known.set(p, f); return f;
}
/** the key a section has moved to: the same scale on another note, when its notes clearly lie there and not in the song's key */
function keyOf(tones, key) {
  const sum = tones.reduce((a, x) => a + x, 0); if (sum < 8 || tones.filter(x => x > sum * 0.03).length < 5) return null; const now = inside(tones, key); if (now > 0.86) return null; let best = null;
  for (let d = 1; d < 12; d++) { const pcs = new Set([...key.pcs].map(x => (x + d) % 12)), s = inside(tones, { pcs }), near = Math.min(d, 12 - d); if (s > now + 0.1 && s > 0.94 && (!best || s - near * 0.004 > best.s)) best = { s: s - near * 0.004, d }; }
  if (!best) return null; const mode = /\s(.+)$/.exec(key.name)?.[1] || 'major', tonic = (key.tonic + best.d) % 12, name = (/major|lydian|mixolydian/.test(mode) ? ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'] : ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'])[tonic]; return `${name} ${mode}`;
}
