import { facts } from '../brain/facts.js';
import { closeOf, endIn } from './closes.js';

// a roll at the end that leads into the next part is no beat
const played = (F, ids, s) => { const [a, z] = s.bars; let n = 0; for (let b = a; b <= z; b++) if (F.tracks.some(t => ids.has(t.id) && !t.mute && t.plays.some(([x, y]) => b >= x && b <= y))) n++; return n / (z - a + 1); };
/**
 * What somebody notices of the course of a song without counting bars, as one short line that can be kept: how it begins, after how many seconds the hook first comes, whether the beat ever falls silent in the middle or no bridge comes at all, whether the last hook is longer than the first or small, how it ends (outro, alone, word, fade, chord, leave, stop: closes.js), how often the hook comes, how many seconds it has.
 * 'intro 31 full long outro 3 165'. What readers do not notice is not in it: an intro of two or four bars, a build that is missing, what a part is called (drafts/whole/README.md, "Another course").
 */
export function shapeOf(p) {
  const F = facts(p), beat = new Set(F.tracks.filter(t => t.part === 'drums').map(t => t.id)); return shapeIn(p.sections.map((s, i) => ({ kind: F.sections[i]?.kind, name: s.name, ...(i === p.sections.length - 1 && F.sections[i]?.kind === 'hook' ? { close: closeOf(p) } : {}), bars: s.len / p.bar, beat: played(F, beat, F.sections[i]) > 0.5 })), p.bar * 60 / p.bpm);
}
/** the same for sections that are only planned: [{kind, bars, beat: do drums play}], and how many seconds a bar has */
export function shapeIn(S, bar) {
  if (!S.length) return ''; const at = S.findIndex(s => s.kind === 'hook'), hooks = S.filter(s => s.kind === 'hook'), last = S.at(-1), long = l => Math.round(l.reduce((n, s) => n + s.bars, 0) * bar), start = at === 1 && S[0].bars === 1 ? 'hook' : S[0].kind === 'hook' || S[0].kind === 'intro' ? S[0].kind : 'verse', hush = S.some(s => s.beat) && S.slice(at + 1, -1).some(s => !s.beat && s !== hooks.at(-1) && s.bars * bar > 5);
  const rest = S.slice(at + 1), straight = hooks.length > 1 && !rest.some(s => s.kind === 'bridge' || s.kind === 'break'); return [start, long(S.slice(0, Math.max(at, 0))), hush ? 'hush' : straight ? 'straight' : 'full', S.some(s => s.beat) && hooks.length > 1 && !hooks.at(-1).beat ? 'small' : hooks.length > 1 && hooks.at(-1).bars > hooks[0].bars * 1.4 ? 'long' : 'even', endIn(S), hooks.length, long(S)].join(' ');
}
const read = s => { const [start, first, hush, finale, end, hooks, long] = String(s).split(' '); return { start, first: +first, hush, finale, end, hooks: +hooks, long: +long }; };
/** 0: nobody would tell the two courses apart, 1: nothing in common */
export function unlike(a, b) {
  const x = read(a), y = read(b), far = (m, n, much) => Math.min(Math.abs(m - n) / much, 1);
  return 0.12 * ((x.start === 'hook') !== (y.start === 'hook')) + 0.25 * far(x.first, y.first, 50) + (x.hush === y.hush ? 0 : [x.hush, y.hush].includes('straight') ? 0.18 : 0.1) + (x.finale === y.finale ? 0 : [x.finale, y.finale].includes('small') ? 0.25 : 0.1) + 0.06 * (x.end !== y.end) + 0.14 * far(x.hooks, y.hooks, 2) + 0.08 * far(x.long, y.long, 60);
}

const MANY = ['no', 'one', 'two', 'three', 'four', 'five', 'six'], word = s => /drop/i.test(s.name) ? 'drop' : /hook/i.test(s.name) ? 'hook' : 'chorus';
/** the course of a plan in a few words: what comes in it, not what style has it */
export function courseIn({ sections: S, form }, bar, isBeat) {
  const hooks = S.filter(s => s.kind === 'hook'), main = hooks[0] ? word(hooks[0]) : ''; if (form === 'clip' || !hooks.length) return form === 'clip' ? `only the ${main || 'hook'}` : `${S.length} parts`; const [, first, hush] = shapeIn(S.map(s => ({ ...s, beat: s.play.some(isBeat) })), bar).split(' '), n = S.filter(s => s.kind === 'hook' && s.bars * bar > 7).length || hooks.length, count = `${MANY[n] || n} ${n === 1 ? main : main === 'chorus' ? 'choruses' : `${main}s`}`;
  if (hooks.length === 1) return `${S.some(s => s.kind === 'verse') ? 'one verse, ' : ''}one ${main}`;
  const opens = S[0].kind === 'hook' ? `${main} first` : +first <= 15 ? `early ${main}` : +first >= 60 ? `a long way to the ${main}` : count, then = S.some(s => s.beat ?? s.play.some(isBeat)) && !hooks.at(-1).play.some(isBeat) ? 'a small ending' : hush === 'hush' ? 'a quiet middle' : S.some(s => s.kind === 'verse' && s.bars * bar >= 28) ? 'long verses' : form === 'ballad' ? 'grows slowly' : opens === count ? '' : count; return [opens, then].filter(Boolean).join(', ');
}
const PLACE = '52songs-studio/courses'; let here = [];
/** the courses of the songs somebody has built, the latest last. Without storage those of this visit */
export const courses = {
  all() { try { const l = JSON.parse(localStorage.getItem(PLACE)); if (Array.isArray(l)) here = l.filter(x => typeof x?.week === 'string' && /^(intro|verse|hook) \d+ /.test(x.shape)); } catch { /* storage can be blocked */ } return here; },
  before(week) { return this.all().filter(x => x.week !== week).map(x => x.shape); },
  add(week, shape) { const l = this.all(), old = l.find(x => x.week === week); if (old?.shape === shape) return; here = [...l.filter(x => x !== old), { week, shape }].slice(-60); try { localStorage.setItem(PLACE, JSON.stringify(here)); } catch { /* storage can be blocked */ } },
};
/** the courses of the songs before this one. Project Brain knows more songs than this browser has seen */
export const earlier = (app, p) => app.brain?.courses?.(p.week) || courses.before(p.week);
