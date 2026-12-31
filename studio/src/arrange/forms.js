import { countIn } from './runup.js';
import { closes } from './closes.js';
import { seams } from './seams.js';
import { shapeIn, unlike } from './shape.js';
import { index } from '../model.js';
import { kindOf } from '../brain/facts.js';
import { best, mod, read } from './cast.js';
import { isOwn } from './build.js';
import { mannered } from './band.js';
import { breathe, chosen, happen, hookKind, opensItself, says, seedOf } from './events.js';
import { endings, readWith, spares } from './spare.js';
import { untouched } from '../rack/print.js';

const F = (kind, name, secs, opt = 0, more = {}) => ({ kind, name, secs, opt, ...more });
// The names say what happens. Named after styles ("Pop song"), they told somebody who had asked for R&B that nobody had listened. `say` is the name for Claude
export const FORMS = [
  { id: 'pop', say: 'three_choruses', name: 'Three big choruses', about: 'Verses, a build and a big chorus, three times', seconds: 165, parts: [F('intro', 'Intro', 8), F('verse', 'Verse 1', 21), F('pre', 'Pre-Chorus 1', 9, 2), F('hook', 'Chorus 1', 22), F('verse', 'Verse 2', 22, 4), F('pre', 'Pre-Chorus 2', 10, 2), F('hook', 'Chorus 2', 22), F('bridge', 'Bridge', 16, 3), F('hook', 'Chorus 3', 24, 5), F('outro', 'Outro', 8)] },
  { id: 'hiphop', say: 'early_hook', name: 'Early hook, long verses', about: 'The hook comes early, the verses are long', seconds: 150, parts: [F('intro', 'Intro', 10), F('hook', 'Hook 1', 20), F('verse', 'Verse 1', 34), F('hook', 'Hook 2', 20), F('verse', 'Verse 2', 30, 3), F('break', 'Breakdown', 10, 1), F('hook', 'Hook 3', 22, 4), F('outro', 'Outro', 10)] },
  { id: 'club', say: 'two_drops', name: 'Two drops', about: 'Layer by layer to two drops', seconds: 180, parts: [F('intro', 'Intro', 15), F('verse', 'Groove 1', 30, 3), F('pre', 'Build 1', 14), F('hook', 'Drop 1', 30), F('break', 'Breakdown', 16), F('verse', 'Groove 2', 15, 2), F('pre', 'Build 2', 10), F('hook', 'Drop 2', 32), F('outro', 'Outro', 14)] },
  { id: 'festival', say: 'long_wait', name: 'A long wait for the drop', about: 'Quiet, a long build-up, silence, then the drop', seconds: 165, parts: [F('intro', 'Intro', 14), F('break', 'Breakdown 1', 20), F('pre', 'Build 1', 20), F('hook', 'Drop 1', 28), F('break', 'Breakdown 2', 22, 3), F('pre', 'Build 2', 20, 3), F('hook', 'Drop 2', 30, 3), F('outro', 'Outro', 10)] },
  { id: 'ballad', say: 'grows_slowly', name: 'Grows slowly', about: 'Begins with almost nothing and grows until the last chorus', seconds: 180, parts: [F('intro', 'Intro', 8), F('verse', 'Verse 1', 22), F('hook', 'Chorus 1', 24), F('verse', 'Verse 2', 22, 3), F('pre', 'Pre-Chorus', 8, 3), F('hook', 'Chorus 2', 24, 3), F('bridge', 'Bridge', 18, 2), F('hook', 'Chorus 3', 28), F('outro', 'Outro', 14)] },
  { id: 'loop', say: 'flows_along', name: 'Flows along', about: 'Flows along; parts come and go, nothing jumps out', seconds: 130, parts: [F('intro', 'Intro', 12), F('verse', 'Part A', 26), F('hook', 'Hook 1', 22), F('verse', 'Part B', 24, 3), F('break', 'Break', 12, 2), F('hook', 'Hook 2', 26), F('outro', 'Outro', 12)] },
  { id: 'short', say: 'one_minute', name: 'One minute', about: 'A beginning, a verse, a chorus and an end: about a minute, to post or to send', seconds: 60, parts: [F('intro', 'Intro', 7), F('verse', 'Verse', 20), F('hook', 'Chorus', 24), F('outro', 'Outro', 9)] },
  { id: 'clip', say: 'only_the_hook', name: 'Only the hook', about: 'Hook at once, for a video of 15 to 60 seconds', seconds: 30, parts: [F('intro', 'Intro', 4, 1), F('hook', 'Hook 1', 14), F('break', 'Break', 5, 2), F('hook', 'Hook 2', 12, 3), F('outro', 'Outro', 3)] },
];
// other orders of the same sections, by their place in `parts`: a form is a manner, and ten songs in one order would be heard as one plan
const ORDERS = { pop: [[1, 2, 3, 4, 5, 6, 7, 8, 9], [0, 1, 3, 4, 5, 6, 7, 8, 9], [3, 1, 5, 6, 4, 7, 8, 9], [0, 1, 2, 3, 4, 6, 7, 5, 8, 9]], hiphop: [[1, 2, 3, 4, 5, 6, 7], [0, 2, 1, 4, 5, 6, 7], [0, 1, 2, 3, 5, 4, 6, 7]], club: [[0, 1, 2, 3, 5, 4, 6, 7, 8]], ballad: [[1, 2, 3, 4, 5, 6, 7, 8], [0, 1, 3, 4, 5, 6, 7, 8]], loop: [[1, 2, 4, 3, 5, 6], [0, 2, 1, 4, 3, 5, 6]] };
// a song that brings a loop for its beginning begins with it
const fitting = (M, orders) => opensItself(M) ? orders.filter(k => k[0] === 0) : orders;
// where nobody chose a form, or for songs that bring a part for every section; not where a voice needs its whole length in every hook, and never for a form somebody has picked from the list, where it says what comes when
function ordered(form, M, open) { const l = ORDERS[form.id] && fitting(M, [...ORDERS[form.id], ...(STRAIGHT[form.id] || [])]), k = l && !M.own.some(isVoice) && (open || M.p.patterns.some(q => /\bpre\b/.test(q.part || ''))) ? Math.floor(seedOf(M) / 13) % (l.length + 1) : 0; return k ? orderedAs(form, l[k - 1]) : form; }
// fewer parts make a shorter song, not longer choruses
const orderedAs = (form, k) => { const parts = k.map(i => form.parts[i] || i).map(x => x.kind === 'verse' || x.kind === 'hook' ? { ...x, opt: undefined } : x), sum = l => l.reduce((n, x) => n + x.secs, 0); return { ...form, parts, seconds: Math.round(Math.max(form.seconds * Math.min(sum(parts) / sum(form.parts) + 0.12, 1), 115)) }; };
/** the forms a song of its kind can have, the usual one first */
const KIN = { pop: ['pop', 'ballad', 'hiphop', 'loop'], hiphop: ['hiphop', 'loop', 'pop'], ballad: ['ballad', 'pop', 'loop'], loop: ['loop', 'hiphop', 'ballad'], club: ['club', 'festival', 'pop', 'loop'], festival: ['festival', 'club', 'pop'] };
// ends without a goodbye, on the last hook: now and then, for often it sounds as if somebody had pulled the plug
// Q: in place of the bridge the hook itself, half and quiet, straight before the full one
const Q = { ...F('hook', 'Quiet chorus', 9), quiet: true }, QH = { ...F('hook', 'Quiet hook', 9), quiet: true };
// two hooks and an end, or no bridge, but always two verses (with one, readers took it for half a song): a bridge and then the last hook was the last third of nearly every song
const STRAIGHT = { pop: [[0, 1, 2, 3, 4, 5, 6, 9], [3, 1, 2, 6, 4, 8, 9], [0, 1, 2, 3, 4, 5, 6, Q, 8, 9], [1, 3, 4, 6, Q, 8, 9]], hiphop: [[1, 2, 3, 4, 6, 7], [0, 1, 2, 3, 4, QH, 6, 7]], ballad: [[0, 1, 2, 3, 4, 5, 8], [0, 1, 2, 3, 4, 5, Q, 7, 8]], loop: [[0, 1, 2, 3, 5, 6], [0, 1, 2, 3, QH, 5, 6]] };
const CUT = { pop: [[0, 1, 2, 3, 4, 5, 6, 7, 8], [3, 1, 2, 6, 4, 7, 8]], hiphop: [[0, 1, 2, 3, 4, 5, 6]], ballad: [[0, 1, 2, 3, 4, 5, 6, 7]], loop: [[1, 2, 3, 4, 5]] };
// readers: small after a single big hook lets one down, and a last hook no longer than the others that has nothing after it sounds cut off
const ends = (parts, also) => also.includes('small') ? parts.filter(k => k.kind === 'hook').length > 2 : !also.includes('even') || parts.at(-1).kind === 'outro';
/** the form that is least like the songs before (`recent`: lines of shapeOf, the latest last): a few seconds earlier or later nobody hears as another shape */
function another(p, M, recent, make) {
  const usual = suits(p, M), moment = says(M, 'still'), sung = M.own.some(isVoice), all = (KIN[usual] || [usual]).flatMap((id, far) => { const f = formOf(id), l = sung ? [] : fitting(M, [...(ORDERS[id] || []), ...(CUT[id] || []), ...(STRAIGHT[id] || [])]); return [f, ...l.map(k => orderedAs(f, k))].map((form, k) => ({ form, cost: far * 0.05 + (k ? 0.02 : 0) + (form.parts.at(-1).kind === 'hook' ? 0.1 : 0) })); }), wide = sung ? all : all.flatMap(x => ['club', 'festival'].includes(x.form.id) ? [x] : [[], ['hush'], ['even'], ['hush', 'even'], ['even', 'small']].filter(also => ends(x.form.parts, also) && !(moment && also.includes('small'))).map((also, n) => ({ form: { ...x.form, also }, cost: x.cost + n * 0.01 + (also.includes('small') ? 0.14 : 0) })));
  const seen = recent.slice(-12).reverse(), like = shape => { const l = seen.map((r, k) => (1 - unlike(shape, r)) * 0.95 ** k); return Math.max(0, ...l) + 0.6 * l.reduce((n, x) => n + x ** 3, 0) / Math.max(l.length, 3); }, beat = new Set(M.of('drums').map(T => T.id)); return wide.map(x => ({ ...x, plan: make(x.form) })).map(x => ({ ...x, cost: x.cost + like(shapeIn(x.plan.sections.map(s => ({ ...s, beat: s.play.some(id => beat.has(id)) })), p.bar * 60 / p.bpm)) })).reduce((a, b) => b.cost < a.cost - 1e-6 ? b : a).plan;
}
export const formOf = id => FORMS.find(f => f.id === id) || FORMS[0];

