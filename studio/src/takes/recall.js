import { names } from '../chat/plain.js';
import { hunks } from './diff.js';
import { blend, stretch } from './blend.js';

const ORDER = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, one: 1, two: 2, three: 3, four: 4, five: 5, 1: 1, 2: 2, 3: 3, 4: 4, 5: 5 }, N = Object.keys(ORDER).join('|');
const clean = s => s.toLowerCase().replace(/[’`]/g, "'").replace(/\bit's\b/g, 'it is').replace(/[^a-z0-9#&', -]/g, ' ').replace(/ ,/g, ',').replace(/ & /g, ' and ').replace(/\s+/g, ' ').trim();
const POLITE = /^(?:(?:please|ok|okay|hm+|no|actually|well|and|now|can you|could you|i think|i want|i would like|i'd like|let's|lets|just) )+|(?: (?:please|thanks|thank you|again|instead|now|though))+$/g;
const RANK = 'first|second|third|fourth|fifth', VERSION = `(?:the (${RANK})(?: (?:one|idea|version|take|try))?|(${RANK}) (?:one|idea|version|take|try)|(?:the )?(?:idea|version|number|take|variant) (${N})|(?:the )?(other|last|old|original|previous) (?:one|idea|version|take))`, BEFORE = '(?:(?:from |as |like |how )?(?:it was |they were |it sounded )?before|as it was|as they were|like it was)';
const VERB = "(?:(?:use|take|give me|go back to|back to|go to|switch to|i (?:like|liked|prefer|preferred|want)|bring back|put back|play|with) )?", BETTER = "(?: (?:was|is|sounded|sounds) (?:much |a lot |way |a bit )?(?:better|nicer|best|good|great)| better| best| more)?";

/**
 * Sentences about versions: "the first one was better, but keep the bass", "the drums from before", "idea 2 only in the second half", "without the strings again".
 * {title, lines, from, project}; {said} when it is understood, but there is nothing to do; null: it was about something else, or leaves a doubt
 */
export function recall(app, takes, said) {
  const now = app.model.project, list = takes.list.filter(t => t.tool !== 'two' && t.week === app.state.week); if (!now || !list.length || app.readOnly) return null; const s = clean(said).replace(POLITE, '').replace(POLITE, '');
  const cast = t => takes.folds?.cast(t) || t.came, ideas = list.findLast(t => t.versions.filter(v => !v.mix).length > 1), songs = ideas && takes.songs(ideas), called = new Map(); for (const p of [now, ...list.slice(-12).flatMap(cast)].reverse()) for (const [w, id] of names(p)) called.set(w, id);
  const kit = now.tracks.find(t => t.kind === 'drums' && t.role === 'drums') || now.tracks.find(t => t.kind === 'drums'), idOf = w => { const id = called.get(w.replace(/^(?:the|that|my|this) /, '')); if (!id || /^\?/.test(id)) return null; const [t, r] = id.split('#'); if (r === undefined) return t; const k = kit?.id === t ? kit.rows.indexOf(r) : -1; return k < 0 ? null : `${t}#${k}`; };
  const parts = text => { const l = text.replace(/ (?:as (?:it is|they are|it was|they were)|like (?:it is|this|that)|from (?:this one|here|now)|of this one|how (?:it is|they are))$/, '').split(/\s*,\s*|\s+and\s+/).map(idOf); return l.length && l.every(Boolean) ? l : null; };
  const which = m => { if (!ideas) return null; const [a, b, num, other] = m, n = ORDER[a || b || num]; if (n) return n; if (other === 'last') return songs.length - 1; if (other === 'other' || other === 'previous') return songs.length === 3 && ideas.last < 2 ? 2 - ideas.last : null; return other ? 0 : null; };
  const nameOf = id => { const [t, r] = id.split('#'), o = [now, ...list.flatMap(cast)].map(p => p.tracks.find(k => k.id === t)).find(Boolean); return r === undefined ? o.name : o.rows[+r]; }, all = l => l.map(nameOf).join(' and '), label = k => k ? `Idea ${k}` : 'Before';
  const place = text => {
    const m = /^(?:the )?(first|second|last) half(?: of (?:it|the (?:song|section|part)))?$/.exec(text); if (m) { const [a, b] = songs ? stretch(songs) : [0, now.length], mid = a + Math.round((b - a) / now.bar / 2) * now.bar; return m[1] === 'first' ? [a, mid] : [mid, b]; }
    const r = /^bars? (\d+)(?: ?(?:to|-|through) ?(\d+))?$/.exec(text); if (r) { const a = (+r[1] - 1) * now.bar, b = +(r[2] || r[1]) * now.bar; return b > a && a < now.length ? [a, b] : null; } const l = now.sections.filter(x => clean(x.name) === text.replace(/^the /, '')); return l.length === 1 ? [l[0].t, l[0].t + l[0].len] : null;
  };
  const few = () => ({ said: `There are only ${songs.length - 1} ideas in “${ideas.title}”` });
  const give = (title, to, versions, how) => { if (!to) return few(); const project = blend(now, to, versions, how); if (!project) return null; const l = project === now ? [] : hunks(now, project); if (!l.length) return { said: `${title}: the song plays that already` }; return { title, project, lines: l.map(h => h.text), from: l.find(h => h.from !== undefined)?.from }; };
  const said_ = re => new RegExp(`^${re}$`).exec(s); let m;
  // the version that these instruments had before the change that touched them last
  const older = ids => { const t = list.findLast(t => { const l = takes.folds?.touched(t) || t.came.slice(1).flatMap(p => hunks(t.came[0], p)).flatMap(h => h.tracks || [h.track]); return ids.every(id => l.includes(id.split('#')[0])); }); return t && { to: t.came[0], versions: t.came }; };
  const from = (ids, to, versions, name, more = {}) => { const no = to && !more.away && ids?.find(id => !to.tracks.some(t => t.id === id.split('#')[0])); return !ids ? null : no ? { said: name === 'before' ? `There was no ${nameOf(no)} before` : `${name[0].toUpperCase()}${name.slice(1)} has no ${nameOf(no)}` } : give(`${all(ids)} from ${name}`, to, versions, { only: ids, ...more }); };
  if ((m = said_(`${VERB}${VERSION}${BETTER}`))) { const k = which(m.slice(1, 5)); return k === null ? null : give(label(k), songs[k], songs, {}); }
  if ((m = said_(`${VERB}${VERSION}${BETTER},? (?:but |and |only )*(?:keep|leave|but not|not|except|without changing|don't touch|with(?: (?:the|this))? current) (.+)`)) || (m = said_(`(?:keep|leave) (.+?),? (?:but |and )+(?:otherwise |the rest )?${VERB}${VERSION}${BETTER}`))) {
    const first = /^(?:keep|leave)/.test(s), k = which(first ? m.slice(2, 6) : m.slice(1, 5)), but = parts(first ? m[1] : m[5]); if (k !== null && but) return give(`${label(k)}, with ${all(but)} as now`, songs[k], songs, { but });
  }
  if ((m = said_(`${VERB}${VERSION}${BETTER} (?:but )?(?:only |just )?(?:in|for|during|at) (.+)`))) { const k = which(m.slice(1, 5)), span = place(m[5]); return k === null || !span ? null : give(`${label(k)}, bars ${Math.round(span[0] / now.bar) + 1}–${Math.round(span[1] / now.bar)}`, songs[k], songs, { span }); }
  if ((m = said_(`(?:only |just )?${VERB}(?:only |just )?(.+?) (?:from|of|in|as in|like in|out of) ${VERSION}(?: (?:only |just )?(?:in|for|during) (.+))?`))) { const k = which(m.slice(2, 6)), ids = parts(m[1]), span = m[6] ? place(m[6]) : null; return k === null || !ids || (m[6] && !span) ? null : from(ids, songs[k], songs, label(k).toLowerCase(), span ? { span } : {}); }
  if ((m = said_(`${VERB}(.+?) ${BEFORE}`)) || (m = said_(`${VERB}(?:the )?old (.+?)(?: back)?`)) || (m = said_('(?:go )?without (.+)')) || (m = said_('(?:take|bring) back what (?:you|it) did to (.+)'))) {
    const ids = parts(m[1]), o = ids && older(ids); if (!o) return null; if (/^(?:go )?without/.test(s) && !ids.every(id => !o.to.tracks.some(t => t.id === id))) return null; return from(ids, o.to, o.versions, 'before', { away: /^(?:go )?without/.test(s) });
  }
  if ((m = said_(`(?:go )?(?:back )?(?:to )?(?:how it was |as it was |the way it was )?before (.+)`))) { const ids = parts(m[1]), t = ids && list.findLast(t => t.state === 'kept' && ids.every(id => !cast(t)[0].tracks.some(k => k.id === id) && cast(t)[t.last + 1].tracks.some(k => k.id === id))); return t ? give(`Before ${all(ids)}`, t.came[0], t.came, {}) : null; }
  return null;
}
