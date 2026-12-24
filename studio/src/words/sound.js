import { ODD } from './odd.js';
import { isTens } from '../score.js';

const V = 'aeiouy', isV = c => c !== undefined && V.includes(c);
let known = null, rhymes = null;

/** the table of common words, as tools/studio_words.py writes it: 'AYN 1line 2de.cline ...', one line for each rhyme: number of the stressed syllable, the word, its breaks where the rules below would put them elsewhere */
export function learn(text) {
  known = new Map(); rhymes = new Map();
  for (const row of text.split('\n')) { const [key, ...l] = row.split(' '); if (!l.length) continue; const own = []; for (const e of l) { const w = e.slice(2).replace(/\./g, ''), n = +e[1]; if (!known.has(w)) known.set(w, { key, stress: +e[0], n, parts: e.includes('.') ? e.slice(2).split('.') : null }); own.push(w); } rhymes.set(key, own); }
}
export const learned = () => Boolean(known);

const ENDS = /(?:n't|'(?:s|d|m|re|ve|ll))$/;
/** how many syllables an English word has, by its letters */
function counted(w) {
  const tail = ENDS.exec(w)?.[0] || '', s = (tail ? w.slice(0, -tail.length) : w).replace(/'/g, ''); if (!s) return 1; const last = s.at(-1);
  const more = tail === "n't" ? !isV(last) && !/r$/.test(s) && !/^(ca|wo|do)$/.test(s) ? 1 : 0 : tail === "'s" ? /(?:s|x|z|ch|sh|ce|ge|se|ze)$/.test(s) ? 1 : 0 : tail === "'d" ? /[td]$/.test(s) ? 1 : 0 : /'(ll|ve)/.test(tail) ? isV(last) ? 0 : 1 : 0;
  return Math.max(letters(s), 1) + more;
}
function letters(s) {
  if (ODD.has(s)) return ODD.get(s); if (s.length < 4) return Math.max((s.match(/[aeiouy]+/g) || []).length - (/[aeiouy][^aeiouy]e$/.test(s) ? 1 : 0), 1);
  for (const [end, stem] of [[/(?:ful|less|ness|ments?|ship|hood|ward|wards|some|side|time|times|one|where|thing|things|body|man|men|house|room|work|light|lights|night|nights|way|ways|day|days|town|down|out|off|line|light|board|book|place|life|like|maker|taker)$/, 3], [/ly$/, 3]]) { const m = end.exec(s); if (m && m.index >= stem && /[aeiouy]/.test(s.slice(0, m.index)) && !(end.source === 'ly$' && /[aeiou]$/.test(s.slice(0, m.index)) && !/e$/.test(s.slice(0, m.index)))) return letters(s.slice(0, m.index)) + letters(m[0]); }
  let x = s.replace(/^y/, 'j').replace(/([aeiou])y(?=[aeiou])/g, '$1j').replace(/qu/g, 'q').replace(/gu(?=[ei])/g, 'g');
  if (/[^aeiou]les?$/.test(x)) x = x.replace(/les?$/, 'el'); else if (/sms?$/.test(x)) x = x.replace(/sms?$/, 'sum'); else if (/[aeiouy].*[^aeiou]?es$/.test(x) && /(?:[aeiouy][^aeiouy]+)es$/.test(x) && !/(?:s|x|z|ch|sh|c|g)es$/.test(x)) x = x.replace(/es$/, 's'); else if (/[aeiouy].*[^aeiouytd]ed$/.test(x)) x = x.replace(/ed$/, 'd'); else if (/[aeiouy].*[^aeiouy]e$/.test(x)) x = x.slice(0, -1);
  const groups = x.match(/[aeiouy]+/g) || [], apart = (x.match(/(?:[^cgstx]i(?:a|o|um|us)|[^aeiou]ia[^nl]|[^t]ious|eo(?!u|p)|[aeiou]ing|ying|[^gq]ua[^r]|[^gq]uou|[dlnrvb]ie(?:r|nt|nc|t)|uel|ier$|iest$|yer$|iet|creat|real[ims])/g) || []).length;
  return groups.length + apart;
}

const PAIRS = new Set(['bl', 'br', 'ch', 'cl', 'cr', 'dr', 'fl', 'fr', 'gl', 'gr', 'ph', 'pl', 'pr', 'sh', 'sl', 'th', 'tr', 'tw', 'wh', 'wr', 'gh', 'kn']), CLOSED = /^(?:ck|ng|tch|dg|x)$/, TWO = /ia|io|iu|eo|ua|uo|ue|ie|oe|ao|ae|yi|oi|ei|ui|ai|ea|ou|oo|ee|au|oa/;
/** where the vowels of a word lie that make its n syllables: [from, to] in letters */
export function nuclei(low, n) {
  let l = [...low.matchAll(/[aeiouy]+/g)].map(m => [m.index, m.index + m[0].length]); if (l.length > 1 && low[0] === 'y' && isV(low[1])) l[0][0] = 1;
  l = l.flatMap(([a, b]) => { if (low[a - 1] === 'q' && low[a] === 'u' && b - a > 1) a++; const y = low.slice(a, b).search(/[aeiou]y[aeiou]/); return y < 0 ? [[a, b]] : [[a, a + y + 2], [a + y + 2, b]]; });
  const letters = k => low.slice(...l[k]), drop = k => k > 0 && l.splice(k, 1), end = low.slice(l.at(-1)?.[0] ?? 0); if (l.length > n || /(?:ien|ian|uen|ia)ce[sd]?$/.test(low)) if ( (/^(?:e|es|ed|e'\w+)$/.test(end) && !/[^aeiouy]l(?:e|es|ed)$/.test(low))) l.pop();
  while (l.length > n) { let k = l.findIndex((_, j) => j && j < l.length - 1 && letters(j) === 'e' && /^(?:ly|ful|less|ness|ment|times?|where|thing|one|some|body|man|line|board|work|light|house|like|how|what|by|fore|hood|ty|guard|cast|well|style|less)/.test(low.slice(l[j][1]))); if (k < 0) k = l.findLastIndex((_, j) => j && letters(j) === 'e' && j < l.length - 1); if (k < 0) k = l.length - 1; drop(k); if (l.length < 2) break; }
  if (l.length < n && /n't$/.test(low)) l.push([low.length - 3, low.length - 3]); else if (l.length < n && /[^aeiouy]'(?:ll|ve|d|s)$/.test(low)) l.push([low.lastIndexOf("'"), low.lastIndexOf("'")]); else if (l.length < n && /sms?$/.test(low)) { const m = low.lastIndexOf('m'); l.push([m, m]); }
  for (const re of [/ia|io|iu|eo|ua|uo|yi|ao/, TWO, /../]) while (l.length < n) { const k = l.findLastIndex(([a, b]) => b - a > 1 && re.test(low.slice(a, b))); if (k < 0) break; const [a, b] = l[k], at = a + low.slice(a, b).search(re) + 1; l.splice(k, 1, [a, at], [at, b]); }
  return l;
}
/** a word in n pieces, as it is written under notes; short: which of its vowels are short and stressed, where that is known */
export function cut(w, n, short = null) {
  if (n < 2) return [w]; const low = w.toLowerCase().replace(/[’`]/g, "'"), l = nuclei(low, n), marks = [];
  for (let j = 1; j < l.length; j++) {
    const a = l[j - 1][1], b = l[j][0], c = low.slice(a, b), rest = low.slice(b), last = j === l.length - 1, closed = short?.[j - 1], lone = c.length === 1 || PAIRS.has(c) && c[1] === 'h'; let at = a + 1;
    const lost = c.search(/[aeiouy]/); if (!c) at = b; else if (rest === "n't") at = b; else if (lost > 0) at = a + lost - (/^r/.test(c.slice(lost + 1)) ? 0 : -1); else if (last && /^le[sd]?$/.test(low.slice(b - 1)) && c.length > 1) at = c === 'ckl' ? b - 1 : b - 2; else if (CLOSED.test(c)) at = b; else if (lone) at = closed || last && !short && /^(?:ing|ings)$/.test(rest) ? b : a;
    else if (last && /^(?:ings?|ed)$/.test(rest) && c.at(-1) !== c.at(-2) && /(?:rt|rn|rk|rm|st|nt|nd|lt|ft|lk|mp|nk|ct|lp|sh|ch|th|ck|ld|pt|sk)$/.test(c)) at = b; else if (PAIRS.has(c) && !closed) at = a; else if (c.length > 2) { const m = /(?:s[tpkc][rl]?|[bcdfgkpt][rl]|[cstpgw]h|ck|tw|qu)$/.exec(c); at = m && m.index ? m[0] === 'ck' ? b : a + m.index : /[csptg]h.$/.test(c) ? b - 1 : b - 1; } marks.push(at);
  }
  const out = []; let from = 0; for (const m of marks) { out.push(w.slice(from, m)); from = m; } out.push(w.slice(from)); return out.filter(Boolean);
}

const plain = w => w.toLowerCase().replace(/[’`]/g, "'").replace(/[^a-z']/g, '').replace(/^'+|'+$/g, ''), ENGLISH = /^[^\p{L}]*[a-zA-Z'’]+[^\p{L}]*$/u;
/** what is known of a word: from the table, by its stem, as two known words, or by its letters */
function entry(w) {
  if (!known) return null; const e = known.get(w); if (e) return e; const m = /^(.+?)('s|s|in'?|'d|'ll|'ve|'re)$/.exec(w), stem = m && (/^in/.test(m[2]) ? known.get(`${m[1]}ing`) : known.get(m[1]));
  if (stem) { const more = /^'(ll|ve)$/.test(m[2]) && !isV(m[1].at(-1)) || /s$/.test(m[2]) && /(?:s|x|z|ch|sh|ce|ge|se|ze)$/.test(m[1]) ? 1 : 0; return { n: stem.n + more, stress: stem.stress, key: null, parts: null }; }
  const end = /^(.{3,}?)(ings?|ers?|ed|est|y|ness|less|ful|ly)$/.exec(w), root = end && [end[1], `${end[1]}e`, end[1].at(-1) === end[1].at(-2) ? end[1].slice(0, -1) : ''].find(s => known.has(s)); if (root) { const r = known.get(root), silent = end[2] === 'ed' && !/[td]$/.test(end[1]), l = r.parts || cut(root, r.n), own = root === `${end[1]}e` ? [...l.slice(0, -1), l.at(-1).slice(0, -1)] : root === end[1] ? l : l; return { n: r.n + (silent ? 0 : 1), stress: r.stress, key: null, parts: silent ? null : [...own, w.slice(own.join('').length)] }; }
  if (w.length > 5) for (let i = w.length - 3; i > 2; i--) { const a = known.get(w.slice(0, i)), b = known.get(w.slice(i)); if (a && b && (w.length - i > 3 || /^(?:day|man|men|way|off|out|box|car|bed|sea|sun|top|bag|pot)$/.test(w.slice(i)))) return { n: a.n + b.n, stress: a.stress, key: b.key, parts: [...(a.parts || cut(w.slice(0, i), a.n)), ...(b.parts || cut(w.slice(i), b.n))] }; }
  return null;
}
/** a word as it is sung: ['Mon', 'day']. In other scripts and languages: one for each group of vowels */
export function split(word) {
  const spelt = /^[^\p{L}]*(?:\p{L}\.){2,}/u.test(word) && word.match(/[^\p{L}]*\p{L}\.[^\p{L}]*/gu); if (spelt) return spelt; if (!ENGLISH.test(word)) return foreign(word); const w = plain(word); if (!w) return [word]; if (/^[a-z]?([hm]+|sh+|s+t+|p+f+t*)$/.test(w) && !/[aeiouy]/.test(w)) return [word];
  const e = entry(w), n = e?.n ?? counted(w); if (n < 2) return [word]; const head = /^[^\p{L}]*/u.exec(word)[0], core = word.slice(head.length), parts = e?.parts;
  if (parts) { const out = []; let i = 0; for (const [k, s] of parts.entries()) { const to = k === parts.length - 1 ? core.length : i + s.length; out.push(core.slice(i, to)); i = to; } out[0] = head + out[0]; return out; } const l = cut(core, n); l[0] = head + l[0]; return l;
}
function foreign(word) {
  if (!/\p{L}/u.test(word)) return [word]; if (/[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}\p{sc=Hangul}]/u.test(word)) return word.match(/[\p{L}][\p{M}ゃゅょぁぃぅぇぉャュョァィゥェォ]*[^\p{L}]*/gu) || [word];
  const flat = [...word].map(c => c.normalize('NFD')[0].toLowerCase()).join(''); if (flat.length !== word.length) return [word]; const l = [...flat.matchAll(/[aeiouyаеёиоуыэюяіїєαειουηω]+/g)]; if (l.length < 2) return [word];
  const at = l.slice(1).map((m, i) => { const a = l[i].index + l[i][0].length; return m.index - a < 2 ? a : m.index - (PAIRS.has(flat.slice(m.index - 2, m.index)) ? 2 : 1); }), out = []; let from = 0; for (const m of at) { out.push(word.slice(from, m)); from = m; } out.push(word.slice(from)); return out;
}

const WEAK = new Set("a an the of to in on at and or but with for from by my your his her its our their it he she we they you me us him them is was were be been am are as so if that this than then i i'm i've i'll it's he's she's we're they're you're i'd you'd we'd there's that's can could would should will shall have has had do does did not just some when while where who what how up".split(' '));
const LATER = /^(?:a(?:bout|bove|cross|fraid|fter|gain|gainst|go|head|larm|live|lone|long|part|round|sleep|way|wake)|be(?:come|fore|gin|hind|lieve|long|low|neath|side|sides|tween|yond)|de|re(?!al|ad|st|c)|un|to(?:day|night|morrow|gether)|with(?:in|out)|for(?:get|give|ever)|good|en|ex|in(?:side|to)|out|my|your|him|her)/;
const ONES = [1, 1, 1, 1, 1, 1, 1, 2, 1, 1, 1, 3, 1, 2, 2, 2, 2, 3, 2, 2];
/** a number as it is said: 25 has three syllables */
function said(n) { return n < 20 ? n === 0 ? 2 : ONES[n] : n < 100 ? (n - n % 10 === 70 ? 3 : 2) + (n % 10 ? ONES[n % 10] : 0) : n < 1000 ? ONES[Math.floor(n / 100)] + 2 + (n % 100 ? said(n % 100) : 0) : n < 1e6 ? (n > 1099 && n < 2000 || n > 2009 && n < 2100 ? said(Math.floor(n / 100)) + (n % 100 ? said(n % 100) + (n % 100 < 10 ? 1 : 0) : 2) : said(Math.floor(n / 1000)) + 2 + (n % 1000 ? said(n % 1000) : 0)) : 1; }
/** which syllable of a word carries it (0 = the first), and whether the word itself is one that people lean on */
export function stress(word, n = split(word).length) {
  const w = plain(word), e = entry(w), weak = WEAK.has(w); if (n < 2) return { at: 0, weak }; if (e?.stress >= 0) return { at: Math.min(e.stress, n - 1), weak };
  const at = /(?:tion|sion|cian|ic|ity|ical|ial|ious)s?$/.test(w) ? n - (/(?:ity|ical)s?$/.test(w) ? 3 : 2) : /(?:ee|eer|oon|ette)$/.test(w) ? n - 1 : n === 2 ? !known && LATER.test(w) && !/^re[^aeiou]+[aeiou]?$/.test(w) ? 1 : 0 : n > 3 ? n - 3 : LATER.test(w) ? 1 : 0; return { at: Math.max(at, 0), weak };
}

/** 'Hey, un-der the wa~ter' -> [{w: 'Hey,', join: false, heavy: 2}, ...], one for each note. heavy: 2 people lean on it, 1 a little, 0 not. '~': the one before is held. Hyphens that were typed win; strokes and dashes between words are breaks, no syllables */
export function spoken(text) {
  const out = []; for (const word of String(text).replace(/[\u2010\u2011]/g, '-').trim().split(/\s+/)) {
    if (!/[\p{L}\p{N}~]/u.test(word)) continue; if (/^~+$/.test(word)) { for (const _ of word) out.push({ w: '~', join: false, heavy: 0 }); continue; } const one = word.endsWith('\u0002'), typed = /[^\s-]-(?=[^\s-])/.test(word), pieces = one ? [word.slice(0, -1)] : typed ? word.split(/(?<=[^\s-])-(?=[^\s-])/).flatMap((s, i, l) => isTens(s, l[i + 1]) ? split(s) : [s]) : split(word.replace(/~/g, '')), held = typed || !word.includes('~') ? null : holds(word, pieces);
    const digits = /^\D*(\d{1,6})(?:\D{0,2})$/.exec(word); if (digits && !word.includes('~')) { out.push({ w: word, join: false, heavy: 2 }); for (let k = said(+digits[1]); k > 1; k--) out.push({ w: '~', join: false, heavy: 0 }); continue; } const whole = word.replace(/[-~\u0002]/g, ''), n = pieces.length, { at, weak } = stress(whole, n); pieces.forEach((s, i) => { const own = held ? held[i] : (s.match(/~/g) || []).length, w = s.replace(/~/g, ''); out.push({ w, join: i < n - 1, heavy: i === at ? weak && n < 2 ? 0 : 2 : n > 2 && Math.abs(i - at) === 2 ? 1 : 0 }); for (let k = 0; k < own; k++) out.push({ w: '~', join: i < n - 1, heavy: 0 }); });
  } return out;
}
function holds(word, pieces) { const own = pieces.map(() => 0); let i = 0, k = 0; for (const c of word) if (c === '~') { while (k < pieces.length - 1 && i > pieces.slice(0, k + 1).join('').length) k++; own[k]++; } else i++; return own; }
export const many = text => spoken(text).length;

/** the sound at the end of a line, from its last stressed vowel on; '' when there is nothing to go by */
export function rhymeOf(text) {
  const word = String(text).trim().split(/[\s-]+/).filter(w => /\p{L}/u.test(w)).at(-1), w = word && plain(word); if (!w) return ''; const e = entry(w); if (e?.key) return e.key;
  const s = /('s|s)$/.exec(w), base = s && entry(w.slice(0, -s[0].length)); if (base?.key) return `${base.key}+z`; return alike(w);
}
function alike(w) { if (known) for (let k = Math.min(w.length - 1, 5); k > 1; k--) { const end = w.slice(-k), votes = new Map(); if (!/[aeiouy]/.test(end)) break; for (const [x, e] of known) if (x.endsWith(end)) votes.set(e.key, (votes.get(e.key) || 0) + 1); const top = [...votes].sort((a, b) => b[1] - a[1])[0]; if (top) return top[0]; } return `~${/[aeiouy]+[^aeiouy]*e?$/.exec(w)?.[0] ?? w}`; }
/** the vowel that is held at the end of a line, as the table writes it: 'AY'; '' when it is not known */
export function vowelOf(text) { const k = rhymeOf(text); return /^[A-Z]{2}/.test(k) ? k.slice(0, 2) : ''; }
/** common words that rhyme with this one, the shortest first */
export function rhyming(text, most = 40) { const key = rhymeOf(text).replace(/\+z$/, ''), own = plain(String(text).trim().split(/\s+/).at(-1) || ''); return (rhymes?.get(key) || []).filter(w => w !== own).sort((a, b) => known.get(a).n - known.get(b).n || a.length - b.length).slice(0, most); }
