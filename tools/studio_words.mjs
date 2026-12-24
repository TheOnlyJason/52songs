// node tools/studio_words.mjs FOLDER: writes src/words/table.txt and odd.js. FOLDER holds cmudict.dict (PyPI: cmudict 1.1.3, BSD)
// and the word lists of SCOWL 2020.12.07 (Ubuntu package scowl, free to use with its notice): english-words.10 and so on
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const from = process.argv[2], to = path.join(path.dirname(fileURLToPath(import.meta.url)), '../studio/src/words'); if (!from) { console.error('Which folder?'); process.exit(1); }
fs.writeFileSync(path.join(to, 'odd.js'), 'export const ODD = new Map();\n'); const { cut, split, nuclei, stress } = await import('../studio/src/words/sound.js');

const says = new Map(); for (const row of fs.readFileSync(path.join(from, 'cmudict.dict'), 'utf8').split('\n')) { const [w0, ...ph] = row.replace(/ #.*/, '').split(' '), w = w0.replace(/\(\d\)$/, ''); if (w) says.set(w, [...(says.get(w) || []), ph]); }
const lists = [10, 20, 35].map(n => ['english-words', 'american-words', 'british-words', 'english-contractions'].flatMap(k => { try { return fs.readFileSync(path.join(from, `${k}.${n}`), 'latin1').split('\n').filter(w => /^[a-z']{1,}$/.test(w)); } catch { return []; } }));
const songs = "january february april july august september october november december monday tuesday wednesday thursday friday saturday sunday i i'm i'll i've i'd ain't gonna wanna gotta cause baby babe mama papa daddy honey yeah hey ooh whoa oh la na dreamin rooftop headlights streetlight streetlights moonlight sunrise neon heartbeat heartbreak goodbye hallelujah lullaby tambourine rearview dashboard midnight radio telephone bittersweet afterglow daydream butterfly butterflies fireflies hummingbird tangerine".split(' ');
const RUDE = /^(?:ass(?:es|hole)?|arse|bastards?|bitch.*|bloody|cock.*|crap.*|cunt.*|dick.*|fag.*|fuck.*|gay.*|jew.*|nazis?|nigg.*|paki.*|piss.*|porn.*|prick.*|queer.*|rap(?:e|ed|es|ing|ists?)|retard.*|shit.*|slut.*|sperm|tits?|whore.*|suicid.*|jap.*|spic.*|terroris.*|genocide)$/;
const vowels = ph => ph.filter(x => /\d$/.test(x)), SHORT = /^(?:AE|EH|IH|AH|UH|AA)1/;
// where a dictionary lists both, people sing the shorter "ev-ery"; "fire" and "hour" are one note
const spoken = w => { const all = says.get(w); if (!all) return null; const least = /[eoa]r[aeiy]|^(?:haven't|family|families|business|businesses|evenings?|chocolates?|interest.*|different.*)$/.test(w) ? all.reduce((a, b) => vowels(b).length < vowels(a).length ? b : a) : /^(?:record|present|object|project|desert|content|perfect|minute|contest|conduct|permit|rebel|subject|conflict|progress|contract|protest|insult|address)s?$/.test(w) && all.find(p => /1$/.test(vowels(p)[0])) || all[0]; return /(?:ires?|ired|iring|^hours?|^hour's|^ours?|^fire's)$/.test(w) && least.some((x, i) => x === 'ER0' && /^A[YW]\d$/.test(least[i - 1])) ? least.map(x => x === 'ER0' ? 'R' : x) : least; };
const size = w => { const p = spoken(w); return p && vowels(p).length; }, common = new Set([...lists[0], ...lists[1], ...songs]);

const stemOf = w => {
  for (const end of ['ings', 'ing', 'ers', 'er', 'ed', 'est', 'es', 'y', 'ish', 'en', 'ens', 'or', 'ors', 'less', 'ness', 'ful', 'ly', 'ment', 'ments', "n't"]) if (w.endsWith(end) && w.length > end.length + 1) {
    const s = w.slice(0, -end.length); if (/^(?:corner|number|shoulder|temper|tender|matter|butter|summer|batter|bitter)s?$/.test(w)) return null; if (common.has(s) && !(/^[eiyo]/.test(end) && /^[^aeiou]*[aeiou][^aeiouwxy]$/.test(s)) && !(end === 'y' && s.length < 4) && /[aeiouy]/.test(s) && size(s) && size(s) + 1 === size(w) && (s.length > 2 || end === 'ing' || end === "n't")) return [s, end]; if (/^(?:ing|ings|er|ers|ed|est|es|y|or|ors)$/.test(end) && common.has(`${s}e`) && s.length > 1 && size(`${s}e`) + 1 === size(w)) return [s, end, `${s}e`];
    if (s.at(-1) === s.at(-2) && common.has(s.slice(0, -1)) && size(s.slice(0, -1)) + 1 === size(w)) return [s.slice(0, -1), s.at(-1) + end];
  } return null;
};
function breaks(w) {
  const n = size(w); if (n < 2) return [w]; if (/'s$/.test(w) && says.has(w.slice(0, -2)) && size(w.slice(0, -2)) === n) { const l = breaks(w.slice(0, -2)); l[l.length - 1] += "'s"; return l; }
  if (/s$/.test(w) && common.has(w.slice(0, -1)) && size(w.slice(0, -1)) === n) { const l = breaks(w.slice(0, -1)); l[l.length - 1] += 's'; return l; }
  const s = stemOf(w); if (s) { const l = s[2] ? breaks(s[2]).map((x, i, a) => i === a.length - 1 ? x.slice(0, -1) : x) : breaks(s[0]); if (l.length === n - 1) return [...l, s[1]]; }
  for (let i = w.length - 3; i > 2; i--) { const a = w.slice(0, i), b = w.slice(i); if (common.has(a) && common.has(b) && size(a) && size(b) && size(a) + size(b) === n && !/^(?:ate|ion|ions|age|ant|ants|ally|ers|ring|rings|ted|ness|tor|ten|tent|test|king|sing|gin|her|here|hers|she|the|then|she|east|rate|red|ran|late|led|her|ton|tan|den|ding|per|son|sons|sent|sit|side|tin|pal|par|cent|act|end|son|age|ages|and|art|under|over)$/.test(b)) return [...breaks(a), ...breaks(b)]; }
  const v = vowels(spoken(w)); return cut(w, n, v.map(x => SHORT.test(x)));
}
const rhyme = p => { let k = -1; p.forEach((x, i) => { if (/[12]$/.test(x)) k = i; }); if (k < 0) p.forEach((x, i) => { if (/\d$/.test(x)) k = i; }); return p.slice(k).map(x => x.replace(/\d/, '')).join('').replace(/^AO(?!R)/, 'AA'); };

const rare = new Set(lists[2].filter(w => !common.has(w))), odd = [], rows = new Map(); let words = 0; // of the rarer words those of one or two short syllables: "couch", "kettle"
for (const w of [...lists[0], ...songs, ...lists[1], ...lists[2].filter(w => w.length < 8 && size(w) < 3 && !w.includes("'"))]) {
  if (RUDE.test(w) || rows.get(w)) continue; const p = spoken(w); if (!p) continue; rows.set(w, true); const n = vowels(p).length || 1, own = split(w).length; if (n !== own && !rare.has(w)) odd.push(`${w} ${n}`);
  const v = vowels(p), at = Math.max(v.findIndex(x => /1$/.test(x)), 0), parts = n > 1 ? breaks(w) : [w], key = rhyme(p); if (!rows.has(`#${key}`)) rows.set(`#${key}`, []); rows.get(`#${key}`).push(`${at}${n}${parts.length === n && n > 1 ? parts.join('.') : w}`); words++;
}
fs.writeFileSync(path.join(to, 'odd.js'), `export const ODD = new Map('${odd.join(',').replace(/'/g, "\\'")}'.split(',').map(s => { const [w, n] = s.split(' '); return [w, +n]; }));   // written by tools/studio_words.mjs: words whose letters mislead the rules\n`);
fs.writeFileSync(path.join(to, 'table.txt'), [...rows].filter(([k]) => k[0] === '#').map(([k, l]) => `${k.slice(1)} ${l.join(' ')}`).join('\n')); console.log(`${words} words, ${odd.length} odd, ${rows.size - words} rhymes, ${fs.statSync(path.join(to, 'table.txt')).size} bytes`);
