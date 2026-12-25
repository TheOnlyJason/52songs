import { index } from '../model.js';
import { makerOf } from '../maker.js';
import { barList, sounding } from '../score.js';
import { put } from '../ops.js';

const TUNE = /\b(?:melod\w*|tunes?|notes?|hum(?:s|med|ming)?|riff|motif|sing(?:s|ing)? (?:higher|lower)|(?:higher|lower)(?: up| down)?\b(?=.*\b(?:voice|vocals?|sing\w*|lead)\b)|(?:voice|vocals?|sing\w*|lead)\b.*\b(?:higher|lower|other notes)|octave|out of tune|sour|off key|wrong note|sounds? (?:off|wrong)|rewrite|hook line)\b/i;
const KEEP = /\b(?:keep|leave|not|dont|don't|without (?:touching|changing)|same|my old|back)\b[^.,;]{0,24}\b(?:melod\w*|tunes?|notes|hum\w*)\b/i;
const WORDS = /\b(?:words?|lyrics?|lines?|text|syllabl\w*|rhym\w*|story|sings? about|says?|verse about|write)\b/i;

/** what the sentence gives leave to change. selected: the instruments whose notes or blocks are selected; then "this" is exactly that */
export function leave(words, selected = []) {
  const s = String(words).replace(/[’]/g, "'"); return { tune: TUNE.test(s) && !KEEP.test(s), words: WORDS.test(s), selected: new Set(/\b(?:this|these|here|it|selected)\b/i.test(s) ? selected : []) };
}
const barsOf = (p, id, bar) => sounding(p, id, (bar - 1) * p.bar, bar * p.bar), notesOf = l => l.map(h => `${h.t.toFixed(2)} ${Math.round(h.n)} ${h.m.l.toFixed(2)}`).join(), wordsIn = l => l.map(h => h.m.w || '').filter(Boolean).join(' ');

/** the bars in which an instrument plays a tune that the person hummed, played, sang or wrote */
export function ownBars(p, t) {
  if (t.kind !== 'notes') return new Set(); const x = index(p), out = new Set(); for (const c of x.lanes.get(t.id) || []) { const q = x.pats.get(c.p); if (c.mute || makerOf(q)?.who !== 'me') continue; for (let b = Math.floor(c.t / p.bar + 1e-4); b * p.bar < c.t + c.len - 1e-4; b++) out.add(b + 1); } return out;
}
const same = (a, b) => a.bar === b.bar && a.length === b.length && a.sections.length === b.sections.length && a.sections.every((s, i) => s.t === b.sections[i].t && s.len === b.sections[i].len);

/**
 * `after` with every tune and every sung word put back that was touched without leave: {project, said: ['Melody, bars 46-49: ...']}.
 * A song that was transposed as a whole or whose bars have moved keeps them by itself, so nothing is laid back there.
 */
const FLOOR = new Set(['bass', 'chords', 'pad', 'keys']);
/** the tune went up or down as it is, and everybody under it by the same: that is another key, not another tune */
function moved(before, after, id, bar) {
  const by = t => { const a = barsOf(before, t, bar), b = barsOf(after, t, bar); if (!a.length || a.length !== b.length || a.some((h, i) => Math.abs(h.t - b[i].t) > 0.01)) return null; const l = new Set(a.map((h, i) => Math.round(b[i].n - h.n))); return l.size === 1 ? [...l][0] : null; }, own = by(id);
  return Boolean(own) && before.tracks.filter(t => t.id !== id && FLOOR.has(t.role) && t.kind === 'notes' && barsOf(before, t.id, bar).length).every(t => by(t.id) === own);
}
export function guarded(before, after, may) {
  if (before === after || !same(before, after) || before.key !== after.key) return { project: after, said: [] }; let q = after; const said = [], now = index(after);
  for (const t of before.tracks) {
    const u = now.tracks.get(t.id); if (t.kind !== 'notes' || !u || may.selected.has(t.id)) continue; const own = may.tune ? new Set() : ownBars(before, t), tune = [], words = [], back = new Map();
    for (let b = 1; b <= Math.round(before.length / before.bar); b++) {
      const was = barsOf(before, t.id, b), is = barsOf(after, t.id, b), lost = own.has(b) && was.length && notesOf(was) !== notesOf(is) && !moved(before, after, t.id, b), other = !may.words && !may.tune && wordsIn(was) && wordsIn(was) !== wordsIn(is); if ((!lost && !other) || !is.length) continue;   // silent for a while is a matter of the arrangement, and the card says it
      if (lost) tune.push(b); else words.push(b); const sung = may.words && is.length === was.length && is.some(h => h.m.w) ? is : was; back.set(b, was.map((h, i) => ({ t: h.t, n: h.n, l: h.m.l, v: h.m.v, w: sung[i].m.w, s: h.m.s })));
    }
    if (!back.size) continue; const [r] = put(q, t.id, back); q = r; if (tune.length) said.push({ track: t.name, bars: barList(tune), what: 'tune' }); if (words.length) said.push({ track: t.name, bars: barList(words), what: 'words' });
  }
  return { project: q, said };
}
