// What Claude can do with slides: the operation "slide" (ops.js).
import * as B from '../bend.js';
import { register } from '../ops.js';
import { glides } from '../compile.js';

const NEAR = 0.03, KINDS = ['next', 'join', 'scoop', 'fall', 'bend', 'vibrato', 'straight'];
register('slide', (p, o, { say, number, places, tracksNamed, where, bars, revise, rowNamed, n }) => {
  const [t] = tracksNamed(p, o.track ?? o.tracks, true), kind = String(o.kind ?? 'next').toLowerCase(), spans = places(p, bars(o) ?? say('Which bars? Give "bars"')), u = p.bar / Math.round(/^\s*(6|9|12)\/8/.test(p.meter) ? p.bar * 3 : p.bar); if (!KINDS.includes(kind)) say(`"kind" is one of ${KINDS.join(', ')}`);
  if (!t.voices.some(v => v.layers.some(la => glides(p, la)))) say(`${t.name} cannot slide: its sound keeps the pitch it starts with. Give the notes to another instrument`);
  const row = o.row !== undefined && t.kind === 'drums' ? rowNamed(t, String(o.row)) : undefined; if (row < 0) say(`${t.name} has no "${o.row}". It has ${t.rows.join(', ')}`); if (t.kind === 'drums' && /next|join/.test(kind)) say('Hits have no pitch of their own to slide to: use scoop, fall, bend or vibrato');
  const has = k => o[k] !== undefined && o[k] !== null, by = has('by') ? number(o, 'by', -48, 48, 'a number of semitones') : { scoop: -2, fall: -7, bend: 2, vibrato: 0.4 }[kind], take = has('take') ? number(o, 'take', 0.02, 64, 'a number of counts') * u : undefined, rate = has('rate') ? number(o, 'rate', 0.5, 14, 'how often a second') : 5.5; if (kind === 'vibrato' && !(by > 0 && by <= 12)) say('"by" has to be above 0, up to 12 semitones, for vibrato');
  const all = []; revise(p, t.id, spans, h => { if (row === undefined || h.row === row) all.push(h); }); const key = h => `${h.c.id} ${h.k} ${h.m.i}`, make = new Map(); if (!all.length) say(`${t.name} does not play in ${where(p, spans)}`);
  const after = h => { const later = all.filter(k => k.t > h.t + NEAR), at = later[0]?.t; return later.filter(k => k.t < at + NEAR).sort((a, b) => Math.abs(a.n - h.n) - Math.abs(b.n - h.n))[0]; };
  if (kind === 'join') {
    const gap = (a, b) => b.t - a.t - a.m.l; let run = []; const close = () => { if (run.length > 1) { const [a] = run, len = Math.max(...run.map(h => h.t + h.m.l)) - a.t, pts = [[0, 0]]; run.slice(1).forEach((h, k) => { const at = h.t - a.t, w = Math.min(take ?? 0.25, (h.t - run[k].t) * 0.75); pts.push([at - w, run[k].n - a.n], [at, h.n - a.n]); }); make.set(key(a), { l: len, s: B.tidy({ p: pts }, len) ?? null }); for (const h of run.slice(1)) make.set(key(h), null); } run = []; };
    for (const h of all) { const last = run.at(-1); if (last && h.t < last.t + NEAR) say(`${t.name} plays chords there: only single notes can become one`); if (last && (gap(last, h) > 0.26 || h.c !== last.c || h.k !== last.k)) close(); run.push(h); } close(); if (!make.size) say('No notes there follow each other closely enough to become one');
  } else for (const h of all) {
    const l = h.m.l, s = h.m.s, m = kind === 'next' && after(h); if (kind === 'next' && (!m || Math.abs(m.n - h.n) < 0.01)) continue;
    const made = kind === 'next' ? B.SHAPES.end(s, l, { by: m.n - h.n, take }) : kind === 'scoop' ? B.SHAPES.start(s, l, { by, take }) : kind === 'fall' ? B.SHAPES.end(s, l, { by, take: take ?? Math.min(0.5, l / 2), curve: 2 }) : kind === 'bend' ? B.SHAPES.peak({ v: s?.v }, l, { by, take: Math.min(take ?? l * 0.6, l) }) : kind === 'vibrato' ? B.SHAPES.shake(s, l, { by, rate, ...(take === undefined ? {} : { take }) }) : null;
    if (made || s) make.set(key(h), { s: (made && B.tidy(made, l)) ?? null });
  }
  if (!make.size) say(kind === 'straight' ? 'These notes are straight already' : 'No note there is followed by one of another pitch'); const [q] = revise(p, t.id, spans, h => make.get(key(h))), k = [...make.values()].filter(Boolean).length, one = t.kind === 'drums' ? 'hit' : 'note';
  return { p: q, text: `${t.name}, ${where(p, spans)}: ${kind === 'next' ? `${n(k, one)} slide into the next one` : kind === 'join' ? `${make.size} notes became ${n(k, 'gliding note')}` : kind === 'straight' ? `${n(k, one)} straight again` : `${kind === 'bend' ? 'bend and back' : kind} on ${n(k, one)}`}`, spans };
}, 'slide {track, bars, kind: next (into the next note) | join (notes that follow each other become one gliding note, as an 808 glides) | scoop | fall | bend | vibrato | straight, by?: semitones, take?: counts the slide lasts (vibrato: counts until it begins), rate?: vibrato per second, row?: for drums}: pitch slides within notes. For an exact line write the note with it: "35: 1 E2 2 [E2@0 E2@1.5 G2@2]", pitch@counts after its start.');
