// Project -> Sonic Pi script (.rb): the song as it is now, for playing and working on in the Sonic Pi app.
//
// The sounds of every track become small functions, its loops texts with a word for every note, and the song a list of sections that say which
// loops each track plays. The script triggers the events of compile(), no more and no less; test/sonicpi.test.mjs compares them one by one.

import { plain } from '../sounds/plain.js';
import { SLOW, compile, glides, isPitched, layerEnvelope } from '../compile.js';
import { ramps } from '../bend.js';
import { lengthOf, notesOnly, sided } from '../model.js';
import { trackLevels } from '../session.js';
import { mixerOnly } from './leftout.js';
import { stopOf, without } from '../players/feel.js';
import { barOf, clock, parseKey } from '../theory.js';

const EPS = 1e-4, LIMIT = 30000;                       // bytes; tools/check.rb refuses longer scripts
const NEAR = 3e-4;                                     // beats: times and lengths may be this far off to become round numbers
const SAME = 7e-4;                                     // beats: starts closer than this are one moment, here and in the player
const num = (x, digits = 4) => String(+x.toFixed(digits) || 0);
const bare = s => s.replace(/^(-?)0\./, '$1.');
/** the shortest number that is at most `tol` off */
const short = (x, tol) => { for (let d = 0; d < 6; d++) if (Math.abs(+x.toFixed(d) - x) <= tol) return num(x, d); return num(x, 6); };
const percent = (level, tol = 2e-4) => short(level * 100, level * 100 * tol);
/**
 * Texts of the song in the script. A new line would end the comment it stands in, and what follows would run as code. Sonic Pi changes a script before it runs it,
 * strings and comments too: "(ring 1" becomes " ring(1", ":a:bc" a symbol, and "scale = 2" is refused; there the last sign is written as its number.
 */
const RINGS = '(?:bools|chord|chord_degree|chord_invert|doubles|halves|knit|line|midi_notes|note_range|octs|ramp|range|ring|sample_names|sample_paths|scale|spread|stretch|vector)';
const CODE = new RegExp(`\\((?=\\s*${RINGS}([,\\s]|$))|\\b${RINGS}\\s*=(?=[\\s\\w]|$)|:[\\w!?=]+:(?=[\\w!?=]{2})`, 'g');
const harmless = s => s.replace(CODE, m => `${m.slice(0, -1)}\\x${m.charCodeAt(m.length - 1).toString(16)}`), inLine = (s, space = ' ') => s.replace(/[\s\0-\x1f\x7f-\x9f]+/g, space);
const quote = s => `"${harmless(s.replace(/[\\"]|#(?=[{$@])/g, '\\$&'))}"`, remark = s => harmless(inLine(s));
const count = (map, key, n = 1) => map.set(key, (map.get(key) || 0) + n);
const most = counts => [...counts].reduce((a, b) => b[1] > a[1] ? b : a)[0];
const plus = x => x ? ` ${x < 0 ? '-' : '+'} ${num(Math.abs(x))}` : '';
const byTime = (a, b) => a.t - b.t;
const isSample = la => la.y[0] === '*';