export function suits(p, M) {
  const g = (p.genre || '').toLowerCase(), drums = M.of('drums')[0], kicks = drums?.kit ? drums.notes.filter(m => drums.kit.part[drums.track.voices[m.x].row ?? 0] === 'kick') : [], four = kicks.length >= M.bars * 3.6 && kicks.every(m => Math.abs(m.t - Math.round(m.t)) < 0.05);
  if (/ballad|lullaby|acoustic|ambient/.test(g)) return 'ballad'; if (/lo-?fi|chill/.test(g)) return 'loop'; if (/hip|trap|drill|rap|boom/.test(g)) return 'hiphop'; if (/festival|edm|dubstep|big room/.test(g)) return 'festival'; if (/house|techno|club|dance|trance/.test(g)) return 'club'; if (/pop|rock|punk|r&b|soul|country/.test(g)) return 'pop';
  if (!drums) return 'ballad'; if (four && p.bpm >= 114 && p.bpm <= 136 && M.bar === 4) return 'club'; return p.bpm < 100 && !M.compound ? 'hiphop' : 'pop';
}

function sizes(M, p) {
  const n = M.bars, secs = p.bar * 60 / p.bpm, two = [1, 2, 4, 8, 16, 32].includes(n), q = two ? (n >= 4 || secs < 2 ? (secs > 3.4 ? 2 : 4) : Math.max(n, 2)) : n % 2 === 0 && n > 4 ? n / 2 : n; return [1, 2, 3, 4, 5, 6, 8, 10, 12, 16].map(k => ({ bars: k * q, cost: { 1: 0, 2: 0, 3: 0.12, 4: 0, 5: 0.4, 6: 0.15, 8: 0, 10: 0.4, 12: 0.15, 16: 0 }[k] + (k * q > 32 ? 0.5 : 0) }));
}
export function fit(form, seconds, M, p) {
  const secs = p.bar * 60 / p.bpm, all = sizes(M, p), full = form.parts.reduce((s, k) => s + k.secs, 0); let top = null;
  const near = (want, last) => { let b = all[0], c = Infinity; for (const s of all) { const d = Math.abs(Math.log(s.bars / want)) + s.cost; if (d < c) { c = d; b = s; } } return b.bars; };
  const levels = [...new Set(form.parts.map(k => k.opt).filter(Boolean))].sort((a, b) => a - b); for (let cut = 0; cut <= levels.length; cut++) {
    const gone = new Set(levels.slice(0, cut)), parts = form.parts.filter(k => !gone.has(k.opt)), sum = parts.reduce((s, k) => s + k.secs, 0), stretch = seconds / sum; let bars = parts.map(k => near(k.secs * Math.min(stretch, 1.6) / secs)); const total = b => b.reduce((s, x) => s + x, 0) * secs;
    const cost = b => Math.abs(Math.log(total(b) / seconds)) * 9 + b.reduce((s, x, i) => { const want = parts[i].secs * stretch / secs, twin = parts.findIndex(k => k.kind === parts[i].kind), d = Math.log(x / want); return s + d * d * 0.8 + all.find(k => k.bars === x).cost + (parts[i].kind === 'hook' && x % Math.min(M.bars, 8) ? (x % Math.min(M.bars, 8) === Math.min(M.bars, 8) / 2 ? 0.5 : 2) : 0) + (twin < i && b[twin] > x && parts[i].kind === 'hook' ? 0.3 : 0) + (twin < i && b[twin] !== x && parts[i].kind !== 'hook' ? 0.1 : 0); }, 0) + cut * 1.1 * Math.min(seconds / full, 1.5);
    for (let go = true, n = 0; go && n < 60; n++) { go = false; let c = cost(bars), better = null; bars.forEach((x, i) => { const at = all.findIndex(k => k.bars === x); for (const j of [at - 1, at + 1]) if (all[j]) { const t = [...bars]; t[i] = all[j].bars; const d = cost(t); if (d < c - 1e-6) { c = d; better = t; } } }); if (better) { bars = better; go = true; } }
    const c = cost(bars); if (!top || c < top.c) top = { c, parts, bars };
  }
  const seen = {}; const many = k => top.parts.filter(o => o.name.replace(/ \d+$/, '') === k.name.replace(/ \d+$/, '')).length; return top.parts.map((k, i) => { const base = k.name.replace(/ \d+$/, ''), n = seen[base] = (seen[base] || 0) + 1; return { ...k, name: / \d+$/.test(k.name) && many(k) > 1 ? `${base} ${n}` : base, bars: top.bars[i] }; });
}

