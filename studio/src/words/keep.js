import { index } from '../model.js';
import { linesOf } from '../score.js';
import { kindAt, sectionId } from '../brain/facts.js';
import { lay, sectionOf, textOf } from './fit.js';

const plain = s => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim(), bySection = (p, l) => { const out = new Map(); for (const x of l) { const i = sectionOf(p, x); if (!out.has(i)) out.set(i, []); out.get(i).push(x); } return out; };
/** section i of `after` in `before`: the same one, or, when the song was put together anew, one of the same name; a hook or pre-chorus may take the first of its kind, a verse not: it has words of its own */
function origin(before, after, i, sings) {
  const id = sectionId(after, i), at = before.sections.findIndex((_, k) => sectionId(before, k) === id && before.sections[k].name === after.sections[i].name); if (at >= 0) return at; const name = plain(after.sections[i].name), same = before.sections.findIndex((s, k) => plain(s.name) === name && sings(k)); if (same >= 0) return same; const kind = kindAt(after, i); return kind === 'hook' || kind === 'pre' ? before.sections.findIndex((_, k) => kindAt(before, k) === kind && sings(k)) : -1;
}
/** what of a line is left when some of its notes were written anew: its words in their order, with gaps, and halves of words */
const torn = (left, whole) => { const w = whole.split(' '); let k = 0; for (const x of left.split(' ')) { while (k < w.length && !w[k].startsWith(x) && !w[k].endsWith(x)) k++; if (k++ >= w.length) return false; } return true; };

/**
 * A tool has changed the tune: the words go onto the new one, line by line, with the same fitting as typed words. {project, laid: [texts], lost: [{section, text}]}.
 * Words that are there stay, also new ones; only lines without words, or with the rest of a torn line, get those that are missing in their section. to: the instrument that sings now, when it is another one
 */
export function keepWords(before, after, { track = null, to = track } = {}) {
  const laid = [], lost = [], was = linesOf(before).filter(l => !track || l.track === track); let q = after; for (const id of new Set(was.map(l => l.track))) {
    const now = to || id, own = bySection(before, was.filter(l => l.track === id)); if (!index(after).tracks.has(now)) { for (const [i, l] of own) if (after.sections.some((_, k) => sectionId(after, k) === sectionId(before, i))) lost.push(...l.map(x => ({ section: before.sections[i].name, text: x.text }))); continue; }
    after.sections.forEach((s, i) => {
      const from = origin(before, after, i, k => own.has(k)), texts = own.get(from); if (!texts) return; const lines = () => linesOf(q, 0, Infinity, { track: now, tune: true }).filter(l => sectionOf(q, l) === i), have = lines().filter(l => l.text).map(l => plain(l.text)), need = []; for (const t of texts) { const k = have.indexOf(plain(t.text)); if (k >= 0) have.splice(k, 1); else need.push(t); } if (!need.length) return;
      const base = before.sections[from].t, open = lines().filter(l => !l.text || need.some(t => plain(l.text) !== plain(t.text) && torn(plain(l.text), plain(t.text)))), pairs = []; for (const t of need) { const rest = open.filter(l => !pairs.some(p => p[0] === l)); if (!rest.length) { lost.push({ section: s.name, text: t.text }); continue; } const mine = rest.find(l => l.text && torn(plain(l.text), plain(t.text))), spare = need.length === open.length ? rest[0] : rest.reduce((a, b) => Math.abs(b.from - s.t - t.from + base) < Math.abs(a.from - s.t - t.from + base) ? b : a); pairs.push([mine || spare, t]); }
      for (const [l, t] of pairs) { const line = linesOf(q, 0, Infinity, { track: now, tune: true }).find(x => Math.abs(x.from - l.from) < 0.02); if (!line) { lost.push({ section: s.name, text: t.text }); continue; } q = lay(q, line, textOf(t), { where: 'here' }).project; laid.push(t.text); }
    });
  } return { project: q, laid, lost };
}
/** for the tests of every tool: which sung lines are gone, in sections that are still there: [{section, text}] */
export function wordsLost(before, after) {
  const now = bySection(after, linesOf(after)), out = []; for (const [i, l] of bySection(before, linesOf(before))) { const k = after.sections.findIndex((_, n) => sectionId(after, n) === sectionId(before, i)); if (k < 0) continue; const have = (now.get(k) || []).map(x => plain(x.text)); for (const x of l) { const at = have.indexOf(plain(x.text)); if (at >= 0) have.splice(at, 1); else out.push({ section: before.sections[i].name, text: x.text }); } } return out;
}
export const wordsKept = (before, after) => !wordsLost(before, after).length;
/** where section i of `before` is in `after`: {i, by: beats it has moved}, or null */
export function whereNow(before, after, i) { const id = sectionId(before, i), k = after.sections.findIndex((_, n) => sectionId(after, n) === id); return k < 0 ? null : { i: k, by: after.sections[k].t - before.sections[i].t }; }