/** words of a text as a name Ruby accepts, about `max` letters long */
function nameOf(text, max) {
  const words = text.normalize('NFD').toLowerCase().replace(/pre-?chorus/, 'pre').replace(/['’\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter(Boolean); let name = words.shift() || 'loop';
  for (const w of words) { if (name.length + w.length >= max) break; name += `_${w}`; }
  return name.slice(0, max + 4).replace(/^(?=\d|[a-g][sb]?\d|[mx]\d*$)/, 'n_');   // not a number or a word that means a note
}
const slug = (text, max, used) => { const name = nameOf(text, max); let out = name; for (let k = 2; used.has(out); k++) out = `${name}_${k}`; used.add(out); return out; };

// ---------------------------------------------------------------- sounds: the voices of a track become functions

const FOLLOWS = { s: ['sustain', 'release'], r: ['release'], x: [] };                 // what depends on the length of a note
const tuning = la => 12 * Math.log2(Math.abs(la.a.rate ?? 1));
const DONE = new Set(['rate', 'pan', 'beat_stretch', 'pitch_stretch', 'onset', 'slice', 'num_slices', 'pick']);   // rate and pan are handled apart, the rest is part of rate, start and finish
// a song can come from somebody else, and what is written here runs as a program
const WORD = /^[a-z_]\w*$/i, argsOf = la => Object.entries(la.a).filter(([k]) => !DONE.has(k) && WORD.test(k));
/** What a layer is apart from its level, its pan and what follows the note: the length and, for samples relative to `base`, the pitch. `open`: and apart from the values of its arguments. */
const kind = (la, base = 0, open) => JSON.stringify([la.y, la.p, la.m, la.dn || 0, la.dt || 0, la.c, isSample(la) && +(tuning(la) - base).toFixed(2), la.a.rate < 0,
  argsOf(la).filter(([k]) => !FOLLOWS[la.m].includes(k)).map(([k, v]) => [k, open ? 0 : +v.toFixed(5)])]);
/** slow: an attack that gives way in shorter notes, see layerEnvelope() in compile.js; spare: how much longer than such a note it may be */
const slow = la => la.m === 's' && la.a.attack > SLOW, spare = (la, voice) => slow(la) ? la.a.attack + (la.a.sustain || 0) + (la.a.release ?? 1) - voice.len - 0.02 : 0;
/**
 * Notes with a pitch line (bend.js): their sounds are functions of their own, which take the number of a line in `bends`. A synth slides, a sample goes through Sonic Pi's
 * pitch shifter, a plucked string cannot. A line in the script: the pitch it starts from, then [beat, beats it takes, semitones, shape, curve, times]; semitones [a, b]: to a, to b, to a ...
 */
const slides = (project, la) => la.y !== 'pluck' && glides(project, la);
const straight = la => ({ ...la, bent: true, c: la.c?.map(({ dt, a: { dn, ...a } }) => ({ dt, a: Object.fromEntries(Object.entries(a).filter(([k]) => !k.startsWith('note_slide'))) })).filter(c => Object.keys(c.a).length) });
function bendText(project, note) {
  const { start, steps } = ramps(note.s, note.l, 60 / project.bpm), out = []; let run = null;
  for (const { at, take, to, shape, curve } of steps) {
    if (run && shape === 3 && run.shape === 3 && Math.abs(take - run.take) < 1e-6 && Math.abs(at - run.at - run.n * take) < 1e-6 && (run.n === 1 || Math.abs(to - run.to[run.n % 2]) < 1e-4)) { run.to[run.n % 2] = to; run.n++; continue; }
    out.push(run = { at, take, to: [to], shape, curve, n: 1 });
  }
  return `[${[num(start, 3), ...out.map(({ at, take, to, shape, curve, n }) => { const late = at < 0.012 ? 0.012 - at : 0, l = [num(at + late), num(Math.max(take - late, 0.005)), to.length > 1 ? `[${to.map(x => num(x, 3)).join(', ')}]` : num(to[0], 3), String(shape), num(curve, 2), String(n)]; while (l.length > 3 && l.at(-1) === { 6: '1', 5: '0', 4: '3' }[l.length]) l.pop(); return `[${l.join(', ')}]`; })].join(', ')}]`;
}
const alike = (a, b) => a.every((la, i) => Math.abs(la.amp * b[0].amp - b[i].amp * a[0].amp) <= la.amp * b[0].amp * 3e-4);

/** Single sounds of a drum track struck together that add up to another sound of the track, the parts of a stick click for example, become that sound. */
function gather(track, notes) {
  const out = new Set(notes), only = m => !m.s && track.voices[m.x || 0].layers.length === 1 && track.voices[m.x || 0].layers[0];
  const sound = (la, n, v) => ({ kind: kind({ ...la, dn: 0 }, isSample(la) ? tuning(la) : 0), n: n + (isSample(la) ? tuning(la) : la.dn || 0), amp: la.amp * v });
  if (track.kind === 'drums') for (const [x, { layers }] of track.voices.entries()) if (layers.length > 1) for (const h of notes) {
    if (h.s || !out.has(h) || !only(h)) continue;
    const [a, ...more] = layers.map(la => sound(la, 60, 1)), b = sound(only(h), h.n, h.v ?? 1), up = b.n - a.n, v = b.amp / a.amp; if (a.kind !== b.kind) continue;
    const others = more.map(w => [...out].find(o => {
      if (o === h || !only(o) || Math.abs(o.t - h.t) > EPS || (o.b || 0) !== (h.b || 0)) return false;
      const y = sound(only(o), o.n, o.v ?? 1); return y.kind === w.kind && Math.abs(y.n - w.n - up) < 5e-3 && Math.abs(y.amp / w.amp / v - 1) < 1.5e-3;
    }));
    if (others.every(Boolean)) { for (const o of [h, ...others]) out.delete(o); out.add({ ...h, x, n: +(60 + up).toFixed(4), v }); }
  }
  return [...out];
}

/** The parts of each voice that become functions of their own: a guitar string and the noise of the pick, if other notes have the string alone. */
function splitVoices(track) {
  const held = v => v.layers.filter(la => la.m !== 'x'), text = las => las.map(la => kind(la)).join();
  return track.voices.map(v => {
    const h = held(v), struck = v.layers.filter(la => la.m === 'x');
    return track.kind !== 'drums' && h.length && struck.length && track.voices.some(o => o !== v && text(held(o)) === text(h)) ? [h, struck] : [v.layers];
  });
}

/** Voices that differ only in pan and sound together are the left, the right and the middle of one choir: Map voice -> its choir, in the order of the first chord. */
function choirsOf(track, loops, parts) {
  const of = new Map(), text = x => track.voices[x].layers.map(la => kind(la) + la.amp).join(), same = (x, y) => parts[x].length === 1 && parts[y].length === 1 && text(x) === text(y);
  if (track.kind !== 'drums') for (const q of loops) for (const m of q.notes) for (const o of q.notes) {
    const x = m.x || 0, y = o.x || 0; if (x === y || Math.abs(m.t - o.t) > EPS || m.n > o.n || !same(x, y)) continue;
    const c = of.get(x) || of.get(y) || [x]; if (!c.includes(x)) c.push(x); if (!c.includes(y)) c.push(y); of.set(x, c).set(y, c);
  }
  return of;
}

const isRound = d => Math.abs(d * 24 - Math.round(d * 24)) < 0.02, rounded = d => isRound(d) ? Math.round(d * 24) / 24 : d;
/**
 * Lengths as a person counts them: a note of "two beats" may have been recorded as 1.805 beats, 1.2 held and 0.6 fading. Finds for the lengths
 * of one sound the straight lines that give sustain and release; best are those that make most lengths round.
 */
function laws(points, ringing) {
  const left = [...points].sort((p, q) => q.n - p.n), out = [];
  const usual = p => { const g = rounded(most(p.gaps)); return !ringing && p.l > g * 0.4 && p.l < g * 1.6 ? g : p.l; };   // most often a note lasts until the next one
  while (left.length) {
    let best = null;
    const attempt = (p, q, d, e) => {
      const a = q ? (q.l - p.l) / (e - d) : 1, b = p.l - a * d; if (!(a > 0.8 && a < 1.2)) return;
      const f = p.env.map((v, i) => { const u = q ? (q.env[i] - v) / (e - d) : p.slope[i]; return [u, v - u * d]; }); if (f.some(([u]) => u < -0.01 || u > 4)) return;   // two notes that have nothing to do with each other
      const own = left.filter(m => m === p || (m.l - b) / a > 0.01 && f.every(([u, w], i) => Math.abs(u * (m.l - b) / a + w - m.env[i]) < NEAR) && m.spare.every((x, i) => Math.abs(x - p.spare[i]) < NEAR));
      const score = own.reduce((s, m) => s + (isRound((m.l - b) / a) ? 1 : 0.5) + m.n * 1e-6, 0);
      if (own.length && (!best || score > best.score)) best = { score, a, b, f, own };
    };
    const tries = left.slice(0, 40);
    for (const p of tries) {
      attempt(p, null, usual(p));
      for (const q of tries) if (q !== p) { attempt(p, q, usual(p), usual(q)); attempt(p, q, usual(p), usual(p) + q.l - p.l); }
    }
    out.push(best); for (const p of best.own) left.splice(left.indexOf(p), 1);
  }
  return out;
}
/** the roundest line through the points [length, value] */
function neat([u, w], points) {
  for (let k = 1; k < 6; k++) { const a = +u.toFixed(k) || 0, b = +w.toFixed(k) || 0; if (points.every(([d, y]) => Math.abs(a * d + b - y) < NEAR)) return [a, b]; }
  return [u, w];
}

/** Rare sounds that differ in a few arguments, such as bells thrown across the stereo field, share a function; the texts name the arguments that change. */
function shared(groups) {
  const shapes = new Map(), out = new Set(groups), points = g => [...g.points.values()], hits = g => points(g).reduce((n, p) => n + p.n, 0), rows = g => new Set(points(g).flatMap(p => [...p.loops])).size;
  const value = (g, k) => g.layers[0].a[k] || 0, names = ([{ layers: [la] }]) => ['pan', ...argsOf(la).map(([k]) => k).filter(k => !FOLLOWS[la.m].includes(k))], differ = list => names(list).filter(k => list.some(g => value(g, k) !== value(list[0], k)));
  for (const g of groups) if (g.layers.length === 1 && !g.bent && !g.choir && !slow(g.layers[0])) { const key = `${g.tune} ${kind(g.layers[0], g.base, true)}`; if (!shapes.has(key)) shapes.set(key, []); shapes.get(key).push(g); }
  for (const list of shapes.values()) {
    // letters: naming the arguments takes `cost` for every hit, a function of its own about 110, and 25 for its row in every loop
    const cost = differ(list).reduce((n, k) => n + k.length + 6, 0), rare = list.filter(g => hits(g) * cost < 110 + 25 * rows(g)).sort((a, b) => hits(b) - hits(a)); if (rare.length < 3) continue;
    const [one] = rare; one.open = differ(rare);
    for (const g of rare) { for (const p of points(g)) { p.set = one.open.map(k => [k, value(g, k)]); one.points.set(p.id, p); } if (g !== one) out.delete(g); }
  }
  return [...out];
}

/**
 * The sounds a track needs for these loops: {sounds, play}. play(note) = the hits of a note: {s: sound, n: pitch, level, d: length as counted
 * (null: the sound has its own), place: in the choir, set: the arguments the text names, [[name, value], ...], t: beat, b: effect slot}
 */
function instrument(track, loops, name, bends) {
  const parts = splitVoices(track), choirs = choirsOf(track, loops, parts), drums = track.kind === 'drums', groups = [], at = new Map(), sounds = [], bendable = parts.map(l => l.map(las => bends && las.some(la => slides(bends.project, la)) && las.map(la => slides(bends.project, la) ? straight(la) : la)));
  const bent = (m, i) => m.s && bendable[m.x || 0][i], lines = new Map(), bendSet = m => { const k = bends.number(m); if (!lines.has(k)) lines.set(k, [['bend', k]]); return lines.get(k); };
  const id = (m, i) => `${bent(m, i) ? 'bent' : ''}${m.x || 0}/${i}/${parts[m.x || 0][i].some(la => la.m !== 'x') ? m.l : ''}`;
  for (const q of loops) {
    const starts = [...new Set(q.notes.map(m => m.t))].sort((a, b) => a - b);
    for (const m of q.notes) parts[m.x || 0].forEach((own, i) => {
      const layers = bent(m, i) || own;
      const x = m.x || 0, base = !drums && layers.every(isSample) ? tuning(layers[0]) : 0, held = layers.some(la => la.m !== 'x');
      const tune = Math.round((base % 1 + 1) * 100) % 100, key = [bent(m, i) ? 'bent' : '', tune, choirs.get(x)?.join() ?? layers.map(la => num(la.a.pan || 0)), ...layers.map(la => kind(la, base))].join();
      let g = groups.find(o => o.key === key && alike(layers, o.layers)); if (!g) groups.push(g = { key, layers, held, base, tune, choir: choirs.has(x), bent: Boolean(bent(m, i)), points: new Map() });
      let p = g.points.get(id(m, i));
      if (!p) {
        const env = layers.flatMap(la => { const a = layerEnvelope(la, track.voices[x], m.l); return FOLLOWS[la.m].map(k => a[k] ?? (k === 'release' ? 1 : 0)); });
        g.points.set(id(m, i), p = { id: id(m, i), x, l: m.l, n: 0, gaps: new Map(), amp: layers[0].amp, base, env, spare: layers.map(la => spare(la, track.voices[x])), slope: layers.flatMap(la => FOLLOWS[la.m].map(k => k === 'sustain' ? 1 : 0)), loops: new Set() });
      }
      p.n++; p.loops.add(q); count(p.gaps, +((starts.find(t => t > m.t + EPS) ?? q.len) - m.t).toFixed(4));
    });
  }
  for (const { layers, held, base, points, open, bent: slid } of shared(groups)) {
    const ringing = held && !layers.some(la => la.m === 's'), all = [...points.values()];
    for (const law of held ? laws(all, ringing) : [{ a: 1, b: 0, f: [], own: all }]) {
      const own = law.own.sort((p, q) => q.n - p.n), first = own[0], length = p => (p.l - law.b) / law.a, lens = own.map(length);
      const s = { layers, amp: first.amp, base, x: first.x, spare: first.spare, a: law.a, b: law.b, lens, n: own.reduce((k, p) => k + p.n, 0), loops: new Set(own.flatMap(p => [...p.loops])) };
      s.f = law.f.map((f, i) => neat(f, own.map(p => [length(p), p.env[i]]))); s.total = neat([law.a, law.b], own.map(p => [length(p), p.l])); s.choir = choirs.get(first.x); s.open = slid ? ['bend'] : open || [];
      s.long = held && (!ringing || new Set(own.map(p => p.l)).size > 1); s.usual = ringing && s.long ? lens.find(d => d > EPS) : null; if (!s.long) s.total = [0, first.l];
      for (const p of own) at.set(p.id, { s, d: s.long ? length(p) : null, shift: Math.round(p.base - s.base), level: p.amp / s.amp, place: s.choir ? s.choir.indexOf(p.x) : 0, set: p.set });
      sounds.push(s);
    }
  }
  sounds.sort((a, b) => b.n - a.n);
  // the same voice with something more on its long notes, such as vibrato: one function that looks at the length
  for (const s of sounds) for (const o of sounds) {
    if (s === o || s.into || o.into || s.more || o.more || s.usual || o.usual || s.choir || o.choir || s.open.length || o.open.length || !s.long || !o.long || Math.abs(s.a - o.a) + Math.abs(s.b - o.b) > 1e-3 || ![...s.loops].some(q => o.loops.has(q))) continue;
    const [lo, hi] = Math.max(...s.lens) < Math.min(...o.lens) ? [s, o] : [o, s], x = Math.max(...lo.lens), y = Math.min(...hi.lens);
    if (x < y - 0.01) { o.into = s; s.more = { lo, hi, at: num((x + y) / 2, 2) }; }
  }
  const out = sounds.filter(s => !s.into), used = new Set(['names']), rows = track.rows || [], word = text => text.split(' ')[0];
  const row = text => word(text).length > 4 && !rows.some(o => o !== text && word(o) === word(text)) ? word(text) : text;   // "Closed hat" is "closed" if nothing else is
  out.forEach((s, i) => {
    const sample = s.layers.every(isSample) && s.layers[0].y.split('_').at(-1), first = loops.find(q => s.loops.has(q));
    s.key = drums ? slug(row(rows[track.voices[s.x].row] || s.layers[0].y), 12, used) : i ? slug(sample || first.title.split(/[\s(-]/)[0], 12, used) : '';
    s.name = s.key ? `${name}_${s.key}` : name; s.track = track;
  });
  const play = m => parts[m.x || 0].map((_, i) => {
    const p = at.get(id(m, i)), s = p.s.into || p.s; return { s, n: m.n + p.shift, level: (m.v ?? 1) * p.level / (s.full || 1), d: p.d, place: p.place, set: bent(m, i) ? bendSet(m) : p.s.open.includes('bend') ? undefined : p.set, t: m.t, b: m.b || 0, w: m.w };
  });
  for (const s of out) {   // 100 % is the level that makes the texts shortest, but no whisper
    const levels = loops.map(q => q.notes.flatMap(play).filter(h => h.s === s).sort(byTime).map(h => +h.level.toFixed(4))), all = levels.flat(), often = new Map(); for (const l of all) count(often, l);
    const size = full => levels.reduce((sum, row) => row.reduce((n, l, k) => n + (l === full || (!drums && l === row[k - 1]) ? 0 : percent(l / full, 4e-3).length), sum), 0);
    const loudest = Math.max(...all); s.full = [...often].sort((a, b) => b[1] - a[1]).slice(0, 8).map(x => x[0]).filter(l => l > loudest / 10).concat(loudest).map(l => [l, size(l)]).reduce((a, b) => b[1] < a[1] ? b : a)[0];
  }
  return { sounds: out, play, name, used };
}

// a sample goes through Sonic Pi's bigger player as soon as one of its arguments is not among these
const SIMPLE = /^(amp|pan|cutoff|lpf|hpf|rate|rpitch|attack|decay|sustain|release|attack_level|decay_level|sustain_level|env_curve)(_slide.*)?$/;
const linear = ([u, w]) => u ? `${u === 1 ? '' : `${num(u, 6)} * `}len${plus(w)}` : num(w);
const formula = ([u, w]) => u && w < 0 ? `[${linear([u, w])}, 0].max` : linear([u, Math.max(w, u ? w : 0)]);
/** attack and decay of the first layer: what every note keeps, however short */
const kept = s => { const { attack = 0, decay = 0 } = s.track.voices[s.x].layers[0].a; return attack + decay; };
/**
 * [sustain and release of a layer as Ruby, the variable they need]. A sound that is cut by the end of a block takes `max`, the beats that are left until then:
 * `cut` is what the note has too much, the sustain loses it first, then the release. A layer that rings longer or shorter than the note keeps its `part`.
 */
function envelopeText(la, f, s) {
  if (!s.cut) return [f.map(formula)]; const held = la.m === 's', [S, R] = held ? f : [[0, 0], f[0]], [u, w] = [0, 1].map(k => +(S[k] + R[k] - s.total[k]).toFixed(6));
  if (!held && (u || Math.abs(w + kept(s)) > NEAR)) return [[`${R[0] && R[1] ? `(${linear(R)})` : formula(R)} * part`], 'part'];
  const left = `max${u ? ` ${u < 0 ? '-' : '+'} ${num(Math.abs(u), 6)} * len` : ''}${plus(w)}`, release = `[${u || w < -0.03 ? `[${left}, 0.02].max` : left}, ${formula(R)}].min`;
  return held ? [[S[0] || S[1] ? `[${linear(S)} - cut, 0].max` : '0', release], 'cut'] : [[release]];
}
/** the lines that work out `cut` and `part` */
function limitsText(s, needs) {
  const a = kept(s), max = a > 0.03 ? `[max - ${num(a)}, 0.02].max` : a ? `(max - ${num(a)})` : 'max', length = linear([s.total[0], s.total[1] - a]);
  return [...needs.has('cut') ? [`cut = [${linear(s.total)} - max, 0].max`] : [], ...needs.has('part') ? [`part = [${max} / ${/ [-+] /.test(length) ? `(${length})` : length}, 1].min`] : []];
}
/** The layers of a sound as Ruby: [{play: 'synth :saw', args: Map name -> text, more: control lines, late: beats, needs: 'cut' or 'part'}] */
function layerCode(s, full = 1) {
  const { layers, choir, open, amp, track } = s; let i = 0;
  return layers.map((la, j) => {
    const args = new Map(isPitched(la) ? [['note', `n${plus(la.dn)}${la.bent ? ' + bends[bend][0]' : ''}`]] : []), loud = la.amp * amp * full / layers[0].amp, level = short(loud, loud * 2e-4), follows = FOLLOWS[la.m], [values, needs] = follows.length ? envelopeText(la, s.f.slice(i, i += follows.length), s) : [];
    for (const [k, v] of argsOf(la)) args.set(k, num(v)); follows.forEach((k, n) => args.set(k, values[n]));
    if (slow(la)) {   // a slow attack takes what the length of the note leaves it
      const { attack } = la.a, less = s.spare[j], [u, w] = s.total, lens = s.lens.map(d => u * d + w), limits = [...lens.some(l => l + less < attack - NEAR) ? [linear([u, w + less])] : [], ...s.cut ? [`max${plus(+less.toFixed(4))}`] : []];
      const text = `[${[num(attack), ...limits].join(', ')}].min`; if (limits.length) args.set('attack', Math.min(...lens, ...s.cut ? [0.05] : []) + less < 0.01 ? `[${text}, 0.01].max` : text);
    }
    if (isSample(la)) {
      if (!la.p.startsWith('basic') && argsOf(la).every(([k]) => SIMPLE.test(k))) args.set('finish', '1');
      if (la.a.rate < 0) args.set('rate', '-1'); args.set('rpitch', `n${plus(+(tuning(la) - 60).toFixed(s.back ? 3 : 2))}`);
    }
    const pan = (choir || [null]).map(x => num((x === null ? la : track.voices[x].layers[j]).a.pan || 0));
    if (pan.some(p => p !== '0')) args.set('pan', choir ? `[${pan.join(', ')}].ring[i]` : pan[0]); for (const k of open) if (k !== 'bend') args.set(k, k); if (la.bent && isSample(la)) args.set('pitch', 'bends[bend][0]'); args.set('amp', `${level === '1' ? '' : `${level} * `}amp`);
    const more = (la.c || []).map(({ dt, a: { dn, ...rest } }) => {
      const change = `control s${dn === undefined ? '' : `, note: n${plus((la.dn || 0) + dn)}`}${argText(rest)}`; return dt > EPS ? `time_warp(${num(dt)}) { ${change} }` : change;
    });
    if (la.bent) more.push(isSample(la) ? 'glide s, 0, bends[bend], :pitch' : `glide s, n${plus(la.dn)}, bends[bend]`);
    const back = s.back && !j && la.a.rate < 0 && isSample(la) && ['rpitch', 'start', 'finish'].filter(k => args.has(k) && (k !== 'finish' || la.a.finish !== undefined)).map(k => `, ${k}: ${args.get(k)}`).join('');   // a reversed cymbal leads to a beat, whatever the tempo
    const late = !back && back !== '' ? la.dt ? num(la.dt) : '' : `[${num(track.voices[s.x].len)} - sample_duration(:${la.y.slice(1)}${back}), ${num(la.dt || 0)}].max`;
    return { play: isSample(la) ? `sample :${la.y.slice(1)}` : `synth :${la.y}`, args, more, late, needs };
  });
}
const argText = a => Object.entries(a).filter(([k]) => WORD.test(k)).map(([k, v]) => `, ${k}: ${num(v)}`).join('');
const indent = lines => lines.map(l => `  ${l}`);
function functionText(s) {
  const params = ['n', 'amp', ...(s.long || s.choir ? [s.usual ? `len = ${num(s.usual)}` : 'len'] : []), ...(s.choir ? ['i'] : [])], named = [...s.open.map(k => [k, num(s.layers[0].a[k] || 0)]), ...s.cut ? [['max', '99']] : []], first = `define :${s.name} do |${[...params, ...named.map(x => x.join(': '))].join(', ')}|`;
  if (s.like) return [first, `  ${s.like.name} ${[...params.map(p => p.split(' ')[0]), ...named.map(([k]) => `${k}: ${k}`)].join(', ')}   # the same, for another effect`, 'end'];
  const [lo, hi = []] = (s.more ? [s.more.lo, s.more.hi] : [s]).map(o => layerCode({ ...o, track: s.track, cut: s.cut }, s.full)), all = [...lo, ...hi];
  const same = [...all[0].args].filter(([k, v]) => all.every(l => l.args.get(k) === v)), text = same.map(([k, v]) => `${k}: ${v}`).join(', '), share = (all.length - 1) * text.length > 12 + 8 * all.length;
  const line = l => {
    const own = [...l.args].filter(([k]) => !share || !same.some(x => x[0] === k)).map(([k, v]) => `${k}: ${v}`), code = [`${l.more.length ? 's = ' : ''}${[l.play, ...own, ...share ? ['**same'] : []].join(', ')}`, ...l.more];
    return l.late ? [`time_warp ${l.late} do`, ...indent(code), 'end'] : code;
  };
  const a = lo.map(line), b = hi.map(line), has = (ls, l) => ls.some(m => m.join() === l.join()), only = (ls, not) => indent(ls.filter(l => !has(not, l)).flat());
  const body = s.more ? [...a.filter(l => has(b, l)).flat(), `if len < ${s.more.at}`, ...only(a, b), 'else', ...only(b, a), 'end'] : a.flat();
  return [first, ...indent([...limitsText(s, new Set(all.map(l => l.needs))), ...share ? [`same = { ${text} }`] : [], ...body]), 'end'];
}

// ---------------------------------------------------------------- loops: one word per note

const GRIDS = [1, 2, 3, 4, 6, 8, 12];   // steps per beat
const SHARP = ['c', 'cs', 'd', 'ds', 'e', 'f', 'fs', 'g', 'gs', 'a', 'as', 'b'], FLAT = ['c', 'db', 'd', 'eb', 'e', 'f', 'gb', 'g', 'ab', 'a', 'bb', 'b'];
const noteText = (n, flats) => Math.abs(n - Math.round(n)) < 1e-3 && n >= 12 ? `${(flats ? FLAT : SHARP)[Math.round(n) % 12]}${Math.floor(Math.round(n) / 12) - 1}` : `m${num(n, 3)}`;

/** What one sound plays in a loop as text, `per` steps a beat. A word takes its own length or one step; a hit that starts before the word in front of it has ended gets its beat with an @. */
function lineText(hits, s, per, { drums, flats, bar }) {
  const chords = [], atoms = [], state = new Map(), tol = NEAR * per, line = bar && bar * per; let now = 0, level = '';
  for (const h of [...hits].sort(byTime)) {
    if (!level || Math.abs(level / 100 - h.level) > h.level * 4e-3) level = percent(h.level, 4e-3); let c = !drums && chords.findLast(x => Math.abs(x.t - h.t) < EPS && x.d === h.d && x.level === level && x.set === h.set && (!s.choir || x.notes[h.place] === undefined));
    if (!c) chords.push(c = { t: h.t, d: h.d, level, set: h.set, notes: [] }); c.w ||= h.w;
    if (s.choir) c.notes[h.place] = h.n; else c.notes.push(h.n);
  }
  const put = (atom, steps) => { if (line && now > tol && Math.abs(now / line - Math.round(now / line)) * line < tol && atoms.at(-1) !== '|') atoms.push('|'); atoms.push(atom); now += steps; };
  for (const c of chords) {
    const own = c.d === null || (s.usual !== null && Math.abs(c.d - s.usual) < EPS), steps = own ? '1' : short(c.d * per, tol), end = c.t + steps / per, notes = s.choir ? c.notes : c.notes.sort((a, b) => a - b);
    const what = Array.from(notes, n => n === undefined ? '_' : noteText(n, flats)).join('+') + (own || (steps === '1' && s.usual === null) ? '' : `:${bare(steps)}`), times = c.level === '100' ? '' : `*${c.level}`;
    const set = (c.set || []).filter(([k, v]) => state.get(k) !== v).map(([k, v]) => { state.set(k, v); return `${k}:${bare(short(v, Math.max(Math.abs(v), 1) * 3e-4))} `; }).join('');
    const word = { set, ...drums && what === 'c4' ? { what: c.level === '100' ? 'x' : c.level, times: '' } : { what, times } };
    if (c.t * per < now - tol || (!own && chords.filter(x => x.t > c.t + NEAR && x.t < end - NEAR).length > 1)) { c.at = +num(c.t); atoms.push({ ...word, at: `${bare(num(c.t))}@` }); continue; }
    for (let gap; (gap = c.t * per - now) > tol;) { const r = short(line ? Math.min(gap, (Math.floor((now + 2 * tol) / line) + 1) * line - now) : gap, tol); put(r === '1' ? '-' : r === '2' ? '- -' : `-${bare(r)}`, +r); }
    c.at = now / per; put(word, +steps);
  }
  const words = []; let last, loud = '';
  for (let i = 0, n; i < atoms.length; i += n) {
    const { what, times, set, at = '' } = atoms[i], again = k => k === 1 && what.length < 4 ? what : `%${k > 1 ? k : ''}`; n = 1; if (!what) { words.push({ text: atoms[i] }); continue; }
    if (!drums && !at) while (atoms[i + n]?.what === what && atoms[i + n].times === times && !atoms[i + n].at && !atoms[i + n].set) n++;
    if (drums || what !== last) { words.push({ text: set + at + what, times }); if (n > 1) words.push({ text: again(n - 1), times }); } else words.push({ text: set + at + again(n), times });
    last = what;
  }
  const out = words.map(({ text, times }, i) => {   // a level that stays for more than one word gets a word of its own
    if (times === undefined || times === loud) return text; if (drums || words.slice(i + 1).find(w => w.times !== undefined)?.times !== times) return text + (times || '*100');
    loud = times; return `${times || '*100'} ${text}`;
  });
  return { text: out.join(' '), chords };
}

/** The words of a sung loop, a piece for every moment something starts: hyphens inside words, ~ = the syllable goes on, _ = a note without one. */
function wordsText(chords) {
  const all = [], out = []; let last = -1;
  for (const { at, w } of chords.sort((a, b) => a.at - b.at)) { if (at - last > SAME) all.push(''); last = at; all.push(all.pop() || inLine(w || '', '\u00a0').trim()); }
  while (all.length && !all.at(-1)) all.pop();
  for (const w of all) {
    const before = out.at(-1);
    if (w !== '~') out.push(w ? w + (w.endsWith('-') ? '' : ' ') : '_ ');
    else if (!before || before === '_ ') out.push('~');
    else { out[out.length - 1] = before.replace(/[- ]$/, ''); out.push(`~${before.at(-1)}`); }
  }
  return out.join('').trim();
}

/** one entry of a track's list of loops, with the step that makes it shortest */
function loopText(q, inst, ctx) {
  const lines = new Map(); let best = '', words;
  for (const h of hitsOf(q, inst)) { if (!lines.has(h.s)) lines.set(h.s, []); lines.get(h.s).push(h); }
  const order = [...lines].sort(([a], [b]) => inst.sounds.indexOf(a) - inst.sounds.indexOf(b)), rap = !q.notes.some(m => m.w && ctx.track.voices[m.x || 0].layers.some(isPitched));
  for (const per of GRIDS) {
    const all = order.map(([s, hits]) => lineText(hits, s, per, ctx)), text = `${num(q.len, 5)}/${per} ${all.map((l, i) => `${order[i][0].key ? `${order[i][0].key} ` : ''}${l.text}`).join(',\n    ')}`;
    if (!best || text.length < best.length) { best = text; words = wordsText(all.flatMap(l => l.chords)); }
  }
  if (!ctx.bar || best.length < 120) best = best.replace(/\n +/g, ' ');
  return `${q.name}: ${quote(`${best}${words && ` = ${rap ? 'RAP: ' : ''}${words}`}`)}`;
}

// ---------------------------------------------------------------- arrangement: blocks in sections, tracks inside their effects

/** A place between two notes where the script can cut, `at` if it will do: the player lets a block end 0.002 beats early, because times are rounded. */
const cut = (before, after, at) => before < at - 0.0025 && after > at - 0.0015 ? at : (before + after) / 2 + 0.002;
/**
 * The sounding blocks of a track with the effect unit of every slot. A block in which a slot changes its unit (a sweep begins) is cut there.
 * `held`: the notes whose sound ends with a block that is cut short; `hold` is where in the block they do.
 */
function blocksOf(clips, loops, notes, held) {
  const out = [];
  for (const c of clips) {
    const own = notes.get(c.id), q = loops.get(c.p), zero = c.t - (c.off || 0), all = [], runs = [];
    for (let k = 0; k * q.len < c.len + (c.off || 0) + q.len; k++) for (const m of q.notes) all.push(zero + k * q.len + m.t);
    for (let i = 0, j; i < own.length; i = j) {
      for (j = i; j < own.length && own[j].t - own[i].t < EPS; j++);
      const now = own.slice(i, j); let run = runs.at(-1);
      if (!run || now.some(n => (run.units.get(n.note.b || 0) ?? n.unit) !== n.unit)) runs.push(run = { units: new Map(), first: now[0].t, n: 0, stop: Infinity, over: -Infinity });
      for (const n of now) { run.units.set(n.note.b || 0, n.unit); if (held.has(n)) { if (n.note.l < n.note.own) run.stop = Math.min(run.stop, n.t + n.note.l); else run.over = Math.max(run.over, n.t + n.note.l); } } run.last = now[0].t; run.n += now.length;
    }
    runs.forEach(({ units, first, last, n, stop, over }, i) => {
      const t = cut(Math.max(...all.filter(x => x < first - EPS)), first, i ? first : c.t), end = cut(last, Math.min(...all.filter(x => x > last + EPS)), runs[i + 1]?.first ?? c.t + c.len);
      const from = (t - zero) % q.len, late = from < EPS || from > q.len - EPS ? 0 : from, rounds = Math.max(Math.round((end - t) / q.len), 1);
      const whole = stop === Infinity && !late && n === rounds * q.notes.length && Math.max(...q.notes.map(m => m.t)) < q.len - 0.0025;
      out.push({ q, t, beats: end - t, from: late, times: whole ? rounds : 0, semis: c.tr || 0, level: c.g ?? 1, units, cut: stop < Infinity, hold: stop < Infinity ? stop - t : Math.max(Math.ceil(over - t - 1e-3), end - t) });   // times 0: not a number of whole rounds
    });
  }
  return out.sort(byTime);
}

const hitsOf = (q, inst) => q.notes.flatMap(inst.play).map(h => { const s = q.twins?.get(`${h.s.name}/${h.b}`); return s ? { ...h, s } : h; });
/** Where every sound of a block goes: b.sounds = Map sound -> effect unit. A sound that goes two ways in one loop gets a second name there. */
function route(blocks, inst) {
  const clash = () => {
    for (const b of blocks) {
      b.sounds = new Map();
      for (const h of hitsOf(b.q, inst)) {
        const u = b.units.get(h.b); if (u === undefined) continue; if ((b.sounds.get(h.s) ?? u) !== u) return [b.q, h];
        b.sounds.set(h.s, u);
      }
    }
  };
  for (let c; (c = clash());) {
    const [q, { s, b }] = c; let twin = inst.sounds.find(x => x.like === s && x.slot === b);
    if (!twin) { const key = slug(`${s.key || 'main'} ${b + 1}`, 16, inst.used); inst.sounds.push(twin = { ...s, like: s, slot: b, key, name: `${inst.name}_${key}` }); }
    (q.twins ??= new Map()).set(`${s.name}/${b}`, twin);
  }
}

/** The parts of a track: blocks that go through the same effects, {units: Map sound -> effect unit, blocks}. A drum loop whose snare alone goes to the reverb stays one block. */
function partsOf(blocks) {
  const out = [], units = b => new Set(b.sounds.values()), join = (x, b) => { x.blocks.push(b); for (const [s, u] of b.sounds) x.units.set(s, u); };
  const add = (b, fits) => { let x = out.find(fits); if (!x) out.push(x = { units: new Map(), blocks: [] }); join(x, b); };
  for (const b of blocks) if (units(b).size > 1) add(b, x => [...b.sounds].every(([s, u]) => (x.units.get(s) ?? u) === u));
  for (const b of blocks) if (units(b).size === 1) add(b, x => [...b.sounds].every(([s, u]) => x.units.get(s) === u) || new Set([...x.units.values(), ...units(b)]).size === 1);
  for (const x of out) x.blocks.sort(byTime);
  return out.sort((x, y) => x.blocks[0].t - y.blocks[0].t);
}

/** "start beat in the section, loop" and what differs from "the whole loop, once, as it is" */
function blockText({ q, t, beats, from, times, semis, level, cut, hold }, start) {
  const how = [];
  if (times > 1) how.push(`x${times}`); if (from) how.push(`from ${num(from)}`); if (!times && (cut || Math.abs(from + beats - q.len) > EPS)) how.push(`for ${num(beats)}${Math.abs(hold - beats) > 5e-4 ? ` hold ${num(hold)}` : ''}`);
  if (semis) how.push(`${semis > 0 ? '+' : ''}${num(semis)}`); if (Math.abs(level - 1) > EPS) how.push(`*${percent(level)}`);
  return [num(t - start), q.name, ...how].join(' ');
}
/** The blocks of a part as text, for every section it plays in: Map section -> text. The same loop again and again becomes one entry. */
function rowsOf(blocks, sections) {
  const rows = new Map(); let last = null;
  for (const b of blocks) {
    const s = sections.findLast(x => x.t <= b.t + EPS), row = rows.get(s);
    if (row && last.q === b.q && last.times && b.times && last.semis === b.semis && last.level === b.level && Math.abs(last.t + last.times * b.q.len - b.t) < EPS) last.times += b.times;
    else { if (row) row.push(last = { ...b }); else rows.set(s, [last = { ...b }]); }
  }
  return new Map([...rows].map(([s, row]) => [s, row.map(b => blockText(b, s.t)).join(', ')]));
}

/** what `like` and start_of() find a section by, '' if they would find another one */
const called = (s, sections) => { const name = s.name.replace(/ *\(.*\)/, ''); return sections.find(x => x.name.startsWith(name)) === s ? name : ''; };
const wrap = (fx, inner, named) => !named && inner.length === 1 && fx.length + inner[0].length < 90 ? [`with_fx(${fx}) { ${inner[0]} }`] : [`with_fx ${fx} do${named ? ' |fx|' : ''}`, ...indent(inner), 'end'];
/** seconds an effect rings on after its last note if the script does not say */
const tail = ({ fx, a }, spb) => ({ reverb: Math.min(1 + 10 * (a.room ?? 0.6), 11), gverb: a.release ?? 3, echo: (a.decay ?? 2) * spb, ping_pong: Math.log(0.01) / Math.log(a.feedback ?? 0.5) * (a.phase ?? 0.25) * spb })[fx] ?? 1;
const fxText = (u, spb) => `:${u.fx}${argText(u.a)}${Math.abs(tail(u, spb) - (u.kd ?? 1)) < 0.01 ? '' : `, kill_delay: ${num(u.kd ?? 1)}`}`;
/** The later changes of an effect: those at its start in one line, more than one after that in a thread that waits from each to the next. */
function changesText({ a: first, auto = [] }) {
  const set = a => `control fx${argText(a)}`, later = auto.filter(s => s.dt > EPS), n = later.length, news = Object.entries(Object.assign({}, ...auto.filter(s => s.dt <= EPS).map(s => s.a))).filter(([k, v]) => first[k] !== v), now = news.length ? [set(Object.fromEntries(news))] : [];
  if (n < 2) return [...now, ...later.map(s => `in_thread(delay: ${num(s.dt)}) { ${set(s.a)} }`)];
  const gap = later[n - 1].dt / n, even = later.every((s, i) => Math.abs(s.dt - (i + 1) * gap) < NEAR), keys = Object.keys(later[0].a); let t = 0;
  const waits = later.map(s => { const wait = even ? short(gap, NEAR / n) : num(s.dt - t); t += +wait; return wait; });
  if (later.some(s => Object.keys(s.a).join() !== keys.join())) return [...now, 'in_thread do', ...indent(later.map((s, i) => `sleep ${waits[i]}; ${set(s.a)}`)), 'end'];
  const turns = list => { let k = 1; while (list.some((x, i) => x !== list[i % k])) k++; return k > 1 ? `[${list.slice(0, k).join(', ')}].ring[i]` : list[0]; };
  return [...now, `in_thread { ${n}.times { |i| sleep ${turns(waits)}; control fx${keys.map(k => `, ${k}: ${turns(later.map(s => num(s.a[k])))}`).join('')} } }`];
}
/** the lines that start the parts of a track, each inside the effects it goes through */
function playTrack(track, name, parts, { insts, sections, spb, scale }) {
  const plays = new Map(), children = new Map(), put = (map, key, x) => { if (!map.has(key)) map.set(key, new Set()); map.get(key).add(x); };
  const beats = (u, a) => Object.fromEntries(Object.entries(a).map(([k, v]) => [k, (scale[`fx_${u.fx}`] || []).includes(k) ? v / spb : v]));
  const unit = k => { if (typeof k === 'number') return track.fx[k]; const i = insts.get(k), u = track.fx[i.unit]; return { ...u, a: beats(u, i.a), auto: i.ctl.map(c => ({ dt: c.t - i.t0, a: beats(u, c.a) })) }; }, above = k => (typeof k === 'number' ? track.fx[k].up : insts.get(k).up) ?? -1;
  for (const { key, units } of parts) {
    const to = new Set(units.values());
    for (const u of to) {
      const only = [...units].filter(([, x]) => x === u).map(([s]) => s.key), names = only.every(Boolean) ? `%i[${only.join(' ')}]` : `[${only.map(k => k ? `:${k}` : 'nil').join(', ')}]`;
      put(plays, u, `play_blocks :${name}${key ? `, :${key}` : ''}${to.size > 1 ? `, only: ${names}` : ''}`);
      for (let k = u; k !== -1; k = above(k)) put(children, above(k), k);
    }
  }
  const inside = (key, now) => {
    const out = [...plays.get(key) || []], start = k => typeof k === 'number' ? now : insts.get(k).t0;
    for (const k of [...children.get(key) || []].sort((a, b) => start(a) - start(b))) {
      const u = unit(k), t0 = start(k), steps = typeof k === 'number' ? [] : changesText(u);
      const lines = wrap(fxText(u, spb), [...steps, ...inside(k, t0)], steps.length);
      const s = sections.findLast(x => x.t <= t0 + EPS), name = !now && called(s, sections), late = name ? `start_of(${quote(name)})${plus(t0 - s.t)}` : num(t0 - now);
      out.push(...t0 - now > EPS ? [`in_thread delay: ${late} do`, ...indent(lines), 'end'] : lines);
    }
    return out;
  };
  return inside(-1, 0);
}

// ---------------------------------------------------------------- the script

// a line that ends with # and a sign is only for songs with: + named arguments, ! notes that blocks cut, = a section like another, ~ a track with several ways through its effects, | bar lines, ^ slides
const HOW_TO = `# The song is the list of sections at the end. There, ROW: "BEAT LOOP" is the loop LOOP of ROW from beat BEAT of the section.
#   Behind the name: x3 three times, +2 or -2 semitones, *80 at 80 %, from 2 = from beat 2 of the loop, for 6 = 6 beats of it
#   for 6 also ends the notes that are still held then: max tells a sound how many beats are left; hold 8 = they may last until beat 8 #!
#   like: "Chorus 1" = everything else as in that section #=
#   Rows such as PART: loops of TRACK with effects of their own, see the last lines #~
# Loops are texts: "8/2 e4 - g4:3, stick x x = words" is 8 beats long, 2 steps a beat; behind a comma another sound and its notes
#   e4 a note, one step long   e4:3 three steps long   e4+b4 together   e4:3*80 at 80 %   *80 all that follows at 80 %
#   - a rest of one step   -5 of five steps   % the same again   %6 six times more   2.5@e4 at beat 2.5
#   x a drum hit   90 a hit at 90 %   f3 a hit 7 semitones lower   m60.5 a pitch between two keys
#   | a bar line #|
#   words: a syllable for every note, hyphens inside words, ~ one more note on a syllable, _ a note without one
#   pan:.3 x   from here on with pan: 0.3; the function of a sound tells which arguments it takes #+
#   bend:2 x  from here on the pitch slides along line 2 of bends: [semitones at the start, [beat, beats it takes, semitones it goes to, shape, curve, times], ...] #^
# Sounds are functions: n, amp, len = note, level, length in beats`;

const PLAYER = String.raw`# ---- The player turns the texts into notes. Nothing to change here.
define :section do |name, beats, like: nil, **parts|
  parts = song[find_section(like)][2].merge(parts) if like
  song << [name, beats, parts]
end

define :find_section do |name|
  song.index { |other, _| other.start_with? name } or raise "No section is called #{name}"
end

# the notes of one sound in a loop -> [[beat, sound, function, notes, length, level], ...]
define :read_notes do |track, per, text|
  words = text.split - ["|"]
  sound = words.shift.to_sym if respond_to? "#{track}_#{words[0]}"
  play = [track, *sound].join("_")
  own = 1 / per if method(play).parameters[2].to_a[0] == :req   # one step, unless the sound knows its length
  step, loud, notes, len = 0.0, 100
  words.flat_map do |word|
    step += word == "-" ? 1 : -word.to_f if word[0] == "-"
    loud = word[1..-1] if word[0] == "*"
    play = [[*play][0], { **[*play][1].to_h, $1.to_sym => $2.to_f }] if word =~ /^([a-z_]{3}[a-z_0-9]*):(.+)/ #+
    next [] if word =~ /^[-*]|^[a-z_]{3}/
    at, what, steps, level = word.match(/^(?:([\d.]+)@)?(.+?)(?::([\d.]+))?(?:\*([\d.]+))?$/).captures
    if what[0] != "%"
      hit = what =~ /^[x\d.]+$/
      notes = hit ? [60] : what.split("+").map { |n| n == "_" ? nil : n[0] == "m" ? n[1..-1].to_f : note(n) }
      level = what if hit && what != "x"
      len = steps && steps.to_f
    end
    Array.new([what[/%(\d+)/, 1].to_i, 1].max) do
      beat = at ? at.to_f : step / per
      step += len || 1 unless at
      [beat, sound, play, notes, len ? len / per : own, (level || loud).to_f]
    end
  end
end

# a block of a section, such as "8 verse_a x2 +3 *80" -> [[beat, function, notes, length, level], ...]
define :read_block do |track, start, block, only|
  first, name, how = "#{block} ".split(" ", 3)
  text, words = loops[track].fetch(name.to_sym).split(" = ", 2)
  beats, per, sounds = text.match(%r{([\d.]+)/(\d+) (.*)}m).captures
  hits = sounds.split(/,\s*/).flat_map { |notes| read_notes track, per.to_f, notes }
  starts = hits.map(&:first).sort.slice_when { |a, b| b - a > 0.0007 }.map(&:first)
  mark, words = words =~ /^RAP: / ? ["RAP", $'] : ["VOX", words || ""]
  words = words.scan(/~-? *|_ *|[^\s~_-]+-? */)    # one for every start
  beats = beats.to_f
  from = how[/from ([\d.]+)/, 1].to_f
  span = (how[/for ([\d.]+)/, 1] || beats * [how[/x(\d+)/, 1].to_i, 1].max - from).to_f
  stop = (how[/hold ([\d.]+)/, 1] || how[/for ([\d.]+)/, 1] || 1e6).to_f #!
  vol, up = mix[track]
  gain = vol * (how[/\*([\d.]+)/, 1] || 100).to_f / 1e6
  ((from + span) / beats).ceil.times.flat_map do |round|
    sung = []
    out = hits.map do |t, sound, play, notes, len, level|
      word = starts.rindex { |s| s <= t }
      at = round * beats - from + starts[word]
      next if at < -0.002 || at > span - 0.002 || only && !only.include?(sound)
      hit = [start + first.to_f + at, play, notes.map { |n| n && n + up + how[/[+-][\d.]+/].to_f }, len, level * gain]
      hit << [stop - at, 0.05].max #!
      next hit unless words[word] =~ /^[^_]/
      sung << [word, hit]
      nil
    end
    sing = sung.map(&:first).uniq.sort.map { |i| words[i] }.join.strip.sub(/^(~+)-? */, '\1')
    sung = sung.map(&:last)
    out.compact + (sing =~ /[^~]/ ? [[sung.map(&:first).min, :sing, "#{mark}: #{sing}", sung]] : sung)
  end
end

define :play_hits do |hits|
  hits.sort_by(&:first).each do |at, play, notes, len, level, max|
    sleep [at - beat, 0].max
    next in_thread { puts notes; play_hits len } if play == :sing     # a line of words, and its notes in the same thread
    play, more = *play
    wants = method(play).parameters.map(&:last)
    more = { **more.to_h, max: max } if wants.include? :max #!
    notes.each_with_index do |n, i|
      values = [n, level, len, (i if wants.include? :i)].compact.first(wants.size)
      more ? send(play, *values, **more) : send(play, *values) if n
    end
  end
end

define :glide do |s, n, line, what = :note| #^
  line.drop(1).each do |at, take, to, shape = 3, curve = 0, times = 1| #^
    lasts = what == :pitch ? take * current_beat_duration : take   # for a sample Sonic Pi counts seconds here #^
    times.times do |i| #^
      time_warp(at + i * take) { control s, { what => n + [*to].ring[i], "#{what}_slide": lasts, "#{what}_slide_shape": shape, "#{what}_slide_curve": curve } } #^
    end #^
  end #^
end #^
 #^
define :start_of do |name|   # the beat at which a section starts
  song.first(find_section(name)).sum { |_, beats| beats }
end

define :play_blocks do |track, part = nil, only: nil|
  start = 0
  hits = song.flat_map do |_, beats, parts|
    start += beats
    parts.fetch([track, *part].join("_").to_sym, "").split(/,\s*/).flat_map { |block| read_block track, start - beats, block, only }
  end
  in_thread { play_hits hits }
end`;

// what Sonic Pi, Ruby and the player already call something else: no names for a track. `time` would do, but not with a sound: time_warp
const RESERVED = 'abort and assert at beat bend bends binding bools bt buffer catch choose chord class clear clone comment control cue current dec define defonce degree density dice display doubles dup end exec exit extend factor fail find_section for format freeze get gets glide halves hash in inc inspect kill knit lambda like line link live load look loop loops map method methods midi mix module next not note notes octs on open or osc p pick pitch play play_blocks play_hits print proc puts quantise raise ramp rand range rdist read_block read_notes redo require reset rest retry ring rrand rt run sample scale section select self send set shuffle sing sleep song spark spawn spread start start_of status stop stretch sync synth system tap test then throw tick time trap tuplets use vector version vt wait warn when with yield';
const title = text => `# ---- ${remark(text)}`;
/** a list in lines of about 110 letters */
function wrapped(open, items, close) {
  const lines = []; let now = open; if (!items.length) return [open.trimEnd() + close];
  for (const [i, x] of items.entries()) { if (now.length + x.length > 110) { lines.push(now.trimEnd()); now = ' '.repeat(open.length); } now += x + (i < items.length - 1 ? ', ' : close); }
  return [...lines, now];
}

/** an earlier section of which this one takes over at least half: {like: its name, rows: what is different} */
function likeness(s, sections) {
  let best = { rows: s.rows, saved: 0 };
  for (const o of sections.slice(0, sections.indexOf(s))) {
    const like = called(o, sections), same = ([k, text]) => o.rows.get(k) === text, taken = [...s.rows].filter(same), rows = new Map([...s.rows].filter(r => !same(r)));
    for (const k of o.rows.keys()) if (!s.rows.has(k)) rows.set(k, '');
    const saved = taken.join('').length;
    if (like && taken.length >= Math.max(rows.size, 1) && saved > best.saved) best = { like, rows, saved };
  }
  return best;
}

/** the whole script; `comfort` 3: bar lines in the loops, 2: without them, 1: sections written as `like` an earlier one, 0: hardly any indentation */
function script(project, comfort) {
  const lines = [], bends = { project, number(m) { const text = bendText(project, m), k = lines.indexOf(text); return (k < 0 ? lines.push(text) - 1 : k) + 1; } };
  const known = { ...project, patterns: project.patterns.map(q => ({ ...q, notes: q.notes.map(m => ({ ...m, own: m.l })) })) };   // a note that its block cuts still has to know its own length
  const song = compile(known), levels = trackLevels(project), pats = new Map(project.patterns.map(q => [q.id, q])), notes = new Map();
  for (const n of song.notes) { if (!notes.has(n.clip)) notes.set(n.clip, []); notes.get(n.clip).push(n); }
  const sections = [...project.sections].sort(byTime).map(s => ({ name: inLine(`${s.name}${s.hook && !/hook/i.test(s.name) ? ' (TIKTOK HOOK)' : ''}`), t: s.t, rows: new Map() }));
  if (!sections.length || sections[0].t > EPS) sections.unshift({ name: '', t: 0, rows: new Map() });
  const insts = new Map(song.insts.map(i => [i.key, i])), used = new Set(RESERVED.split(' ')), samples = new Set(), mix = [], sounds = [], plays = [], silent = [], stiff = []; let rough = false, named = false, cuts = false, part, row;   // the last two: examples for the guide
  for (const track of project.tracks) {
    const clips = project.clips.filter(c => notes.has(c.id) && pats.get(c.p).track === track.id); if (!levels[track.id] || !clips.length) { silent.push(remark(track.name)); continue; }
    const mixed = project.tracks.some(o => o !== track && nameOf(track.id, 12).startsWith(`${nameOf(o.id, 12)}_`));   // bass_drop could be the drop sound of a track called bass
    const name = slug(mixed ? track.id.replace(/_/g, '') : track.id, 12, used), names = new Set(), loops = new Map();
    for (const c of clips) if (!loops.has(c.p)) { const q = pats.get(c.p); loops.set(c.p, { len: q.len, title: q.name || 'Loop', name: slug(q.name || 'loop', q.notes.some(n => n.w) ? 10 : 14, names), notes: gather(track, q.notes.filter(n => n.t <= q.len - EPS)) }); }
    const own = [...loops.values()], inst = instrument(track, own, name, bends), rings = la => la.m !== 'x';
    const all = clips.flatMap(c => notes.get(c.id)).filter(n => track.voices[n.note.x || 0].layers.some(rings)), soundsOf = n => inst.play({ ...n.note, l: n.note.own }).map(h => h.s).filter(s => s.layers.some(rings));
    for (const n of all) if (n.note.l < n.note.own) for (const s of soundsOf(n)) s.cut = cuts = true;
    for (const n of clips.flatMap(c => notes.get(c.id))) if (n.layers.some((la, j) => la.dt / song.spb > (track.voices[n.note.x || 0].layers[j].dt || 0) + EPS)) for (const h of inst.play({ ...n.note, l: n.note.own })) h.s.back = true;   // at this tempo it starts later
    const sliding = own.flatMap(q => q.notes).filter(m => m.s).flatMap(m => track.voices[m.x || 0].layers); if (sliding.some(la => la.y === 'pluck')) stiff.push(remark(track.name)); rough ||= sliding.some(isSample);
    const blocks = blocksOf(clips, loops, notes, new Set(all.filter(n => soundsOf(n).some(s => s.cut)))); route(blocks, inst);
    const parts = partsOf(blocks), keys = new Set();
    for (const x of [...parts].sort((a, b) => b.blocks.length - a.blocks.length)) {   // the longest has the name of the track, the others that of a section too
      const at = x.blocks.map(b => sections.findLast(s => s.t <= b.t + EPS).name.replace(/ *\(.*\)/, '')), kinds = new Map(); for (const s of at) count(kinds, s.replace(/ *\d+$/, ''));
      const kind = nameOf(most(kinds), 12), key = slug(keys.has(kind) ? at[0] : kind, 12, keys); if (keys.size > 1) { x.key = key; part ??= { PART: `${name}_${key}`, TRACK: name }; }
    }
    for (const x of parts) for (const [s, text] of rowsOf(x.blocks, sections)) {
      s.rows.set(x.key ? `${name}_${x.key}` : name, text); const eg = !x.key && /(?:^|, )([1-9]\d*) (\w+)(?=,|$)/.exec(text); if (eg) row ??= { ROW: name, BEAT: eg[1], LOOP: eg[2] };
    }
    const ctx = { track, bar: comfort > 2 && project.bar, drums: track.kind === 'drums', flats: parseKey(project.key).flats }, texts = own.map(q => loopText(q, inst, ctx));
    named ||= inst.sounds.some(s => s.open.length); for (const s of inst.sounds) for (const la of [...s.layers, ...s.more ? s.more.hi.layers : []]) if (isSample(la)) samples.add(la.y.slice(1));
    sounds.push('', title(track.name), ...inst.sounds.flatMap(functionText), `loops[:${name}] = {`, ...indent(texts).map((t, i) => `${t}${i < texts.length - 1 ? ',' : ''}`), '}');
    mix.push(`${name}: [${percent(levels[track.id])}, ${num(track.tr || 0)}]`); plays.push(...playTrack(track, name, parts, { insts, sections, spb: song.spb, scale: project.scale }));
  }
  const end = lengthOf(project);
  const plan = sections.flatMap((s, i) => {
    const { like, rows } = comfort > 1 ? s : likeness(s, sections), note = `# bar ${barOf(s.t, project)}, ${clock(s.t, project)}`, texts = [...rows].map(([k, text]) => `${k}: "${text}"`);
    const head = `section ${quote(s.name)}, ${num((sections[i + 1]?.t ?? end) - s.t)}${like ? `, like: ${quote(like)}` : ''}`;
    return texts.length ? [`${head}, ${note}`, ...indent(texts.map((t, j) => t + (j < texts.length - 1 ? ',' : '')))] : [`${head} ${note}`];
  });
  const has = { '+': named, '!': cuts, '=': plan.some(l => l.includes(', like: "')), '~': Boolean(part), '^': lines.length > 0, '|': comfort > 2 }, given = text => text.split('\n').filter(l => has[/#([+!=~|^])$/.exec(l)?.[1]] ?? true).map(l => l.replace(/ *#[+!=~|^]$/, '')).join('\n');
  const whole = [...plays.length && project.master || []].reverse().reduce((inner, u) => wrap(fxText(u, song.spb), inner), [...plays, 'song.each do |name, beats|', '  puts "SECTION: #{name}" if name != ""', '  sleep beats', 'end']);
  const effects = whole.join().split('with_fx').length - 1;   // Sonic Pi takes about 0.05 s for each before it goes on; what is not ready when it is due comes late
  const text = [
    ...Object.entries({ Title: project.title, Week: project.week, Genre: project.genre, BPM: num(project.bpm), Key: project.key, Meter: /bar\s*=/.test(project.meter) ? project.meter : `${project.meter} (bar = ${num(project.bar)} beats)` }).map(([k, v]) => `# ${k}: ${remark(v)}`),
    '#', '# Made with the 52songs studio: the song as it was in the page, edits included.', '# In the Sonic Pi app play it with  run_file "/full/path/to/song.rb"',
    ...stiff.length ? [`# Plucked strings cannot slide in Sonic Pi; their notes are straight here: ${stiff.join(', ')}`] : [], ...rough ? ['# Samples that slide go through the pitch shifter of Sonic Pi: a little rougher than in the page'] : [],
    ...project.times?.length || project.clips.some(c => c.e) ? ['# Without the time effects of the page (stutters, tape stops, gates ...): Sonic Pi has nothing that plays them. They are in the MP3 file'] : [],
    ...silent.length ? [`# Left out, because they were silent in the page: ${silent.join(', ')}`] : [],
    '#', given(HOW_TO).replace(/PART|TRACK|ROW|BEAT|LOOP/g, w => ({ ROW: 'bass', BEAT: 8, LOOP: 'verse_a', ...part, ...row })[w]), '', `use_bpm ${num(project.bpm)}`, `use_random_seed ${parseInt(project.week, 10) || 1}`, 'use_debug false',
    `use_sched_ahead_time ${Math.ceil(0.5 + effects / 15)}   # seconds from Run to the first sound: time to set up ${effects} effects`,
    ...samples.size ? [`%i[${[...samples].join(' ')}].each { |name| load_sample name }`] : [],
    '', '# Level in % and semitones of every track', ...wrapped('mix = { ', mix, ' }'), 'loops = {}', 'song = []', ...lines.length ? [`bends = [${['nil', ...lines].join(',\n  ')}]`] : [], ...sounds, '', given(PLAYER), '',
    title('The song: length of every section in beats, and what its tracks play'), ...plan, '', title('The tracks start, inside their effects'), ...whole, '',
  ].join('\n');
  return comfort ? text : text.replace(/^ +/gm, s => s.slice(s.length / 2)).replace(/^# [a-z].*\n(?=define)|  +#(?! bar).*$/gm, '').replace(/^ \w+: "[^=\n]*/gm, l => l.replace(/, /g, ','));
}

/** The script of a project as text. Muted blocks and tracks are left out, and all others while a track is on solo. */
export function sonicPi(whole) {
  const loose = stopOf(whole).loose && stopOf(whole).name; whole = sided(without(whole));
  const project = notesOnly(whole), more = [...project === whole ? [] : ['# The recordings of this version are not in this script: they are files of their own.'], ...loose ? [`# Every note stands exactly on the line here. The feel of the band (${loose}) is in the page, its sound files and its MIDI file.`] : [], ...mixerOnly(project).map(s => `# Only in the studio and in its sound files, not in this script: ${remark(s)}`)];
  const text = songOf(project); return more.length ? `${text.trimEnd()}\n\n${more.join('\n')}\n` : text;
}
function songOf(project) {
  project = plain(project);   // the studio's own synths are not in Sonic Pi
  const full = script(project, 3), fits = text => new TextEncoder().encode(text).length <= LIMIT;
  if (fits(full)) return full; for (const comfort of [2, 1, 0]) { const text = script(project, comfort); if (fits(text)) return text; }
  return full;   // too long in any case: then at least easy to read
}
