// node studio/test/sentences.mjs [words]   every sentence the line below the song can say, with its place: to be read in one go. words: only the sentences with one of them (a|b|c)
import { readFileSync, readdirSync } from 'node:fs'; import { dirname, join } from 'node:path'; import { fileURLToPath } from 'node:url';
const SRC = join(dirname(fileURLToPath(import.meta.url)), '../src'), files = readdirSync(SRC, { recursive: true }).filter(f => f.endsWith('.js') && !/client\/|vendor/.test(f)), PAIR = { '(': ')', '[': ']', '{': '}' };
/** the end of what begins at i, up to a comma or a closing bracket of its own level */
function end(s, i) {
  const open = []; for (; i < s.length; i++) {
    const c = s[i]; if (c === "'" || c === '"') { for (i++; s[i] !== c && i < s.length; i++) if (s[i] === '\\') i++; continue; }
    if (c === '`') { for (i++; s[i] !== '`' && i < s.length; i++) { if (s[i] === '\\') i++; else if (s[i] === '$' && s[i + 1] === '{') { i = end(s, i + 2); while (s[i] === ',') i = end(s, i + 1); } } continue; }
    if (PAIR[c]) open.push(PAIR[c]); else if (open.length && c === open.at(-1)) open.pop(); else if (!open.length && /[,)\]};]/.test(c)) return i;
  } return i;
}
const HEADS = /(?<![\w$'"`])(?:app\.|this\.app\.|studio\.)?(?:say|warn)\(|(?<=partner\.say\(\{[^\n]{0,200})text: |(?<=button: '[^']*', |id: [^,]{1,40}, )text: /g;
export function sentences() {
  const l = []; for (const f of files) { const s = readFileSync(join(SRC, f), 'utf8'); if (/\bsay = (?!s\b)/.test(s) && !/import [^\n]*\bsay\b/.test(s)) continue; for (const m of s.matchAll(HEADS)) { const a = m.index + m[0].length, b = end(s, a), text = s.slice(a, b).trim(); if (!/['"`]/.test(text) || /^(?:text|words)\b *(?:=>|,)/.test(text)) continue; l.push({ at: `${f}:${s.slice(0, a).split('\n').length}`, text }); } } return l;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const only = process.argv[2] && new RegExp(process.argv[2], 'i'), l = sentences().filter(x => !only || only.test(x.text)); for (const { at, text } of l) console.log(`${at}\t${text}`); console.error(`${l.length} places`); }
