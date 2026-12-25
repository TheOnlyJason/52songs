import { linesOf } from '../score.js';
import { kindAt } from '../brain/facts.js';
import { beats, fit, sectionOf } from './fit.js';
import { many, rhymeOf, spoken, vowelOf } from './sound.js';

const EPS = 1e-3, plain = s => s.toLowerCase().replace(/[’`]/g, "'").replace(/[^\p{L}\p{N}' ]+/gu, ' ').replace(/\s+/g, ' ').trim(), bare = s => s.replace(/\s*\(.*?\)/g, '').trim();
/** none: the section stays without words */
export const roleOf = (p, i) => { const k = kindAt(p, i); return ['hook', 'pre', 'verse', 'bridge', 'other'].includes(k) ? k : 'none'; };
const sameTune = (a, b) => a.length === b.length && a.every((l, i) => l.syl.length === b[i].syl.length);
/** which lines rhyme: neighbours where they are alike in length, else every second one. x: free */
export function rhymes(counts) {
  let out = ''; for (let i = 0, k = 0; i < counts.length; i += 4) { const c = counts.slice(i, i + 4), A = 'ABCDEFGH'[k++ % 8], B = 'ABCDEFGH'[k++ % 8]; if (c.length < 4) { out += ['', 'x', `${A}${A}`, `x${A}${A}`][c.length]; continue; } const pairs = Math.abs(c[0] - c[1]) + Math.abs(c[2] - c[3]), cross = Math.abs(c[1] - c[3]); out += pairs + 1 < cross ? `${A}${A}${B}${B}` : `x${A}x${A}`; } return out;
}

const TASK = {
  hook: 'the hook. The first line, or the last, is the title, a phrase of the person\'s own situation that somebody would sing back after one hearing. The other lines say what is at stake. Short words.',
  verse1: 'the scene: who, where, what just happened, told by things one can see or touch. Something begins here that is not over.',
  verse2: 'further on, never the first verse in other words. In a story that happened to them: the place or the hour that what they told leads to, an hour later in it, the same moment from its other side, what they did not say, what they would still ask her or him, how they see it today. In a made-up story: something has happened since that changes the matter.',
  verse3: 'one step further again, after which the hook means more than before; in their own story without a new event.',
  pre: 'the turn: from what is seen to what it does to the person. It ends on a thought or a question that the first words of the hook answer.',
  bridge: 'the other side: what the person has not admitted so far, what they wish or could have said; in a made-up story also another person\'s view or a memory. The one place that may be plainer or stranger than the rest.',
  last: 'the hook for the last time, after all that has happened. Keep the title line word for word and most of the rest; change one or two lines so that the title now means something else.',
  tag: 'the very last words, after the last hook: the title or its best half once more, said by or to somebody else, or as it is meant now.',
  other: 'the next step of the story.',
};
/** what has to be written, in the order in which it is thought of: [{id, name, role, task, section, lines: [{line, n, beat, fixed}], scheme}]. Sections that sing the words of another one are left to `lay` */
export function planOf(p, track) {
  const all = linesOf(p, 0, Infinity, { track, tune: true }).filter(l => l.syl.length > 1 || l.text), of = p.sections.map((_, i) => all.filter(l => sectionOf(p, l) === i)), roles = p.sections.map((_, i) => roleOf(p, i)), sung = i => of[i].length > 0 && roles[i] !== 'none'; if (!roles.includes('hook')) { const i = p.sections.map((s, k) => k).filter(sung).sort((a, b) => of[b].length - of[a].length || a - b)[0]; if (i !== undefined) roles[i] = 'hook'; else if (of.some(l => l.length)) roles[of.findIndex(l => l.length)] = 'hook'; }
  const all_ = p.sections.map((_, i) => i).filter(i => roles[i] === 'hook' && of[i].length), full = i => of[i].length * 2 > of[all_[0]].length, end = all_.findLastIndex(full), hooks = all_.slice(0, end + 1), tags = all_.slice(end + 1), pres = p.sections.map((_, i) => i).filter(i => roles[i] === 'pre' && of[i].length), slots = [], add = (i, id, role, task, also = []) => slots.push({ id, name: bare(p.sections[i].name), role, task: TASK[task], section: i, also, lines: of[i].map(line => ({ line, n: line.syl.length, beat: signs(p, line), fixed: line.text || null })), scheme: rhymes(of[i].map(l => l.syl.length)) });
  if (hooks.length) add(hooks[0], 'HOOK', 'hook', 'hook', hooks.slice(1, hooks.length > 1 ? -1 : undefined)); let verse = 0, other = 0; p.sections.forEach((s, i) => { if (!of[i].length) return; if (roles[i] === 'verse') { verse++; add(i, `VERSE ${verse}`, 'verse', `verse${Math.min(verse, 3)}`); } else if (roles[i] === 'bridge') add(i, `BRIDGE${slots.some(x => x.role === 'bridge') ? ` ${i}` : ''}`, 'bridge', 'bridge'); else if (roles[i] === 'other') add(i, `PART ${++other}`, 'other', other === 1 && !verse ? 'verse1' : 'other'); });
  if (pres.length) { const same = pres.slice(1).filter(i => sameTune(of[i], of[pres[0]])); add(pres[0], 'PRE', 'pre', 'pre', same); pres.slice(1).filter(i => !same.includes(i)).forEach((i, k) => add(i, `PRE ${k + 2}`, 'pre', 'pre')); } if (hooks.length > 1) add(hooks.at(-1), 'LAST HOOK', 'last', 'last'); tags.forEach((i, k) => add(i, k ? `TAG ${k + 1}` : 'TAG', 'tag', 'tag'));
  const hook = slots.find(s => s.role === 'hook'), less = hook?.also.filter(i => of[i].length && of[i].length < of[hook.section].length).sort((a, b) => of[a].length - of[b].length)[0]; if (less !== undefined) hook.brief = { name: bare(p.sections[less].name), n: of[less].length };
  return slots.sort((a, b) => (a.role === 'hook' ? -1 : b.role === 'hook' ? 1 : a.section - b.section));
}
export function echo(text, n) { const words = clean(text).replace(/[,.;:!?]+$/, '').split(/\s+/).filter(Boolean); let k = words.length - 1; while (k > 0 && many(words.slice(k - 1).join(' ')) <= n) k--; return words.slice(Math.max(k, 0)).join(' '); }
/** Nothing is asked for the extra lines of a hook that comes back longer: it hardly ever happens, and the question would be longer for every song */
export function onward(lines, k, n, title = '') {
  const all = lines.filter(Boolean), near = t => t && Math.abs(many(t) - n) <= 1, round = lines[k % lines.length], named = all[titleRow(all, title)]; return near(round) ? round : near(named) ? named : near(title) ? title : echo(all.at(-1), n);
}
/** the rhythm as it is told to a writer: da DUM, and * where a vowel has to stay open: a long note or the highest one */
function signs(p, line) {
  const spb = 60 / p.bpm, top = Math.max(...line.syl.map(s => s.n)), open = line.syl.map((s, i) => ({ i, v: s.l * spb + (s.n === top ? 0.25 : 0) })).filter(o => o.v > 0.95).sort((x, y) => y.v - x.v).slice(0, line.syl.length > 7 ? 2 : 1).map(o => o.i);
  return beats(p, line.syl).map((b, i) => `${b.strong ? 'DUM' : 'da'}${open.includes(i) ? '*' : ''}`);
}
/** a note on which a listener has time to hear the word: long, or clearly longer than its neighbours. `signs` calls some of them light. Told the writer, too, it cost more than it gave: fewer little words there, but stiffer lines and fewer rhymes (round 5 in drafts/real/words) */
function dwells(long, i, least = 0.6) { const l = long[i]; return l >= Math.max(least, 0.6) && (l >= 0.9 || l > Math.max(long[i - 1] || 0, long[i + 1] || 0) * 1.4); }
/** a hook is heard most where it is high and long */
export function summit(p, slot) { let best = null; const spb = 60 / p.bpm, top = Math.max(...slot.lines.flatMap(l => l.line.syl.map(s => s.n))); slot.lines.forEach((l, row) => { if (row && row < slot.lines.length - 1) return; const s = l.line.syl.reduce((a, x) => x.n > a.n || (x.n === a.n && x.l > a.l) ? x : a), v = (s.n - top) * 0.5 + Math.min(s.l * spb, 1.2) + (row ? 0 : 0.3); if (!best || v > best.v + EPS) best = { v, row, syl: l.line.syl.indexOf(s) }; }); return best; }

// Pictures that have been sung too often. A line may use one only when the person brought it along
const WORN = ['broken heart', 'heart on (?:my|your) sleeve', 'pieces of my heart', 'piece of my heart', 'dancing in the (?:rain|dark|moonlight)', 'city lights', 'neon lights?', 'tears (?:fall|on my)', 'cold as ice', 'burning (?:bright|desire)', 'set (?:me|my \\w+) on fire', 'playing with fire', 'through the (?:storm|night)', 'light of (?:day|my life)', 'end of the (?:line|road|world|tunnel)', 'lost without you', 'can\'?t live without', 'take my breath away', 'ghosts? of (?:you|us|the past)', 'echo(?:es|ing)?', 'whispers?', 'demons', 'chasing (?:dreams|shadows|the)', 'chase the', 'shattered', 'spread (?:my|your) wings', 'learn to fly', 'touch the sky', 'reach for the (?:sky|stars)', 'written in the stars', 'shooting star', 'stars align', 'ocean of', 'sea of', 'drowning in', 'walls? (?:come|came|coming) down', 'build(?:ing)? walls', 'walls I(?:\'ve)? built', 'scars', 'time heals', 'stand(?:ing)? tall', 'rise above', 'feel alive', 'come alive', 'tonight\'?s the night', 'we own the night', 'live like', 'hold on tight', 'never let (?:you )?go', 'paint(?:ed)? the (?:sky|town)', 'fading (?:light|away)', 'fade away', 'bittersweet', 'memories linger', 'deep inside', 'made of glass', 'tapestry', 'kaleidoscope', 'silhouettes?', 'embers?', 'symphony', 'in the silence', 'sound of silence', 'empty (?:room|space)s?', 'hollow', 'wildfire', 'gravity', 'constellations?', 'hum of the', 'coffee(?:\'s)? (?:gone|going|went) cold', 'porch light'], WORNRE = new RegExp(`\\b(?:${WORN.join('|')})\\b`, 'i');
const EASY = [['fire', 'desire'], ['heart', 'apart'], ['heart', 'start'], ['love', 'above'], ['night', 'light'], ['night', 'right'], ['tonight', 'right'], ['tonight', 'light'], ['pain', 'rain'], ['cry', 'die'], ['cry', 'goodbye'], ['eyes', 'lies'], ['eyes', 'skies'], ['fly', 'sky'], ['high', 'sky'], ['dance', 'chance'], ['me', 'free'], ['true', 'you'], ['tears', 'fears'], ['fall', 'all'], ['alone', 'phone']], EMPTY = /^(?:oh|ooh|yeah|hey|whoa|woah|la|na|baby|mmm|ah|uh)$/i;
const last = s => s.trim().split(/\s+/).at(-1)?.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '').toLowerCase() || '';

const WAY = `How the words have to be
- First of all: did it happen to them? Whoever says "I" or "my" tells you something true, and will sing it under their own name. Then you make up nothing they would have had to live through: no event, no meeting, no act, no other person, no object that mattered, no reason, no ending. A line of which they would have to say "that never happened" is wrong, however good it is. What you do have is enough: look closer at the moment they gave you, stay in it longer, say what was not said, leave open what they left open, ask it, wish it, say what could have been and call it that ("I could have ..."). What follows by itself from what they told may be sung, too, and is the way on when a story stands still: after "see you on Sunday" there was a Sunday; how it was there you leave to a question or to one plain thing that could not have been otherwise. Beside that only what anybody would find in such a place may be added. If it is plainly a made-up story or about somebody else, make up what it needs.
- One story, one person telling it, one thing at stake. Somebody who gets only the words must be able to tell it back: who, what happened first, what happened then, how it stands at the end. Decide on it before you write a line.
- Simple enough to be understood while the band plays, by somebody who hears it once and cannot go back. One plain idea with one turn that changes how it is meant. Two people at most besides the singer, called by what they are to the singer or by one name; one main place; one jump in time, said in plain words. No puzzle: nobody has to work out who has what, what time it is or who is speaking. If the story needs a mechanism to be explained, take a simpler story.
- One object, two at most, that comes back and has changed when it does. Nothing is mentioned before the listener knows what it is, in the hook neither: the hook has to make sense to somebody who hears nothing else.
- The hook comes back word for word after the second verse: each of its lines has to be true there as well, and the title once more at the very end, where it means something else.
- The line that turns the story says everything that is needed to understand it, also when ("I measured your door before I sent it").
- Who somebody is to the singer is said when they first come in. Whoever appears matters to the end; nobody walks in once and is gone. Clock times, numbers and small remarks about looks or distance only where the story needs them, never for a rhyme.
- Be generous with room: one step of the story in each part, and the feeling of it before the next one.
- Say what happens. Things, places, times, acts and things people say, not names of feelings. One particular detail in every section, out of what they told you or what one would see standing there; a line that could stand in any song is out.
- Whole sentences as people talk ("I've kept", not "I have kept"), their words in their usual order; none is cut off to reach a rhyme, and what somebody says begins and ends in the same part. No word is bent, turned round or put in for the rhyme or the count. No "oh", "yeah", "baby" to fill a gap.
- Every line can be understood when it is heard once, and one breath sings it. A line ends where the sentence or a part of it ends.
- Rhyme by sound, also half rhymes (home / alone, keys / leave), never a word with itself and none of the worn pairs (fire / desire, heart / apart, night / light, eyes / lies, pain / rain).
- None of the pictures that everybody has sung: broken hearts, city lights, dancing in the rain, ghosts, echoes, whispers, scars, walls, storms, stars, cold coffee, empty rooms.
- The turn is something the singer sees, does or understands (in their own story: understands, admits or leaves unsaid), with what it does to them; not a report of errands. At most one or two sentences in the whole song are said by somebody else: quotation marks cannot be heard.
- No moral at the end, no line that explains the song and no question that states its theme.
- All of it is your own. Never a line, a title or a turn of phrase from an existing song, and nothing in the manner of a particular artist.`;
const RHYTHM = `How it sits on the tune
The tune is there. Each line below has a number of notes and their rhythm, one sign for each syllable: DUM is a strong note, da a light one. The stressed syllable of a word belongs on a DUM; "a", "the", "of", "to", "and" belong on a da. * is a long or high note: a syllable with an open vowel (day, know, wrong, back, time, out), not a closed or tiny one (it, this, book), and never a little word or an ending (from, the, at, -er). Count the syllables of every line and say it aloud against its rhythm; mend it until the number is right and nothing is stressed where nobody would stress it. One syllable more or less is allowed where it saves a natural sentence, never two.`;
const letters = (slot, i) => slot.scheme[i] === 'x' ? '' : `  rhyme ${slot.scheme[i]}`;
function shape(slot, only = null) { return slot.lines.map((l, i) => l.fixed && !only ? `${i + 1}. stays as it is: "${l.fixed}"` : `${i + 1}. ${l.n} ${l.n === 1 ? 'syllable' : 'syllables'}: ${l.beat.join(' ')}${letters(slot, i)}`).join('\n'); }
const songOf = p => `${p.genre ? `${p.genre}, ` : ''}${p.key}, ${Math.round(p.bpm)} beats per minute`;

/** What makes a song somebody's own. Three played people, each with a true story, read songs without the answers, with other questions and with these: what was said to them, and what they still see, made it theirs (drafts/real/words/OWN.md) */
export const ASKED = [{ q: 'What was said, word for word?', example: 'You can keep the plant', way: 'what was said is sung as it was said, as near as the notes allow' }, { q: 'What is one thing you can still see?', example: 'Her keys in the fruit bowl', way: 'the picture they still see opens the story or stands in the hook, and comes back once with another meaning' }];
const NOTHING = /^(?:idk|i (?:don'?t|dont) (?:know|remember)|dunno|no idea|nothing|none|no|nope|nah|skip|weiß nicht|keine ahnung|nichts|nada|no sé|[-.?!\s]+)[.!?]*$/i;
/** "idk" is no answer, and would be sung as one */
export const answered = answers => (answers || []).filter(x => x.a?.trim() && !NOTHING.test(x.a.trim())).map(x => { const m = /^(?:idk|i (?:don'?t|dont) (?:know|remember)|dunno|no idea|weiß nicht|keine ahnung)\b[\s,.:;–-]+(.+)$/i.exec(x.a.trim()); return m ? { q: 'They add:', a: m[1] } : x; });
const theirs = answers => { const l = answered(answers), ways = l.map(x => ASKED.find(k => k.q === x.q)?.way).filter(Boolean); return l.length ? `\n\nWHAT ONLY THEY KNOW\n${l.map(x => `${x.q} "${x.a.trim()}"`).join('\n')}\nThis happened, and it is what makes the song theirs. ${ways.length ? `Give it the best places: ${ways.join('; ')}. ` : ''}The questions are ours: nobody in the song asks them or answers them. A rough word of theirs may stay rough. Keep their own words for things and people. Do not explain it, do not make it bigger than it was. What they have not told you stays open: no other names, places, jobs or reasons put in as if you knew them. Where you need more, look closer at the same moment.` : ''; };
const inTheirs = answers => { const l = answered(answers); return l.length ? `\nWhat really happened, in their words; it stays as they said it: ${l.map(x => `${x.q} "${x.a.trim()}"`).join(' ')}` : ''; };
export function question(p, slots, sentence, { title = '', notes = [], answers = [] } = {}) {
  const hook = slots.find(s => s.role === 'hook'), top = hook && summit(p, hook.brief ? { ...hook, lines: hook.lines.slice(0, hook.brief.n) } : hook), order = [...slots].sort((a, b) => a.section - b.section), brief = hook?.brief, given = slots.flatMap(s => s.lines).some(l => l.fixed);
  return `Somebody has made a song without words and tells you in a sentence what it is about. Write its words.\n\nWHAT IT IS ABOUT, in their words\n${sentence}${theirs(answers)}\n\nThe music: ${songOf(p)}.${title ? ` They call it "${title}": that is the title.` : ''}${notes.length ? `\nWhat they want: ${notes.join('; ')}` : ''}\n\n${WAY}\nWrite in the language of their sentence.\n\n${RHYTHM}\n\nWHAT EACH PART DOES\n${slots.map(s => `[${s.id}] ${s.name}: ${s.task}`).join('\n')}\nThey are sung in this order: ${order.map(s => s.id).join(', ')}.${hook?.also.length ? ` The hook comes ${hook.also.length === 1 ? 'once more' : `${hook.also.length} times more`} in between with the same words.` : ''}${brief ? ` ${brief.name} sings only its first ${brief.n} lines: the title is among these, and they are whole without the rest.` : ''}${slots.filter(s => s.role !== 'hook' && s.also.length).map(s => ` ${s.id} comes back later with the same words, too: it has to be just as true there.`).join('')}\n${given ? 'Lines that stay as they are were written by the person. Build around them: they belong to the same story. Repeat them unchanged in your answer.\n' : ''}\nTHE TUNES\n${slots.map(s => `[${s.id}]\n${shape(s)}`).join('\n\n')}\n${top ? `\nThe strongest note of the hook is in its line ${top.row + 1}, syllable ${top.syl + 1}. The title stands in that line, and the word that carries it on that note.\n` : ''}
Think first: the story in four sentences, the title, what comes back changed. Then write the hook, then the rest, then read it from the first section to the last as somebody who hears it once, and replace every line that is only there to fill, that says again what was said, that nobody would say like that, or that one has to hear twice to understand.
Do not polish without end: the answer has to begin within two minutes, or it is lost. Three tries at a line are enough; take the most natural one, even if its count is one off or its rhyme only near. There is a second reading for the rest.

Answer with nothing but this, in this order, every line of a part on a line of its own with its number from above, also when it says the same as another one, in normal spelling, without hyphens inside words or remarks:
TITLE: the title
STORY: what happens, in at most two sentences
${slots.map(s => `[${s.id}]\n${s.lines.map((_, i) => `${i + 1}. ...`).join('\n')}`).join('\n')}
[END]`;
}
export function again(p, slot, slots, texts, { sentence, story, title, tried = [], answers }) {
  const order = [...slots].sort((a, b) => a.section - b.section), rest = order.filter(s => s !== slot).map(s => { const l = texts.get(s.id) || s.lines.map(x => x.fixed).filter(Boolean); return l.length ? `[${s.id}]\n${l.join('\n')}` : ''; }).filter(Boolean).join('\n\n');
  return `You write the words of a song. One part of it is to be written another way.\n\nWhat the song is about, in the words of the person who makes it: ${sentence || story || 'see the rest of the words'}${inTheirs(answers)}${story ? `\nThe story: ${story}` : ''}${title ? `\nThe title: ${title}` : ''}\nThe music: ${songOf(p)}.\n\nThe rest of the words, which stays:\n${rest || '(nothing yet)'}\n\nThe part to write is [${slot.id}] ${slot.name}: ${slot.task}\n${tried.length ? `\nWhat was there and is not wanted again, neither its pictures nor its way in:\n${tried.map(l => l.join('\n')).join('\n--\n')}\n` : ''}\n${WAY}\nWrite in the language of the other words.\n\n${RHYTHM}\n\nThe tune of this part:\n${shape(slot)}\n\nAnswer with nothing but the lines of this part, each on a line of its own with its number, in normal spelling:\n[${slot.id}]\n${slot.lines.map((_, i) => `${i + 1}. ...`).join('\n')}\n[END]`;
}
/** a second reading: what `faults` found, and what a listener would stumble over that no rule finds. One question for all of it */
/** truth: what the person says about how it really was */
export function mending(p, slots, texts, bad, { sentence, story, title, answers, truth = '' }) {
  const order = [...slots].sort((a, b) => a.section - b.section).filter(s => texts.get(s.id)), hook = slots.find(s => s.role === 'hook'), sung = [...order.map(s => [s.section, s]), ...order.flatMap(s => s.also.map(i => [i, s]))].sort((a, b) => a[0] - b[0]), theirs = order.flatMap(s => s.lines.flatMap((l, i) => l.fixed ? [`[${s.id}] ${i + 1}`] : []));
  return `You are the editor of somebody's song${title ? `, "${title}"` : ''}. ${sentence ? `It is about: ${sentence} ` : ''}${inTheirs(answers)}${story ? `\nWhat should happen in it: ${story}` : ''}\n\nTHE WORDS, as they are sung from the first section to the last. The number before a line is its number in its part.\n${sung.map(([i, s], k) => `[${s.id}]${sung.findIndex(x => x[1] === s) < k ? ' the same words again' : ''}\n${texts.get(s.id).flatMap((l, r) => l ? [`${r + 1}. ${l}`] : []).join('\n')}`).join('\n\n')}\n${theirs.length ? `\nLines that the person has written, which stay word for word; what stands around them has to fit them: ${theirs.join(', ')}.\n` : ''}${bad.length ? `\nWhat does not sing well yet:\n${bad.map(b => `[${b.id}] ${b.row + 1}: ${b.why.join(', ')}${b.rhyme ? ` (rhymes with "${b.rhyme}")` : ''}`).join('\n')}\n` : ''}${truth ? `\nTHE PERSON HAS READ IT AND SAYS HOW IT REALLY WAS\n${truth}\nThat is the truth, and it is their song. Every line that says otherwise gets new words, and what they tell you now gets its place: near the end when it is how things ended, in their own words for things and people. Nothing made up beside it: a thing or a joke that was invented and now stands next to the truth, above all behind the ending, goes for it. Up to ten lines may be new for this; all the others stay as they are, word for word. This goes before everything below.\n` : ''}
Read it from top to bottom as somebody who hears it once and knows nothing about it. Look for, in this order:
1. lines that are not true at that point of the story, above all in parts that come back with the same words after something has changed; who or what is meant must be plain at the first hearing, in the first hook too;
2. the line on which the story turns: does it say enough?
3. words that are only there for the count or the rhyme ("at all", "too", "back then", "for this", a number, a time, a thing that never comes back), and sentences nobody would say like that;
4. the list above, where there is one.
Give new words to the lines that need them and to no others: as few as possible, ${truth ? 'ten' : 'six'} at most. What is good stays, and what is good enough, too. Two lines that answer each other nearly word for word, one early and one late with a small change, are the point of the song: leave both of them alone, and every line of the hook that they need. The feeling between people stays; do not put an errand in its place. A new line keeps the count, the rhythm and the rhyme of its place and says the same step of the story more plainly.${hook && title ? ` The title "${title}" stays where it is.` : ''}

${WAY}

${RHYTHM}

THE TUNES
${order.map(s => `[${s.id}]\n${shape(s, true)}`).join('\n\n')}

Answer with nothing but the new lines, each on a line of its own, with its part and number in front:
[PART] number: the new line
[END]`;
}

const clean = s => s.replace(/^\s*(?:\d+[.)]\s+|[-*•]\s+)/, '').replace(/^["“](.*)["”]$/, '$1').replace(/\*\*|__/g, '').replace(/\s+([,.!?;:])/g, '$1').replace(/\s+/g, ' ').trim();
/** what has come so far: {title, story, texts: Map id -> lines, done: Set of ids}. A part is done when something follows it. The numbers count: a line that was left out leaves its place empty instead of moving the others onto the wrong tune */
export function readSong(text, slots, finished = false) {
  const out = { title: '', story: '', texts: new Map(), done: new Set() }, ids = new Map(slots.map(s => [s.id, s])); let now = null; const rows = String(text).split('\n'); rows.forEach((raw, i) => {
    const whole = i < rows.length - 1 || finished, s = raw.replace(/\*\*|__/g, '').trim(), head = /^[#*\s]*\[?\s*(END|HOOK|LAST HOOK|TAG(?: \d+)?|VERSE \d+|PRE(?: \d+)?|BRIDGE(?: \d+)?|PART \d+)\s*\]?[:*\s]*$/i.exec(s), t = /^\W*TITLE\W*:\W*(.+)$/i.exec(s), st = /^\W*STORY\W*:\s*(.+)$/i.exec(s);
    if (head) { if (now) out.done.add(now.id); now = ids.get(head[1].toUpperCase()) || null; if (now && !out.texts.has(now.id)) out.texts.set(now.id, []); return; } if (t && whole) { out.title = clean(t[1]).replace(/[."”]+$/, ''); return; } if (st && whole) { out.story = clean(st[1]); return; } if (!now || !whole || /^\W*\d+\s*[.)]?\W*$/.test(s)) return; const l = clean(s), t_ = out.texts.get(now.id), at = +(/^\W*(\d+)[.)]\s/.exec(s)?.[1] || 0) - 1; if (!/[\p{L}\p{N}]/u.test(l)) return; while (at > t_.length && at < now.lines.length) t_.push(''); if (t_.length < now.lines.length) t_.push(l);
  }); if (finished && now) out.done.add(now.id); return out;
}
export function readLines(text, slot) { const r = readSong(/\[/.test(text) ? text : `[${slot.id}]\n${text}`, [slot], true); return r.texts.get(slot.id) || []; }
export function readMended(text, slots) { const out = []; for (const row of String(text).split('\n')) { const m = /^[\s*-]*\[?\s*([A-Z]+(?: [A-Z]+)?(?: \d+)?)\s*\]\s*(?:line\s*)?(\d+)\s*[:.)]\s*(.+)$/i.exec(row), s = m && slots.find(x => x.id === m[1].toUpperCase()), l = s?.lines[+m[2] - 1]; if (l && !l.fixed) out.push({ id: s.id, row: +m[2] - 1, text: clean(m[3]) }); } return out; }

const LITTLE = /^(?:the|an?|of|to|and|at|in|on|with|for|from|by|as|is|are|was|were|be|been|my|your|his|its|our|their|than|or|but|if|so)$/i, OWN = /^(?:mail|box|room|door|light|phone|line|side|time|book|case|work|town|house|way|road|top|shop|yard|m)$/i;   // half a word that has weight of its own: voicemail, shoebox, a.m.
/** three blind critics stumbled over just these lines */
function heavyOn(p, notes, text) {
  const spb = 60 / p.bpm, heads = []; for (const n of notes) if (n.w && n.w !== '~') heads.push({ l: n.l * spb }); else if (n.w === '~' && heads.length) heads.at(-1).l += n.l * spb; const syl = spoken(text).filter(x => x.w !== '~'); if (syl.length !== heads.length) return '';
  const word = k => { let a = k, b = k; while (a && syl[a - 1].join) a--; while (syl[b]?.join) b++; return [a, b]; }, say = s => s.w.replace(/[^\p{L}\p{N}']+/gu, ''); let best = null;
  syl.forEach((s, k) => { const [a, b] = word(k), { l } = heads[k]; if (l < 0.6 || k === syl.length - 1 && a === b) return; const little = a === b && LITTLE.test(say(s)) && dwells(heads.map(h => h.l), k), main = a < b && syl.slice(a, b + 1).findIndex(x => x.heavy === 2) + a, ending = a < b && main >= a && main !== k && s.heavy !== 1 && !OWN.test(say(s)) && l > heads[main].l * 1.9; if ((little || ending) && (!best || l > best.l)) best = { l, text: little ? `"${say(s)}" is held, a word that says nothing` : `"${syl.slice(a, b + 1).map((x, i) => a + i === k ? say(x).toUpperCase() : say(x)).join('-')}" is held on the wrong syllable` }; });
  return best?.text || '';
}
export function faults(p, slots, texts, { sentence = '', title = '' } = {}) {
  const out = [], own = plain(sentence), where = new Map(); for (const s of slots) if (s.role !== 'last' && s.role !== 'tag') (texts.get(s.id) || []).forEach((t, i) => { const k = plain(t); if (k && !where.has(k)) where.set(k, [s.id, i]); });
  for (const s of slots) { const l = texts.get(s.id) || []; l.forEach((text, row) => {
    const at = s.lines[row]; if (!text || !at || at.fixed) return; const why = [], f = fit(p, at.line, text), off = f.m - at.n, w = WORNRE.exec(text), words = plain(text).split(' '), end = last(text); let rhyme = null;
    if (Math.abs(off) > 1) why.push(`${Math.abs(off)} syllables too ${off > 0 ? 'many' : 'few'}`); if (f.full) why.push('too fast to sing'); if (f.lean.length) why.push(`the beat falls on ${f.lean.slice(0, 2).map(x => `"${x}"`).join(' and ')}`); if (w && !own.includes(plain(w[0]))) why.push(`"${w[0]}" has been sung too often`); if (words.filter(x => EMPTY.test(x)).length > 0 && s.role !== 'hook') why.push('a filler word');
    const heads = f.notes.filter(n => n.w && n.w !== '~'), syl = spoken(text).filter(x => x.w !== '~'), long = heads.findIndex((n, i) => i === heads.length - 1 && n.l * 60 / p.bpm > 0.9 && syl[i]?.heavy !== 0 && /^(?:IH|UH)$/.test(vowelOf(text))); if (long >= 0) why.push(`"${end}" is hard to hold on a long note`);
    const weak = heavyOn(p, f.notes, text); if (weak) why.push(weak); if (/\s(?:the|an?|my|your|our|their|of|and)$/i.test(bare(text).replace(/[^\p{L}\p{N}]+$/u, ''))) why.push('breaks off in the middle of the sentence');
    const c = s.scheme[row], mates = c === 'x' ? [] : [...s.scheme].map((x, i) => x === c && i < row ? i : -1).filter(i => i >= 0 && l[i]); if (mates.length) { const m = last(l[mates[0]]); rhyme = m; if (m === end) why.push(`"${end}" rhymes with itself`); else if (!sounds(l[mates[0]], text)) why.push(`does not rhyme with "${m}"`); else if (EASY.some(x => x.includes(m) && x.includes(end))) why.push(`"${m}" and "${end}" is a worn rhyme`); }
    const first = where.get(plain(text)); if (s.role !== 'last' && s.role !== 'tag' && first && (first[0] !== s.id || first[1] !== row) && s.role !== 'hook') why.push('was sung already'); if (why.length) out.push({ id: s.id, row, text, why, ...(rhyme ? { rhyme } : {}) });
  }); }
  const h = slots.find(s => s.role === 'hook'), l = h && texts.get(h.id); if (title && l?.[0] && titleRow(l, title) < 0) { const why = `the title "${title}" is not in the hook`, x = out.find(b => b.id === h.id && b.row === 0); if (x) x.why.push(why); else if (!h.lines[0].fixed) out.push({ id: h.id, row: 0, text: l[0], why: [why] }); }
  return out;
}
const tail = s => rhymeOf(s).replace('+', '').toUpperCase().replace(/(N)[TD](?=[SZ])/, '$1');
/** a rhyme, or near enough for a singer: the same vowel, and an end that is the same or of the same kind */
export function sounds(a, b) {
  const x = tail(a), y = tail(b), e = last(a), f = last(b); if (!x || !y || x === y || x[0] === '~' || y[0] === '~') return true; const coda = w => /[aeiouy]+[^aeiouy]*$/.exec(w)?.[0] || ''; if (coda(e).length > 1 && coda(e) === coda(f) && !/^(?:e[drsn]?|es|ing?|ings|er[sd]?)$/.test(coda(e))) return true;   // Saturday / holiday: the last syllable, whatever is leaned on
  const cut = k => /^([A-Z]{2})(.*)$/.exec(k) || [k, k, ''], [, v, r] = cut(x), [, w, q] = cut(y), kind = c => c.replace(/TH|DH/g, 's').replace(/NG|M|N/g, 'n').replace(/CH|SH|JH|[PTKBDG]/g, 't').replace(/[FVSZ]/g, 's').replace(/[LR]/g, 'l'), near = [['AH', 'AA'], ['IH', 'IY'], ['EH', 'EY'], ['AO', 'OW'], ['AO', 'AA'], ['UH', 'UW'], ['EH', 'AE']], one = c => /^[a-z]?$/.test(kind(c));
  return (v === w && ((one(r) && one(q)) || kind(r) === kind(q) || !r || !q || kind(r).startsWith(kind(q)) || kind(q).startsWith(kind(r)))) || (r === q && r !== '' && near.some(n => n.includes(v) && n.includes(w)));
}
export function titleRow(lines, title) { const t = plain(title); return t ? lines.findIndex(l => plain(l).includes(t)) : -1; }