// what sounds while the tune rests is its answer and belongs to it from the first hook on
const answers = (M, t) => { const tune = M.of('melody').flatMap(k => k.notes), alone = t.notes.filter(m => !tune.some(k => k.t < m.t + 0.05 && k.t + k.l > m.t + 0.05)).length; return alone > t.notes.length / 2; };
const sparseKit = (M, drums) => { const n = kind => drums.reduce((s, t) => s + (t.kit ? t.notes.filter(m => t.kit.part[t.track.voices[m.x]?.row ?? 0] === kind).length : 0), 0) / M.bars; return n('kick') <= 1.6 && n('snare') <= 1.1; };
// 0: the beginning of the tune, 1: its last line, 2: a farewell, 3: a farewell with the second voice
const outroOf = M => { const way = Math.floor(seedOf(M) / 7) % 4; return way < 2 && M.p.patterns.some(q => /\blast\b/.test(q.part || '')) ? way + 2 : way; };
function cast(M, form, s, list, i) {
  const kind = s.kind, play = new Map(), put = (l, ...ways) => { for (const t of [l].flat()) if (t) play.set(t.id, ways.filter(Boolean)); }, same = list.filter(k => k.kind === kind), nth = same.indexOf(s), last = nth === same.length - 1, next = list[i + 1], club = form.id === 'club' || form.id === 'festival', calm = form.id === 'ballad' || form.id === 'loop';
  const drums = M.of('drums'), bass = M.of('bass'), melody = M.of('melody'), others = [...M.of('counter'), ...M.of('backing')], backing = M.of('backing'), counter = M.of('counter'), perc = M.of('perc'), fx = M.of('fx'), H = [...M.of('chords'), ...M.of('pad')].sort((a, b) => b.rate - a.rate), busy = H[0], still = H.length > 1 ? H.at(-1) : null, middle = H.slice(1, -1), rich = M.own.filter(t => t.part !== 'fx').length, bed = still || busy, long = s.bars >= 8;
  let end = [];
  if (kind === 'intro') {
    if (club) { put(drums, form.id === 'club' ? 'grow' : 'hats', form.id === 'club' ? '' : 'late'); put(perc); put(busy, 'muffled'); if (form.id === 'festival') put(melody, 'tease', 'quiet'); if (!drums.length) put(bed); }
    else if (form.id === 'hiphop') { put(busy, 'muffled'); put(still, 'dull'); put(melody, 'tease'); if (!H.length) put(drums, 'hats'); else if (next?.kind === 'hook' && long) put(drums, 'build', 'late', 'quiet'); }
    else if (form.id === 'clip') { put(busy, 'thin'); put(melody, 'tease'); put(drums, 'hats'); if (!H.length && !melody.length) put(bass, 'held'); }
    else if (calm) { put(bed, still ? '' : 'held', still ? '' : 'soft'); if (still && form.id === 'ballad') put(busy, 'thin', 'soft'); if (form.id === 'loop') { put(drums, 'hats', 'late'); put(busy, 'muffled'); put(perc, 'late'); } if (!H.length) put(melody, 'tease'); else if (long) put(melody, 'answer', 'quiet'); }
    else { put(bed, 'muffled'); put(melody, 'tease'); put(drums, 'hats', long ? 'late' : ''); if (!H.length) put(bass, 'held'); if (still && long) put(busy, 'thin', 'late', 'soft'); }
    // the same two bars of the tune at the beginning of every song would give the plan away: some let the band begin alone, in some the tune waits
    const way = Math.floor(seedOf(M) / 3) % 3; if (!club && form.id !== 'clip' && melody.length && H.length && play.size > 2 && way) { if (way === 1) { for (const t of melody) play.delete(t.id); if (counter[0] || backing[0]) put(counter[0] || backing[0], 'tease', 'soft'); if (busy !== bed) put(busy, 'thin'); } else put(melody, 'answer'); }
    put(fx); end = form.id === 'hiphop' ? ['swell', 'stop'] : !calm && next?.kind === 'hook' ? ['fill'] : [];
  } else if (kind === 'verse') {
    const second = nth > 0; put(drums, 'light', calm && !second ? (form.id === 'ballad' ? 'late' : 'soft') : ''); put(bass, form.id === 'ballad' ? 'held' : second ? '' : 'simple', club ? '' : 'soft', form.id === 'ballad' && !second && H.length ? 'late' : '');
    if (busy) put(busy, form.id === 'ballad' ? (second ? 'thin' : 'held') : !still ? (second ? 'broken' : 'thin') : second ? 'broken' : 'thin', 'soft'); if (still && (second || form.id === 'ballad' || form.id === 'loop')) put(still, second ? '' : 'soft'); if (second) put(middle, 'thin', 'late');
    put(melody, 'verse'); if (second && !club) put(counter[0], 'answer', 'quiet'); if (perc.length && (second || club || form.id === 'loop')) put(perc, 'soft'); if (club) { put(drums); put(bass); if (busy) put(busy, 'dull', 'soft'); }
    if (drums.length && H.length && !club && sparseKit(M, drums)) { for (const t of drums) if (second) put(t, 'hats', 'quiet'); else play.delete(t.id); }
    end = calm && form.id === 'ballad' && !second ? ['swell'] : next?.kind === 'pre' ? [] : ['fill'];
    if (second && !club && !calm && list[i - 1]?.kind === 'hook' && s.bars >= 8 && H.length) for (const t of [...drums, ...bass]) if (play.has(t.id)) put(t, ...play.get(t.id), 'enter');
  } else if (kind === 'pre') {
    if (club) { put(drums, 'build'); put(H, 'held', 'fadein'); put(busy, 'muffled'); put(melody, 'climb', 'late'); if (!H.length) put(bass, 'held'); end = ['riser', 'stop']; }
    else { put(drums, 'lift'); put(bass, 'held'); put(H, 'held'); put(melody, 'climb'); if (nth > 0) put(others[0], 'answer', 'quiet'); put(perc, 'late'); end = rich > 2 && nth ? (last ? ['riser', 'stabs'] : ['riser', 'fill', 'stop']) : ['swell', 'stop']; }
  } else if (kind === 'hook') {
    const first = nth === 0 && same.length > 1; put(M.own); put(drums, form.id === 'ballad' && first ? '' : last && same.length > 1 ? 'blaze' : 'open'); if (first && rich >= 5) { const wait = backing.filter(t => !answers(M, t)); for (const t of wait) play.delete(t.id); if (!wait.length && middle.length) play.delete(middle[0].id); }
    if (!drums.length && !melody.length && busy && busy.hits <= 2.5) put(busy, 'drive'); if (last && same.length > 1) { // five ways to be bigger, for a lower harmony and high chords in every song are heard as one recipe
    const recipe = Math.floor(seedOf(M) / 5) % 5; if (recipe === 0 || recipe === 4) put(melody, 'summit', 'top'); else put(melody, 'summit'); if (recipe === 1) for (const t of others) put(t, 'octave'); if (busy && (recipe === 2 || recipe === 4)) put(busy, ...(play.get(busy.id) || []), 'wide'); if (!calm && recipe === 3) put(bass, 'octaves'); } else if (nth > 0 && busy) put(busy, ...(play.get(busy.id) || []), 'wide');
    end = [['fill'], ['stop'], [], ['fill']][(Math.floor(seedOf(M) / 11) + nth) % 4];
  } else if (kind === 'bridge') {
    put(drums, 'half'); put(bass, 'held'); put(bed, still ? '' : 'held'); put(busy, 'broken', still ? 'late' : ''); if (busy === bed) put(busy, 'broken'); if (rich === 1) put(busy, 'broken', 'high', 'soft'); put(melody, 'other'); if (drums.length && H.length && sparseKit(M, drums)) for (const t of drums) play.delete(t.id); if (counter[0]) put(counter[0], 'answer'); put(fx); if (rich === drums.length) put(drums, 'half'); end = !drums.length ? ['swell'] : club || calm || !H.length || !melody.length ? ['riser', 'bigfill'] : ['riser', 'stop'];
  } else if (kind === 'break') {
    put(bed, still ? '' : 'broken'); put(melody, harmony(M, s) || !list.slice(0, i).some(k => k.kind === 'hook') ? 'other' : '', 'soft'); put(busy, still ? 'broken' : 'broken', still ? 'late' : '', 'soft'); if (busy === bed) put(busy, 'held'); if (!melody.length && !H.length) put(bass, 'held'); if (counter[0] && !melody.length) put(counter[0]); put(fx);
    if (!H.length && !melody.length) put(drums, 'half'); else if (perc.length) put(perc, 'late', 'quiet'); if (form.id === 'loop' || form.id === 'hiphop') put(drums, 'hats', 'soft'); end = form.id === 'festival' || form.id === 'club' ? ['swell'] : ['swell', 'fill'];
  } else if (kind === 'outro') {
    if (form.id === 'club') { put(drums, 'shed'); put(perc, 'early'); put(bass, 'simple', 'early'); put(bed, s.bars <= 8 ? '' : 'early', 'soft'); put(melody, ...(H.length && s.bars >= 4 && s.bars <= 8 ? ['homecoming'] : ['tease', 'early', 'soft'])); if (!drums.length) put(bed); } else { put(bed, still ? '' : 'held', 'soft'); put(melody, 'tease', 'soft'); put(bass, 'held'); if (form.id !== 'ballad') put(drums, 'light', calm && s.bars > 2 ? 'early' : ''); if (form.id === 'clip') { put(M.own); put(drums, 'light'); } }
    if (form.id !== 'club' && form.id !== 'clip' && H.length && melody.length) { const way = outroOf(M); if (way === 2 || way === 3) { put(melody, s.bars < 4 ? 'farewell' : Math.floor(seedOf(M) / 17) % 3 === 1 ? 'breaksoff' : 'homecoming'); if (busy !== bed) put(busy, 'held', 'soft'); if (way === 3 && (counter[0] || backing[0])) put(counter[0] || backing[0], 'tease', 'soft'); } else if (way === 1) put(melody, 'soft'); }
    if (form.id !== 'club' && form.id !== 'clip' && H.length && melody.length && s.bars >= 4 && outroOf(M) >= 2 && Math.floor(seedOf(M) / 17) % 3 === 2) { s.bars = 4; for (const t of M.own) if (t.part !== 'fx') put(t, 'once'); put(melody, 'lastcall'); }
    end = ['ring']; if (!calm && form.id !== 'club' && s.bars > 2) for (const t of M.own) if (t.part !== 'fx' && !play.has(t.id)) put(t, 'finale');
  }
  // a recording cannot be thinned out or sung over other chords, so it stays with the part it is, and in full. The beat's own tune would sing against it
  const voices = M.own.filter(isVoice), sings = s.voice === 'verse' ? s.carries : kind === 'hook' && s.bars >= M.bars || kind === 'break';
  for (const t of voices) if (sings) put(t); else if (play.size > 1 && !s.home) play.delete(t.id);
  if (voices.length && sings) for (const t of [...melody, ...counter]) if (t.track.kind !== 'audio' && ['lead', 'vocal'].includes(t.track.role)) play.delete(t.id);
  if (!play.size) { const t = M.own.filter(k => k.part !== 'fx').sort((a, b) => b.rate - a.rate)[0] || M.own[0]; if (t) put(t); }
  // one instrument alone has nobody to fill the gaps it leaves
  const alone = [...play].filter(([id]) => M.tracks.get(id).part !== 'fx'); if (alone.length === 1) { const [id, w] = alone[0]; play.set(id, w.map(k => k === 'tease' || k === 'answer' ? 'sparse' : k === 'soft' && kind === 'intro' ? 'quiet' : k).filter(k => k !== 'late' && k !== 'early')); }
  // a tune that plays half of its line needs somebody who plays in the other half
  const line = Math.min(M.bars, 4), rest = Array.from({ length: line - Math.ceil(line / 2) }, (_, b) => (Math.ceil(line / 2) + b) * M.bar), filled = [...play].filter(([id, w]) => M.tracks.get(id).part !== 'fx' && !w.includes('tease')).flatMap(([id]) => M.tracks.get(id).notes);
  if (kind === 'intro' && !rest.every(t => filled.some(m => m.t < t + M.bar - 0.1 && m.t + Math.max(m.l, 0.2) > t + 0.1))) for (const [id, w] of play) if (w.includes('tease')) play.set(id, w.map(k => k === 'tease' ? 'sparse' : k));
  if (!next && kind !== 'outro') end = ['ring']; const ways = {}; for (const [id, w] of play) if (w.length) ways[id] = [...new Set(w)]; return { play: M.own.filter(t => play.has(t.id)).map(t => t.id), ...(Object.keys(ways).length ? { with: ways } : {}), end };
}
const WRITTEN = { verse: 0.86, pre: 0.84 }, LEVELS = { intro: 1.2, verse: 0.86, pre: 0.8, break: 0.86, outro: 0.86 };

