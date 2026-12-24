import { LONGEST, asName, nameOf, unnamed } from '../naming.js';
export { LONGEST, nameOf };
import { textOf } from './scene.js';

const tag = s => `#${String(s).toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '')}`, MOST = 150;
const cut = (s, n) => s.length <= n ? s : `${s.slice(0, n - 1).replace(/\s+\S*$/, '')}…`;
export const nameFor = (p, scene) => nameOf(p) || (scene.lines.length ? asName(textOf(scene.lines.find(l => !l.color) || scene.lines[0])) : 'My hook');
/** a line of the hook for the top: the one with the title, else its last, which mostly has the twist. Not the one that is sung first, for that stands in the picture at the same moment */
export function strong(scene) { const l = scene.lines.filter(x => !x.blank && !x.color), all = [...new Set([...l.filter(x => x.title), ...[...l].reverse()].map(x => (x.whole || textOf(x)).replace(/^["'“]|["'”,:;–—-]+$/g, '').trim()))], first = l[0] && (l[0].whole || textOf(l[0])).replace(/[,:;]$/, ''); return all.find(t => t.length > 8 && t.length <= LONGEST && t !== first) || ''; }
/** first lines for the top of the picture, the best one first: a line of the hook, the song's own name, a question. They stand there at once, without Claude */
export function openers(p, scene) {
  const own = unnamed(p), sung = scene.lines.length > 0, name = cut(p.title || '', 40);
  return [strong(scene), ...(sung ? [] : scene.turnAt ? ['What would you sing over this?'] : scene.names.length ? ['One sound at a time', 'Made this tonight', 'Which sound makes it?'] : ['What does this sound like to you?', 'Made this tonight']), own ? '' : name, sung ? 'Which line stays in your head?' : scene.turnAt ? 'Needs a voice. Yours?' : 'Wait for the last bar', own ? `${p.key}, ${Math.round(p.bpm)} BPM` : '', scene.turnAt ? 'The second half is yours' : 'Wait for the last line'].filter(Boolean).slice(0, 3).map(s => cut(s, LONGEST));
}
/** 'boom bap hip-hop' -> #boombap #hiphop: words with a hyphen are names of their own */
const genres = g => { const out = ['']; for (const w of String(g || 'music').replace(/R&B/i, 'rnb').split(/[,/]/)[0].trim().split(/\s+/)) if (w.includes('-')) out.push(w, ''); else out[out.length - 1] += w; return out.filter(Boolean).slice(0, 2).map(tag); };
export const factsOf = p => `${p.key}, ${Math.round(p.bpm)} BPM`;
export const tagsFor = (p, scene) => [...new Set([scene.turnAt ? '#openverse' : '#newmusic', scene.lines.length ? '#originalsong' : '#beatmaker', ...genres(p.genre), scene.lines.length ? '#songwriter' : '#producer'])].filter(t => t.length > 1).slice(0, 5);
/** a sentence, key and tempo, tags */
export function post(p, scene, own) {
  const end = `${scene.turnAt ? ' The second half is yours.' : ''} ${factsOf(p)}.`, line = scene.lines.length && textOf(scene.lines.find(l => !l.color) || scene.lines[0]), name = unnamed(p) ? '' : cut(p.title, 50); let text = own?.text; if (!text) text = line ? `"${cut(line.replace(/[,:;]$/, ''), 60)}"${name ? ` From my song ${name}.` : ''}` : name ? `The hook of ${name}.` : 'A new hook of mine.';
  return `${cut(text, MOST - end.length)}${end}\n${(own?.tags || tagsFor(p, scene)).join(' ')}`;
}
/** one question to Claude for all of it */
export function question(p, scene) {
  return [{ role: 'user', content: `Somebody has written a song and made a short vertical video of its hook, to post on TikTok, Reels and Shorts. Write what stands on it.

Title: ${nameOf(p) || 'none yet; do not make one up'}
Style: ${p.genre || 'not given'}
Key and tempo: ${factsOf(p)}
${scene.lines.length ? `Words of the hook:\n${scene.lines.filter(l => !l.blank).map(textOf).join('\n')}` : 'The hook has no words yet; a synthesizer plays its tune.'}
${scene.turnAt ? 'In the second half the voice is gone, so that others can sing their own words over it.\n' : ''}
Three first lines for the top of the picture, at most 45 characters each, lower case, no hashtags, no emoji, no quotation marks: first a confession in the voice of whoever sings these words, then a question that a stranger wants to answer, then a dare. Each must be about what THIS song says, concrete, and true for the person who posts it: invent no facts about their life, no numbers and no success. Then one sentence of at most 80 characters to post under the video (key and tempo are added by the page), and three to five hashtags.

Answer with JSON only: {"lines": ["", "", ""], "text": "", "tags": ["#"]}` }];
}
/** what came back, made safe, or null */
export function answer(o) {
  const text = (s, n) => typeof s === 'string' ? cut(s.replace(/[\u0000-\u001f]+/g, ' ').trim(), n) : ''; if (!o || !Array.isArray(o.lines)) return null; const lines = o.lines.map(s => text(s, LONGEST)).filter(Boolean).slice(0, 3), tags = (Array.isArray(o.tags) ? o.tags : []).map(tag).filter(t => t.length > 2).slice(0, 5); return lines.length ? { lines, text: text(o.text, 110), ...(tags.length ? { tags } : {}) } : null;
}
