import { addClip, addPattern, index, prepare, setNotes } from '../model.js';
import { build as styled, styleOf } from '../rack/styles.js';
import { plan } from '../arrange/forms.js';
import { build } from '../arrange/build.js';
import { homeAt } from '../arrange/home.js';
import { homeward, melodyFor, rested } from './tunes.js';
import { chordsFor } from '../ghost/compose.js';
import { weight } from './fit.js';
import { linesOf, sounding } from '../score.js';
import { parseKey } from '../theory.js';
import { spoken } from './sound.js';

const R = x => Math.round(x * 1e4) / 1e4, mod = n => ((n % 12) + 12) % 12, plain = s => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const OWN = 'My words, ';
export const KINDS = { verse: 'Verse', pre: 'Pre-Chorus', hook: 'Chorus', bridge: 'Bridge', other: 'Part' };
const HEADS = [['pre', /^pre ?(?:chorus|hook)$|^pre$|^build$/], ['hook', /^(?:chorus|hook|refrain|drop)$/], ['verse', /^(?:verse|vers|strophe|part|rap)$/], ['bridge', /^(?:bridge|middle ?(?:8|eight)|c part)$/], ['other', /^(?:intro|outro|ending|end|tag|coda|interlude|break)$/]];
const NTH = 'one|two|three|four|five|six|i{1,3}|iv|vi?', FIRST = '\\d(?:st|nd|rd|th)|first|second|third|last|final';
function headOf(row) {
  const marked = /^\s*[[(#*]/.test(row) || /:\s*$/.test(row), own = plain(marked ? row.replace(/:.*/, '') : row), bare = own.replace(/\s*\(?(?:x ?\d+|\d+ ?x|\d+ times|twice)\)?$/, '').replace(new RegExp(`\\s*(?:\\d+|(?<=\\s)(?:${NTH}))$`), '').replace(new RegExp(`^(?:${FIRST}) `), ''), m = HEADS.find(([, re]) => re.test(bare)); if (m) return { kind: m[0], name: m[0] === 'other' ? bare[0].toUpperCase() + bare.slice(1) : '' }; return marked && /^\s*[[(].*[\])]\s*$/.test(row) && aside(row) ? { skip: true } : null;
}
const CHORD = /^(?:[A-G][#b♯♭]?(?:maj|min|dim|aug|sus|add|m|M|°|\+)?\d*(?:(?:sus|add|maj|b|#)\d+)*(?:\/[A-G][#b♯♭]?)?|[|/%–-]+|n\.?c\.?|x\d+)$/i;
const STRONG = /\b(?:solo|instrumental|spoken|whisper(?:ed|s)|repeat(?:ed|s)?|riff|x ?\d+|\d+ ?x|\d+ times|a ?cappella|ad ?libs?)\b/, WEAK = /^(?:music|break|softly|quietly|slowly|loudly|shouted|twice|guitars?|piano|drums?|bass|strings|beat|pause|fades?|out|in|harmon(?:y|ies)|backing|vocals?|voices?|male|female|both|all|only|with|and|no|the|chorus|verse|bridge|hook)$/;
/** "(hold me)" is the second voice, "(guitar solo)" and everything in square brackets a note to oneself */
const aside = row => /^\s*\[.*\]\s*$/.test(row) || STRONG.test(plain(row)) || plain(row).split(' ').every(w => WEAK.test(w));
/** chords that stand above a line: nobody sings those */
const chordsOnly = row => { const l = row.split(/\s+/); return l.every(w => CHORD.test(w)) && l.some(w => /^[A-G]/.test(w)) && !/^A$/.test(row); };
/**
 * A text as somebody has it in a notebook: [{kind, name, lines}]. Blank lines and headings divide it; without headings the part whose lines come again is the chorus, else the second one is.
 * A heading with nothing below it, or a chorus written once between verses, is sung again
 */
export function read(text) {
  const parts = [], skipped = []; let now = null, title = ''; const rows = String(text).split(/\r\n|[\n\r\v\f\u2028\u2029]/); rows.forEach((raw, i) => {
    const row = raw.trim().replace(/^(?:[-*•]|\d{1,2}[.)])\s+/, ''); if (!row) { now = null; return; } const head = headOf(row); if (head?.skip) { skipped.push(row); return; } if (head) { parts.push(now = { ...head, lines: [], said: true }); return; } if (!/[\p{L}\p{N}]/u.test(row) || chordsOnly(row)) return;
    if (!now && parts.length && !parts.at(-1).lines.length) now = parts.at(-1); if (!now) { if (!i && rows.length > 2 && !rows[1].trim() && plain(row).split(' ').length < 7) { title = row.replace(/[.,;:]+$/, ''); return; } parts.push(now = { kind: '', name: '', lines: [] }); } now.lines.push(/^\(.*\)$/.test(row) ? row.slice(1, -1).trim() : row);
  });
  for (const p of parts) if (p.said && !p.lines.length) p.lines = [...(parts.find(o => o.kind === p.kind && o.lines.length)?.lines || [])]; const l = parts.filter(p => p.lines.length), sung = p => p.lines.map(plain).join('/'), open = l.filter(p => !p.kind);
  if (open.length && !l.some(p => p.kind === 'hook')) {
    const again = open.find(p => open.some(o => o !== p && sung(o) === sung(p))), inside = p => new Set(p.lines.map(plain)).size < p.lines.length, hook = again || (open.length > 1 && (open.find((p, i) => i && inside(p)) || open.find(inside) || open[1])); if (hook) for (const p of open) if (sung(p) === sung(hook)) p.kind = 'hook';
  }
  const rest = l.filter(p => !p.kind), last = rest.length > 2 && l.at(-1) !== rest.at(-1) ? rest.at(-1) : null; for (const p of rest) p.kind = p === last ? 'bridge' : 'verse'; return { title, skipped, parts: named(l.map(({ kind, name, lines }) => ({ kind, name: name || '', lines }))) };
}
export function named(parts) { const many = k => parts.filter(p => p.kind === k).length, n = {}; return parts.map(p => { n[p.kind] = (n[p.kind] || 0) + 1; return { ...p, name: p.kind === 'other' && p.name ? p.name : `${KINDS[p.kind]}${many(p.kind) > 1 ? ` ${n[p.kind]}` : ''}` }; }); }
/** a chorus that was written down once comes after every verse */
export function order(parts) { const hooks = parts.filter(p => p.kind === 'hook'), verses = parts.filter(p => p.kind === 'verse'); if (hooks.length !== 1 || verses.length < 2) return named(parts); const h = parts.indexOf(hooks[0]), out = []; parts.forEach((p, i) => { out.push(p); if (i > h && (p.kind === 'verse' || p.kind === 'bridge') && !(parts[i + 1]?.kind === 'pre')) out.push({ ...hooks[0] }); else if (i > h && p.kind === 'pre') out.push({ ...hooks[0] }); }); return named(out); }

const RANGE = { verse: [57, 72, 64], other: [57, 72, 65], pre: [60, 74, 66], bridge: [60, 76, 68], hook: [62, 76, 69] }, WAY = { verse: 0, other: 0, pre: 2, bridge: 1, hook: 2 };   // A3 to E5; the title may reach G5
/** enough to sing the longest line without haste, and to breathe */
export function room(p, lines) { const spb = 60 / p.bpm, most = Math.max(...lines.map(l => spoken(l).length)), need = most * 0.27 + 1.05; let bars = p.bar * spb >= 4.6 ? 0.5 : 1; while (bars * p.bar * spb < need) bars *= 2; return bars; }
/** one try at a tune for the lines of a part, a note for each syllable: the second pair of lines is sung like the first, a line that begins with the same words begins with the same figure, questions stay open and answers come home, and the title has the one highest note */
function attempt(q, id, part, S, seed, up = 0, roof = 79) {
  const [lo, hi, middle] = RANGE[part.kind], mid = middle + up + [0, 2, -2, 1][(seed >> 1) % 4], leap = [1.5, 2.6, 3.6][Math.floor(seed / 3) % 3], spb = 60 / q.bpm, size = room(q, part.lines) * q.bar, len = R(size - Math.max(0.45 / spb, 0.4)), out = [], made = [], own = part.lines.map(plain), title = part.kind !== 'hook' ? -1 : Math.max(own.findIndex((l, i) => own.indexOf(l) !== i), 0), first = l => l.split(' ')[0]; let prev = null, groove = null;
  part.lines.forEach((text, k) => {
    const syl = spoken(text).filter(s => s.w !== '~'); if (!syl.length) return; const same = made.find(m => m?.text === own[k]), pair = k % 4 === 2 ? made[k - 2] : k % 4 === 3 ? null : k >= 4 ? made[k - 4] : null, begins = made.findLast(m => m && first(m.text) === first(own[k])), twin = same || pair || begins, near = twin && k !== title ? twin.notes : null, from = S.t + k * size, end = k === part.lines.length - 1 || k % 2 === 1;
    const l = melodyFor(q, syl, { from, len, lo, hi: k === title ? Math.min(hi + 3, roof) : hi - (title >= 0 ? 1 : 0), mid: mid + (part.kind === 'verse' && k >= part.lines.length / 2 ? 1 : 0), prev, home: id, like: near, groove: made[0] && groove, peak: k === title ? 6 : 2.5, sung: true, close: end, leap }, WAY[part.kind] + (k % 2 && !near ? 1 : 0) + seed % 3, seed * 13 + k * 7); prev = l.at(-1).n; made[k] = { text: own[k], syl, notes: l.map((m, j) => ({ ...m, at: m.t - from, heavy: syl[j].heavy })) }; groove ||= made[k].notes.filter(m => m.heavy === 2).map(m => m.at);
    l.forEach((m, j) => out.push({ t: R(m.t - S.t), l: m.l, n: m.n, v: 1, w: `${syl[j].w}${syl[j].join ? '-' : ''}`, ...(j ? {} : { br: k === title ? 2 : 1 }) }));
  }); return { notes: out, lines: made.filter(Boolean), title: made[title] };
}
/** what a singing teacher would mark in a tune: weak syllables that are held, high or on the beat, leaps that nobody has to make, a high point that is not the only one or not on a strong word, lines that all end alike */
export function marks(p, lines, hook = false, title = null) {
  const spb = 60 / p.bpm, scale = parseKey(p.key).pcs, all = lines.flatMap(l => l.notes), top = Math.max(...all.map(m => m.n)), ends = lines.map(l => l.notes.at(-1).n); let bad = Math.max(top - Math.min(...all.map(m => m.n)) - 14, 0) * 1.5 + (hook ? (all.filter(m => m.n === top).length - 1) * 1.5 : 0) + (lines.length > 2 && new Set(ends).size === 1 ? 3 : 0) + all.filter(m => !scale.has(mod(m.n)) && m.l * spb > 0.4).length * 2 + (mod(ends.at(-1)) === parseKey(p.key).tonic ? 0 : 0.8);
  const strong = l => l.notes.filter((_, j) => l.syl[j].heavy === 2).slice(0, 3).map(m => m.n);
  lines.forEach((l, k) => {   // a line that stays on one note is no tune, and one that comes back is known by its first strong words
    const by = new Map(); for (const m of l.notes) by.set(m.n, (by.get(m.n) || 0) + m.l); const long = l.notes.reduce((a, m) => a + m.l, 0); if (l.notes.length > 4) bad += Math.max(Math.max(...by.values()) / long - 0.4, 0) * 9;
    if (k % 4 === 2) { const a = strong(lines[k - 2]); strong(l).forEach((n, j) => { if (a[j] !== undefined && (j < 2 || lines[k - 2] !== title)) bad += Math.min(Math.max(Math.abs(n - a[j]) - 1, 0), 3) * 0.5; }); }
  }); bad += Math.max(top - 76, 0) * 0.8; if (hook && lines.length > 3 && Math.max(...lines.slice(2).flatMap(l => l.notes.map(m => m.n))) < top - 3) bad += 2;   // a chorus that has said all in its first line sags
  if (title) { const m = title.notes[title.syl.findLastIndex(s => s.heavy === 2)]; if (m) bad += (m.n < top ? 5 : 0) + (scale.has(mod(m.n)) ? 0 : 4); const into = title.notes[title.notes.indexOf(m) - 1]; if (m && into && m.n - into.n === 6) bad += 3;
    // the same words are the same tune, as far as they go: that is what stays in the ear
    const said = title.syl.map(s => plain(s.w)); for (const l of lines) if (l !== title) { let same = 0; while (same < Math.min(l.syl.length, said.length) && plain(l.syl[same].w) === said[same]) same++; if (same > 2) for (let j = 0; j < same - 1; j++) bad += Math.min(Math.max(Math.abs(l.notes[j].n - title.notes[j].n) - (j > 1 ? 1 : 0), 0), 4) * 0.5; }
    const third = lines.length > 3 && lines[2], goal = third && third.notes[third.syl.findLastIndex(s => s.heavy === 2)]; if (goal && third !== title && goal.n < third.notes.reduce((a, x) => a + x.n, 0) / third.notes.length) bad += 2.5;   // the third line builds up to the last one
  }
  for (const { syl, notes } of lines) {
    const high = Math.max(...notes.map(m => m.n)), key = syl.findLastIndex(s => s.heavy === 2), last = notes[key]; if (new Set(notes.map(m => m.n)).size < 4 && notes.length > 5) bad += 2; if (!notes.some((m, j) => m.n === high && syl[j].heavy === 2)) bad += 2; if (last) bad += (last.l * spb < 0.55 ? 1.2 : 0) + (weight(p, last.t) < 0.5 ? 1 : 0); let leaps = 0;
    notes.forEach((m, j) => {
      const a = notes[j - 1], z = notes[j + 1], w = weight(p, m.t), d = a ? m.n - a.n : 0, weak = syl[j].heavy === 0, inside = a && syl[j - 1].join; if (weak && m.l * spb > (j < notes.length - 1 ? 0.7 : 0.9)) bad += 1.5; if (weak && w >= 0.8) bad += 2; if (syl[j].heavy === 2) bad += w <= 0.1 ? 1.5 : w < 0.5 ? 0.6 : 0; if (weak && [j - 1, j + 1].some(k => syl[k]?.heavy === 2 && m.l > notes[k].l + 0.05)) bad += 1.4;
      if (inside && weak && syl[j - 1].heavy === 2) bad += (d > 0 ? 1 : 0) + (m.l > a.l + 0.05 ? 1 : 0); if (inside && Math.abs(d) > 4) bad += 1.5; if (Math.abs(d) > 4) { leaps++; bad += (weak ? 1.5 : 0.3) + (Math.abs(d) > 7 ? 2 : Math.abs(d) === 6 ? 1.5 : 0) + (z && Math.sign(z.n - m.n) === Math.sign(d) ? 0.8 : 0) + (z && Math.abs(z.n - m.n) > 4 ? 1 : 0); }
      if (j > 2 && [1, 2, 3].every(k => notes[j - k].n === m.n)) bad += 1; if (j > 2 && notes[j - 2].n === m.n && notes[j - 1].n === notes[j - 3].n && m.n !== notes[j - 1].n) bad += 1.5; if (j > 3 && new Set(notes.slice(j - 4, j + 1).map(x => x.n)).size < 3) bad += 0.6;
    }); bad += Math.max(leaps - 1, 0) * 0.8;
  } return bad;
}
/** beats in which the tune rubs against somebody in the band: a semitone, or a semitone short of an octave below */
function rubs(q, id, notes, S) { let sum = 0; for (const t of q.tracks) if (t.kind === 'notes' && t.id !== id && !t.mute && t.role !== 'fx') for (const h of sounding(q, t.id, S.t, S.t + S.len)) for (const m of notes) { const a = Math.max(h.t - S.t, m.t), z = Math.min(h.t - S.t + h.m.l, m.t + m.l), d = m.n - h.n; if (z - a > 0.2 && (Math.abs(d) === 1 || d === 13 || d === -11)) sum += z - a; } return sum; }
const apart = (a, b) => a.filter((m, j) => !b[j] || Math.abs(m.t - b[j].t) > 0.02 || m.n !== b[j].n).length / a.length;
/** of three dozen tries the one with the fewest marks. nth: every search ends at the same best tune, so another tune is the next best that a listener would tell from those before it */
function tuneOf(q, id, part, S, seed, nth = 0, roof = 79) {
  if (!nth) { let best = null; for (let k = 0; k < 36; k++) { const a = attempt(q, id, part, S, seed + k, 0, roof), own = marks(q, a.lines, part.kind === 'hook', a.title); if (best && own >= best.bad) continue; const bad = own + rubs(q, id, a.notes, S) * 3; if (!best || bad < best.bad) best = { ...a, bad }; } return best.notes; }
  const all = Array.from({ length: 48 }, (_, k) => { const a = attempt(q, id, part, S, seed + k, k < 24 ? 0 : k % 2 ? 4 : -3, roof); return { notes: a.notes, bad: marks(q, a.lines, part.kind === 'hook', a.title) + rubs(q, id, a.notes, S) * 3 }; }).sort((a, b) => a.bad - b.bad), had = [tuneOf(q, id, part, S, seed, 0, roof)];
  const far = a => Math.min(...had.map(b => apart(a.notes, b))); while (had.length <= nth) had.push((all.find(a => far(a) >= 0.4) || all.reduce((a, b) => far(b) > far(a) ? b : a)).notes); return had[nth];
}

const barsOf = (p, part) => Math.max(Math.ceil(part.lines.length * room(p, part.lines) / 4 - 1e-6) * 4, 4), edge = p => p.bar * 60 / p.bpm > 3.2 ? 2 : 4;
/** in seconds, without building the song */
export function lasts(parts, style) { const p = styled({ style, title: 'x', week: 'x', ...(styleOf(style).bpm ? { bpm: styleOf(style).bpm } : {}) }); return parts.length ? (parts.reduce((n, x) => n + barsOf(p, x), 0) + 2 * edge(p)) * p.bar * 60 / p.bpm : 0; }
const TONICS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'], higher = (key, d) => d ? key.replace(/^\S+/, TONICS[mod(parseKey(key).tonic + d)]) : key;
/** parts: as `order` gives them */
export function songFrom(parts, { style = 'pop', title = 'My song', week, seed = 1, nth = 0, own = null } = {}) {
  const look = styleOf(style), base = prepare(styled({ style, title, week, ...(own ? { own } : {}), ...(look.bpm ? { bpm: look.bpm } : {}) })), form = { id: 'pop', parts: [{ kind: 'intro', name: 'Intro', secs: 7, opt: 0 }, ...parts.map(p => ({ kind: p.kind === 'other' ? 'verse' : p.kind, name: p.name, secs: 20, opt: 0 })), { kind: 'outro', name: 'Outro', secs: 7, opt: 0 }] }, P = plan(base, { form, seconds: Math.max(parts.length * 20 + 14, 30), event: null });
  const names = form.parts.map(p => p.name), sections = names.map(name => P.sections.find(s => s.name === name)).filter(Boolean), lead = base.tracks.find(t => t.role === 'lead') || base.tracks.find(t => t.role === 'vocal'), aside = new Set(base.tracks.filter(t => /^(?:backing|counter)$/.test(t.role)).map(t => t.id)); sections.forEach(s => { const part = parts.find(p => p.name === s.name); s.bars = part ? barsOf(base, part) : edge(base); s.play = s.play.filter(id => id !== lead.id && !aside.has(id)); });
  // the plan may close with a "Last line" that nobody has written words for: how the song comes home stands there
  const final = sections.findLast(s => s.kind === 'hook'), coda = P.sections.findLast(s => s.kind === 'hook' && s.ending); if (final && !final.ending && coda) final.ending = coda.ending;
  let q = build(base, { ...P, sections }); if (final) q = homeAt(q, q.sections.find(s => s.name === final.name), final.lift || 0); if (!index(q).tracks.has(lead.id)) q = { ...q, tracks: [...q.tracks, lead] }; const loops = new Map(), keyOf = (part, k) => part.kind === 'hook' ? part.lines.map(plain).join('/') : `${k}`, liftOf = part => sections.find(s => s.name === part.name).lift || 0; parts.forEach((part, k) => {
    // the band plays the last chorus of some styles higher: the tune goes along, and may still reach no higher than G5 there
    const S = q.sections.find(s => s.name === part.name), key = keyOf(part, k), lift = liftOf(part); let { id, at } = loops.get(key) || {}; if (!id) { const most = Math.max(...parts.filter((o, i) => keyOf(o, i) === key).map(liftOf)), notes = tuneOf({ ...q, key: higher(q.key, lift) }, lead.id, part, S, seed * 31 + k * 101, nth, 79 - Math.max(most - lift, 0)); [q, id] = addPattern(q, lead.id, R(S.len), `${OWN}${part.name}`); q = setNotes(q, id, notes.map((m, i) => ({ ...m, i }))); at = lift; loops.set(key, { id, at }); } [q] = addClip(q, id, S.t, lift - at ? { tr: lift - at } : {});
  }); return prepare(cameHome(q, lead.id, parts, sections));
}
/** The band brings the last chorus home where the ones before stay open. Its tune was written for the first one, so its last line gets an ending of its own there */
function cameHome(q, id, parts, sections) {
  const k = parts.findLastIndex(p => p.kind === 'hook'); if (k < 0) return q; const part = parts[k], S = q.sections.find(s => s.name === part.name), lift = sections.find(s => s.name === part.name).lift || 0, p = { ...q, key: higher(q.key, lift) }, { tonic } = parseKey(p.key), end = S.t + S.len, last = chordsFor(q, end - q.bar, end)(q.bar - 0.1); if (last?.root !== tonic) return q;
  const clip = index(q).lanes.get(id).find(c => Math.abs(c.t - S.t) < 1e-3), tr = clip.tr || 0, { notes } = index(q).pats.get(clip.p), from = notes.findLastIndex(m => m.br), line = notes.slice(from), syl = spoken(part.lines.findLast(l => spoken(l).length)).filter(s => s.w !== '~'); const alone = index(q).uses.get(clip.p).length < 2; if (syl.length !== line.length) return q;
  const sung = line.map(m => ({ ...m, t: m.t + S.t, n: m.n + tr })), hi = Math.max(...notes.map(m => m.n)) + tr, now = rested(p, mod(sung.at(-1).n) === tonic ? sung : homeward(p, sung, syl, { prev: from ? notes[from - 1].n + tr : null, home: id, lo: RANGE.hook[0], hi }), hi), all = [...notes.slice(0, from), ...line.map((m, j) => ({ ...m, n: now[j].n - tr }))].map((m, i) => ({ ...m, i })); if (alone) return setNotes(q, clip.p, all);
  // a loop of its own in any case: "Other tunes" finds the loops of another try by their names
  const [w, own] = addPattern(q, id, R(S.len), `${OWN}${part.name}`); return setNotes({ ...w, clips: w.clips.map(c => c.id === clip.id ? { ...c, p: own } : c) }, own, all);
}
/** The words may have been changed since, and the band as well: both stay. make: songFrom for these parts */
export function retuned(p, parts, make) {
  const all = linesOf(p), now = parts.map(part => { const s = p.sections.find(x => x.name === part.name), l = s ? all.filter(x => x.text && (x.from + x.to) / 2 >= s.t && (x.from + x.to) / 2 < s.t + s.len).map(x => x.text) : []; return l.length ? { ...part, lines: l } : part; }), other = new Map(make(now).patterns.map(q => [q.name, q])); return { ...p, patterns: p.patterns.map(q => { const o = q.name?.startsWith(OWN) && other.get(q.name); return o && o.len === q.len ? { ...q, notes: o.notes } : q; }) };
}