export const isVoice = t => t.track.kind === 'audio' && ['vocal', 'backing', 'lead'].includes(t.track.role);
export function sungAs(p, take) { if (!read(p, take).own.some(isVoice)) return null; const s = p.sections.findLast(k => k.t <= take[0] + 0.01); return s && kindOf(s.name) === 'verse' ? 'verse' : 'hook'; }
// a song written as one story (`story` on a loop; `story2`: its build comes only after the second verse): the bridge is what it was written for, and nothing comes after its last word. How a section goes over into the next is written as well: a fill or a stop would cut a word, a chord that rings would replace the last one
const storyOf = (M, p) => { const two = !says(M, 'story2'), secs = bars => bars * p.bar * 60 / p.bpm; return { id: 'guide', parts: [['intro', 'Intro', 4], ['verse', 'Verse 1', 8], ...(two ? [['pre', 'Pre-Chorus 1', 4]] : []), ['hook', 'Chorus 1', 8], ['verse', 'Verse 2', 8], ['pre', two ? 'Pre-Chorus 2' : 'Pre-Chorus', 4], ['hook', 'Chorus 2', 8], ['bridge', 'Bridge', 8], ['hook', 'Chorus 3', 8]].map(([kind, name, bars]) => F(kind, name, secs(bars))) }; };
const told = M => says(M, 'story') || says(M, 'story2');
export function plan(p, { take, form, seconds, extras = true, event, voice, recent, past } = {}) {
  const b = take || (({ from, to }) => [from, to])(best(p)), M = read(p, b); if (M.own.some(t => isOwn(t.track))) M.own = M.own.filter(t => !isOwn(t.track)); if (!M.own.length) throw new Error('Nothing plays in these bars'); if (!form && !seconds && told(M) && !M.own.some(isVoice)) { const q = plan(p, { take: b, form: storyOf(M, p), extras: false, event: event || 'none' }); return { ...q, sections: q.sections.map(s => ({ ...s, end: [] })) }; } if (!form && recent?.length) return another(p, M, recent, form => plan(p, { take, form, seconds, extras, event, voice, past: recent })); const f = form?.parts ? form : ordered(formOf(form || suits(p, M)), M, !form), long = p.bar * 60 / p.bpm, climb = f.parts.some(k => k.kind === 'pre') || ['clip', 'short'].includes(f.id) ? null : spares(p, 'pre', 1), climbs = climb ? readWith(p, [M.from, M.to], 'pre', climb).bars : 0, builds = climbs ? f.parts.filter((k, i) => k.kind === 'hook' && f.parts[i - 1]?.kind === 'verse').length : 0, list = withBuilds(fit(f, Math.max((seconds || f.seconds) - builds * climbs * long, 20), M, p), climbs);
  const guess = sungAs(p, [M.from, M.to]), counted = l => seconds || f.id === 'clip' || f.id === 'guide' || M.own.some(isVoice) ? l : countIn(M, l), closing = l => (!form || past) && !seconds && !['clip', 'short', 'guide'].includes(f.id) ? closes(M, l, f.id, past) : l;
  // the rules below make a song better and its length another one: not where a length was asked for or a guide song gives the shape
  const free = !seconds && f.id !== 'guide';
  // eight bars of a rap over and over are heard as waiting for the hook
  for (const s of list) if (s.kind === 'verse' && !s.home && !s.carries && free && spares(p, 'verse', 1) && s.bars > 16 && M.bars === 8) s.bars = 16;
  // four bars of a tune are heard twice in eight; twice as often before anything else happens is where readers stopped
  const hooks = list.filter(s => s.kind === 'hook'); if (free && hooks.length > 1 && roundOf(M) <= 4 && 8 % roundOf(M) === 0 && (8 % M.bars === 0 || M.bars % 8 === 0)) for (const s of hooks.slice(0, -1)) if (s.bars > 8 && (list.reduce((n, k) => n + k.bars, 0) + 8 - s.bars) * long >= f.seconds * 0.88) s.bars = 8;
  // a hook that is one thought, or whose answer comes in its second half, is never cut in two, by no form; and a first one of four bars is over before one knows it
  const kind = hookKind(M); for (const s of hooks) if (s.bars < Math.min(M.bars, 8) && (kind !== 'twice' || free && !s.quiet && f.id !== 'clip')) s.bars = Math.min(M.bars, 8);
  // two bars are a stop, no goodbye
  const out = list.at(-1); if (free && out.kind === 'outro' && out.bars < 4 && 4 * long <= 14 && M.bars >= 4 && list.length > 4) out.bars = 4;
  // one round is over before one knows that it is the last
  const crown = list.findLast(s => s.kind === 'hook'); if (free && f.id !== 'clip' && list.filter(s => s.kind === 'hook').length > 1 && !f.also?.includes('even') && M.bars >= 8 && crown.bars === M.bars && (list.reduce((n, s) => n + s.bars, 0) + M.bars) * long <= 215) crown.bars *= 2;
  if (f.also?.includes('even') && hooks.length > 1 && hooks[0].bars >= M.bars) crown.bars = Math.min(crown.bars, hooks[0].bars);
  const home = ['verse', 'break'].find(k => list.some(s => s.kind === k)), as = guess && ((voice || guess) === 'verse' && home ? 'verse' : 'hook'); list.forEach((s, i) => { if (as) s.voice = as; if (as === 'verse' && s.kind === home) s.carries = true; settled(p, M, s, list, i); s.again = s.kind === 'pre' && list.slice(0, i).some(k => k.kind === 'pre'); }); straight(list); const plain = list.map((s, i) => section(p, M, f, s, list, i)).map((s, i) => list[i].quiet ? { ...hushed(M, s), end: [] } : f.also?.includes('hush') && ['bridge', 'break'].includes(s.kind) && i > list.indexOf(hooks[0]) ? hushed(M, s) : f.also?.includes('small') && s.kind === 'hook' && i === list.lastIndexOf(crown) ? { ...hushed(M, s), end: s.end.filter(e => ['ring', 'swell'].includes(e)) } : f.also?.includes('small') && s.kind === 'outro' ? hushed(M, s) : s), sections = f.id === 'guide' ? follow(M, plain, list.map(s => s.energy)) : plain, what = event ?? (f.also?.includes('small') ? 'none' : chosen(M, f.id, sections)); return { take: [M.from, M.to], form: f.id, seconds: seconds || f.seconds, extras, event: what, ...(as ? { voice: as } : {}), sections: counted(closing(seams(M, mannered(M, happen(M, breathe(M, sections), what), f.id, { free: free && list.reduce((n, s) => n + s.bars, 0) * long < 220, sung: M.own.some(isVoice), own: ownTune(p, M) }), f.id))) };
}
// the band leaves, one or two stay: what a listener remembers of the middle of a song
function hushed(M, s) {
  const partOf = id => M.tracks.get(id).part, stay = s.play.filter(id => !['drums', 'perc', 'bass'].includes(partOf(id))), few = stay.length > 2 ? stay.filter(id => partOf(id) !== 'counter' && partOf(id) !== 'backing') : stay; if (!few.some(id => partOf(id) !== 'fx')) return s;
  const { with: ways, ...own } = s, left = Object.entries(ways || {}).filter(([id]) => few.includes(id)); return { ...own, play: few, ...(left.length ? { with: Object.fromEntries(left) } : {}) };
}
// The guide's energy is measured, ours is reckoned from notes: only where it is clearly low or high says something about who plays. A verse at half the hook's level is a usual verse.
const CALM = 0.45, BARE = 0.3, HIGH = 0.8;
function follow(M, sections, wanted) {
  const partOf = id => M.tracks.get(id).part, only = (s, ids) => { const w = Object.entries(s.with || {}).filter(([id]) => ids.includes(id)), { with: _, ...own } = s; return { ...own, play: ids, ...(w.length ? { with: Object.fromEntries(w) } : {}) }; };
  return sections.map((s, i) => {
    if (s.kind === 'hook') return s; const want = wanted[i];
    if (want < CALM) { const drop = want < BARE ? ['drums', 'perc', 'bass', 'counter', 'backing'] : ['drums', 'perc', 'bass'], kept = s.play.filter(id => !drop.includes(partOf(id))); return { ...(kept.some(id => partOf(id) !== 'fx') ? only(s, kept) : s), end: s.end.filter(e => e === 'ring' || e === 'swell') }; }
    if (want < HIGH) return s; const play = M.own.filter(T => s.play.includes(T.id) || !['fx', 'backing'].includes(T.part)).map(T => T.id), ways = Object.fromEntries(Object.entries(s.with || {}).filter(([id, w]) => partOf(id) === 'melody' || w.some(k => ['lift', 'build'].includes(k)))), { with: _, ...own } = s;
    return { ...own, play, ...(Object.keys(ways).length ? { with: ways } : {}) };
  });
}
// Where the same chords go round in every section, the hook brings nothing new. Verse, build and bridge take whole bars of the loop in an order of their own: the verse begins at home and changes half as often, the build stays away from home, the bridge begins on the other side
function harmony(M, s) {
  if (s.carries) return null;
  if (!['verse', 'pre', 'bridge', 'break'].includes(s.kind) || !(M.of('chords').length + M.of('pad').length + M.of('bass').length) || M.own.some(t => t.track.kind === 'audio' && t.kit === null && (t.part !== 'melody' || s.kind === 'break'))) return null;
  const at = b => { const c = M.chord(b * M.bar); return c && { root: c.root, minor: c.pcs.has(mod(c.root + 3, 12)) && !c.pcs.has(mod(c.root + 4, 12)), name: c.name }; }, bars = Array.from({ length: M.bars }, (_, b) => at(b)); if (bars.some(c => !c)) return null;
  const n = [4, 8, 16].find(k => M.bars % k === 0 && bars.every((c, b) => c.name === bars[b % k].name)); if (!n || new Set(bars.map(c => c.root)).size < 3) return null;
  const size = n / 4, units = [0, 1, 2, 3].map(u => ({ u, home: bars[u * size].root === M.key.tonic, minor: bars[u * size].minor, bars: size === 1 ? [u, (u + n) % M.bars] : Array.from({ length: size }, (_, k) => u * size + k) })), away = units.filter(u => !u.home), lead = (s.kind !== 'verse' && away.find(u => bars[u.u * size].root === mod(M.key.tonic + 7, 12))) || away.at(-1), home = units.find(u => u.home); if (away.length < 2) return null;
  const rest = first => units.filter(u => u !== first && u !== lead), minorKey = M.key.pcs.has(mod(M.key.tonic + 3, 12)); let round_;
  if (s.kind === 'verse') { if (!home) return null; round_ = [home, ...(home.u === 0 ? rest(home).reverse() : rest(home)), lead]; } else if (s.kind === 'pre') { const o = away.filter(u => u !== lead); round_ = s.again && o[1] ? [o[1], o[0], o[1], lead] : [o[0], o[1] || lead, o[0], lead]; } else { const other = rest(null).filter(u => !u.home), first = other.find(u => u.minor !== minorKey && u.u) || other.find(u => u.u) || other[0]; round_ = [first, ...rest(first), lead]; }
  const each = round_[0].bars.length, want = Math.max(Math.ceil(s.bars / each), 1), l = Array.from({ length: want }, (_, k) => k === want - 1 ? lead : round_[k % 4]); return l.flatMap(u => u.bars).slice(-s.bars);
}
// a style that has a build ready gets it before the hooks that follow a verse, also in a form without builds
function withBuilds(list, bars) { if (!bars) return list; let n = 0; return list.flatMap((s, i) => s.kind === 'hook' && list[i - 1]?.kind === 'verse' ? [{ kind: 'pre', name: `Build ${++n}`, bars }, s] : [s]); }
const nthOf = (s, list) => list.filter(k => k.kind === s.kind).indexOf(s), loopsOf = (p, s, list) => s.same || s.home || s.carries ? null : spares(p, s.kind, nthOf(s, list) + 1);
// a verse of two rounds goes on in its second one instead of coming round again
const goesOn = (p, s, list, base) => { if (s.kind !== 'verse' || nthOf(s, list) || s.same || s.home || s.carries) return null; const one = spares(p, 'verse', 1), two = spares(p, 'verse', 2); return one && two && Object.keys(two).some(t => two[t] !== one[t]) && s.bars >= 2 * readWith(p, [base.from, base.to], 'verse', two).bars ? two : null; };
const endingOf = (p, s, list) => { const hooks = list.filter(k => k.kind === 'hook'); return !s.same && hooks.length > 1 && hooks.at(-1) === s ? endings(p) : null; };
const roundOf = M => { const l = M.of('melody').flatMap(T => T.notes).filter(m => m.t >= 0), of = b => l.filter(m => Math.floor(m.t / M.bar + 0.005) === b).map(m => `${Math.round((m.t - b * M.bar) * 8)} ${m.n}`).join(), bars = Array.from({ length: M.bars }, (_, b) => of(b)); return l.length && [2, 4].find(n => n < M.bars && bars.every((b, i) => b === bars[i % n])) || M.bars; };
// a build that was written stops where it stops, and what was sung over a verse stays with that verse
function settled(p, base, s, list, i) {
  if (s.kind !== 'hook') { const sung = sungAt(p, s.kind, [base.from, base.to])[list.slice(0, i).filter(k => k.kind === s.kind).length]; if (sung) { s.home = sung; s.bars = Math.round((sung[1] - sung[0]) / p.bar); return; } }
  if (s.carries) { const n = base.bars; s.bars = Math.max(Math.round(s.bars / n), 1) * n; return; }
  const loops = loopsOf(p, s, list); if (!loops || s.kind === 'hook') return; const n = readWith(p, [base.from, base.to], s.kind, loops).bars; if (['bridge', 'break'].includes(s.kind)) { s.bars = n; return; } if (s.kind === 'verse' && !nthOf(s, list) && spares(p, 'verse', 2) && n * p.bar * 60 / p.bpm >= 14) { s.bars = n; return; } if (s.bars % n) s.bars = Math.max(Math.round(s.bars / n), 1) * n; if (s.kind === 'pre' || (s.kind === 'verse' && nthOf(s, list) > 0 && spares(p, 'verse', 2))) s.bars = n;
}
// a bridge that climbs into the hook needs no build after it that everybody knows already
function straight(list) {
  for (let i = list.length - 2; i > 0; i--) if (list[i].kind === 'pre' && list[i].again && !list[i].home && list[i - 1].kind === 'bridge' && list[i - 1].bars >= 8 && list[i + 1].kind === 'hook') list.splice(i, 1);
  const builds = list.filter(s => s.kind === 'pre'); if (builds.length === 1) builds[0].name = builds[0].name.replace(/ \d+$/, '');
}
function sungAt(p, kind, [from, to]) {
  const x = index(p), voices = p.tracks.filter(t => t.kind === 'audio' && !t.mute && ['vocal', 'backing', 'lead'].includes(t.role)); return voices.length ? p.sections.filter(s => kindOf(s.name) === kind && (s.t >= to - 0.01 || s.t + s.len <= from + 0.01) && Math.abs(s.t / p.bar - Math.round(s.t / p.bar)) < 0.01 && voices.some(t => x.lanes.get(t.id).some(c => !c.mute && c.t < s.t + s.len - 1 && c.t + c.len > s.t + 1))).map(s => [s.t, s.t + Math.min(Math.max(Math.round(s.len / p.bar), 1), 32) * p.bar]) : [];
}
const ownTune = (p, M) => { const tune = M.of('melody')[0], x = index(p); return Boolean(tune) && !isVoice(tune) && !tune.notes.some(m => m.w) && tune.pieces.every(c => !x.pats.has(c.p) || untouched(x.pats.get(c.p))); };
// the tune of a style may be told on; what somebody sang, wrote or put words to stays as it is
function toldOn(p, M, base, s, list, { play, ways, loops, peak }) {
  const tune = M.of('melody')[0], x = index(p), again = nthOf(s, list) > 0, out = { ...ways }, more = (id, way) => { if (play.includes(id)) out[id] = [...(out[id] || []), way]; }; if (!tune) return { play, ways };
  const played = [...tune.pieces.map(c => c.p), loops?.[tune.id]].filter(id => x.pats.has(id));
  if (isVoice(tune) || tune.notes.some(m => m.w) || !played.length || !played.every(id => untouched(x.pats.get(id)))) {
    // the band can still say something new under a tune that is not ours to change
    if (s.kind === 'hook' && again && !M.own.some(isVoice) && M.bar >= 3 && s.bars >= 8) { if (peak) { if (s.bars >= 2 * M.bars) more(tune.id, 'octave'); } else if (!M.own.some(T => T.track.kind === 'audio' && !['drums', 'perc', 'fx'].includes(T.part))) for (const T of ['chords', 'pad', 'bass', 'counter', 'backing'].flatMap(part => M.of(part))) more(T.id, 'anew'); }
    return { play, ways: Object.keys(out).length ? out : undefined };
  }
  if (['bridge', 'break'].includes(s.kind) && s.bars >= 8) {
    // three ways through the middle: the beat goes on underneath, it falls silent and wakes up, or there is none and the chords wait for the second half
    const way = seedOf(base) % 3, chords = M.of('chords').filter(T => play.includes(T.id)), beat = M.own.filter(T => T.kit); if (way === 2 && chords.length && (M.of('pad').length || M.of('bass').length)) { play = play.filter(id => !beat.some(T => T.id === id)); for (const T of chords) more(T.id, 'late'); }
    for (const T of M.own) if (T.part !== 'fx') more(T.id, T.kit && T.part === 'drums' && way === 1 ? 'wakes' : 'rising');
  }
  if (s.kind === 'hook' && list.filter(k => k.kind === 'hook').length > 1) more(tune.id, peak ? 'crown' : 'line');
  if (['verse', 'break'].includes(s.kind) && !again && !loops?.[tune.id] && s.bars >= 2 * M.bars) more(tune.id, 'line');
  if (s.kind === 'verse' && again) {
    if (list.find(k => k.kind === 'verse').bars > s.bars) more(tune.id, 'further'); else more(tune.id, 'opens');
    const chords = M.of('chords').find(T => !isVoice(T)), bass = M.of('bass'), way = chords ? seedOf(base) % 3 : 0;
    if (way === 0) for (const T of [...M.of('drums'), ...bass]) more(T.id, 'enter');
    if (way === 1) { more(chords.id, 'broken'); for (const T of M.of('pad')) more(T.id, 'late'); }
    if (way === 2) { more(chords.id, 'drive'); for (const T of bass) more(T.id, 'held'); }
  }
  return { play, ways: Object.keys(out).length ? out : undefined };
}
function section(p, given, f, s, list, i) {
  const base = s.home ? read(p, s.home) : given;
  const loops = loopsOf(p, s, list), ending = endingOf(p, s, list) || goesOn(p, s, list, base), written = p.patterns.some(q => q.part), M = loops || ending ? readWith(p, [base.from, base.to], s.kind, loops, ending, s.bars) : base, usual = cast(M, f, s, list, i); let { end } = usual;
  let { play, with: ways } = usual; if (loops) { const own = Object.keys(loops); play = M.own.filter(T => play.includes(T.id) || own.includes(T.id)).map(T => T.id); ways = Object.fromEntries(Object.entries(ways || {}).filter(([id, w]) => !own.includes(id) || w.includes('finale'))); if (!Object.keys(ways).length) ways = undefined; if (M.of('drums').some(T => own.includes(T.id)) && s.kind !== 'hook') end = []; }
  if (s.home) { play = M.own.map(T => T.id); ways = undefined; }
  // a style that brings its own verses and answers was written to be played as it stands
  if (written && s.kind === 'hook') { const drums = M.of('drums').map(T => T.id).filter(id => ways?.[id]); ways = drums.length ? Object.fromEntries(drums.map(id => [id, [ways[id].includes('blaze') ? 'blaze' : 'crash']])) : undefined; play = M.own.filter(T => usual.play.includes(T.id) || !(s.voice && (isVoice(T) || ['lead', 'vocal'].includes(T.track.role)))).map(T => T.id); }
  const peak = s.kind === 'hook' && !list.slice(i + 1).some(k => k.kind === 'hook');
  if (!s.home && f.id !== 'clip') ({ play, ways } = toldOn(p, M, base, s, list, { play, ways, loops, peak }));
  const rest = M.bars ? s.bars % M.bars : 0, at = s.kind === 'bridge' && !loops && s.bars % M.bars === 0 && M.bars >= 4 && M.bars % 2 === 0 ? M.bars / 2 : rest && !['outro', 'hook', 'intro', 'verse'].includes(s.kind) ? M.bars - rest : 0, echo = s.kind === 'outro' && f.id !== 'club' && f.id !== 'clip' && outroOf(M) === 1 && s.bars < M.bars ? M.bars - s.bars : 0, order = loops || s.home ? null : harmony(M, s);   // a short section ends where the take ends, so that its chords lead on
  return { name: s.name, kind: s.kind, bars: s.bars, ...(s.kind === 'hook' ? { hook: true } : {}), play, ...(ways ? { with: ways } : {}), ...(loops ? { loops } : {}), ...(ending ? { ending } : {}), ...(s.home ? { take: s.home, sung: true } : {}), end, ...(order ? { order } : at || echo ? { at: at || echo } : {}), level: s.kind === 'hook' && f.id !== 'clip' && list.filter(k => k.kind === 'hook').length > 1 ? (peak ? 1.16 : nthOf(s, list) ? 1 : 0.96) : s.home ? 1 : loops ? (s.kind === 'pre' && !f.parts.some(k => k.kind === 'pre') ? 1.06 : WRITTEN[s.kind] ?? 1) : s.kind === 'intro' && M.own.length < 3 ? 1 : LEVELS[s.kind] ?? 1 };
}
export function recast(p, plan_, i) { const M = read(p, plan_.sections[i].take || plan_.take), f = formOf(plan_.form), list = plan_.sections.map(s => ({ ...s, ...(plan_.voice ? { voice: plan_.voice, ...(plan_.voice === 'verse' && s.kind === 'verse' ? { carries: true } : {}) } : {}) })); return section(p, M, f, list[i], list, i); }
export const secondsOf = (p, plan_) => plan_.sections.reduce((s, k) => s + k.bars, 0) * p.bar * 60 / p.bpm;
/** Sections go by whole rounds, so the next wish (d 1 longer, -1 shorter) may change nothing: `length(wish)` says what would come out */
export function nextLength(secs, d, length) {
  const by = secs < 75 ? 5 : 15; for (let k = 1, wish = Math.round(secs / by) * by; k < 15; k++) { wish += d * by; if (wish < 10 || wish > 420) break; if (d * (length(wish) - secs) > 1) return wish; } return null;
}
