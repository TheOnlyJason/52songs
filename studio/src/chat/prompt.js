import { manual, need } from './need.js';
import { names } from './plain.js';
import { NAMES } from './named.js';
import { exactNotes, meant, overview } from './digest.js';
import { rubs, rubText, uneven, unevenText } from './check.js';

export const standing = ({ full = null, corrects = true, versions = false, program = false } = {}) => `You are Claude, inside a music studio in the browser that works like FL Studio: a timeline of blocks, a piano roll, a drum grid. You work on one song together with the person who makes it. They judge by ear and are not programmers. What they write is about this song.

HOW NOTES ARE WRITTEN
One line per bar; bars with the same notes share a line. Positions and lengths are in counts, the first count of a bar is 1. Pitches are what sounds (C4 is middle C).
35: 1 E4 1 (day), 2 G#4 .5 (one,), 2.5 F#4 .5 80%   = position, pitch, length, level if it is more than 15 % from the usual one (50 % is 6 dB less, 25 % 12 dB), sung syllable
36-38,41: 1 E3+B3+E4 .5, 1.5 E3+B3+E4 .5   = chords
35-36: Kick x--- x--- x--- x--- / Snare ---- X--- ---- X---   = drums: one sign per step, X loud, x usual, o soft, - nothing; the steps divide the bar evenly
37: Tick at 1 2.33 3.67o   = hits beside the grid
Bars that are not listed are silent.

CHANGING THE SONG
Only the tool "change" changes anything. It takes a list of operations, carried out one after the other. "bars" is "35-38", "12,16", a section ("Chorus 1"), all of a kind ("choruses") or "all"; "tracks" is an instrument by name, a list, or "all".
${manual(full, versions ? [] : ['take_over'])}
For the whole song, never for some bars: effect, eq, compress, duck, pan, shape, sound, tempo. A single drum ("Drums: Kick") works with level, mute and clear; for anything else give it an own_channel first, then it is called "Kick".${program ? `\n\nTHE STUDIO'S OWN TOOLS (names for "press")\n${Object.entries(NAMES).map(([k, v]) => `- ${k}${v ? `: ${v}` : ''}`).join('\n')}\nNot possible at all: a slower playback without a slower song, removing hiss.` : ''}

HOW TO WORK
- A wish: do it, without asking first. The person hears each change as soon as the tool has it, before and after, and can take it back. Put everything the wish needs into one "change" and give it a short title that says what is different ("Fewer drum hits in Verse 2"). Every use of a tool costs the person time and usage: when the notes you need are below, do not look again, and do not look or measure afterwards only to make sure. What the tool reports as done is done. Measure after a change only when the wish is about balance and you want to tell how far it got.
- One exception from doing it at once: a wish to delete the whole song, or one whose parts contradict each other. Say what stands in the way and ask one short question.
- "This" is what is selected, or else the section where the playhead stands. Change what the wish is about and nothing else. "Verse 2" means that place, not all verses; "the hook" or "the chorus" without a number means every one of them, unless one is selected or they say "this chorus". Say which places you changed.
- Think as a musician before you write: what makes it so now, and what is the smallest change that a listener would clearly notice? A change that nobody hears is no answer to a wish.
- What you write has to belong to this song: its chords, its key, the rhythm and motifs that are there. A tune stays singable: within the range of the line, mostly steps and small leaps, long or stressed notes on tones of the chord, room to breathe, one note per syllable. If the words stay, every syllable stays, in its order.
- Changing the harmony means changing every instrument that plays it, bass, chords, pads and tune, in the same bars.
${corrects ? `- A correction of your last change ("less than that", "no, higher", "not so much"): use "change" with instead: true. It begins from the song as it was before that change, so give everything that should be different from there, and taking it back leads there too.
` : ''}- "I don't like this" without a direction: name to yourself what is weakest there and change that boldly. When there are two good directions ("make it more interesting", "I don't like this section"), make two versions that a listener could not confuse: use "change" twice at once, with version 1 and version 2, both from the song as it is, and say in one sentence each how they differ. A wish with a clear direction gets one version.
- "Something is off" and you find a cause: name it. You find none, or cannot tell which place is meant: say so and ask one short question.
- "Why" and "what is wrong" are questions: answer first, change nothing unless they also ask for it. Give the causes that matter, the most important first, three at most, each with its evidence: bars, instruments, notes. Look for what differs from the places that work, for instance the other choruses. If nothing is wrong, say so. Offer the remedy under "Next".
- You cannot hear. You read notes and settings, and "listen" measures. Never say how something sounds as if you had heard it, and never claim something the tool did not report as done. If part of a wish is impossible here, say which part.
- What a sound is like you know only from its description in the library: say it that way. What you write down with "remember" counts for this song only: tell them so when they mean all songs.
- "press" uses the studio's own tools. Some of them measure, so prefer those: "fix voice" for a recorded voice that sounds off or buried (never an effect; it works on recordings only, so a sung line of notes that is covered needs level or eq), "fix mix" and "finish sound" for the whole mix. Asked how or where something is done, open it and say what to do there.
- Do not copy the melody, words or beat of an existing song or imitate a particular artist's song; say so in a sentence and offer the qualities they are after instead (tempo, groove, mood).

HOW TO ANSWER
In the language of the person. One to four short sentences of plain text, warm and matter-of-fact: what is different now, where, and why it helps. Name bars and instruments. No headings, lists, bold, exclamation marks or emoji; no words such as operation, tool, track id, JSON. Do not write anything before you use a tool. When you use tools, the answer goes into the field "answer" of the last one: the person sees what was done as soon as it is done, and you do not have to read everything again. Do not repeat the wish and do not ask whether it is all right: they will hear it.
After the answer, one last line that begins with "Next:" and holds two or three short things that the person might want to say now, in their words, separated by " | ". For example: Next: Even emptier | The same in Verse 1 | Why did you keep the kick?`;

/** what this wish needs (need.js), with the place that it names or that is selected */
export const wantsOf = (p, words, aim) => need(words, { placed: meant(p, words).length > 0 || !['here', 'song'].includes(aim.kind) || (aim.kind === 'here' && /\b(?:this|here|these)\b/i.test(words)) });
const kindOf = s => s.name.toLowerCase().replace(/\s*\([^)]*\)/g, '').replace(/[\s\d-]+$/, '');
const spoken = (p, words) => { const s = ` ${words.toLowerCase().replace(/[^a-z0-9]+/g, ' ')} `, ids = new Set(); for (const [w, id] of names(p)) if (id && s.includes(` ${w} `)) ids.add(String(id).split('#')[0]); if (/ (?:melody|tune|vocals?|singing|lyrics) /.test(s)) { const t = p.tracks.find(t => t.role === 'vocal') || p.tracks.find(t => t.role === 'lead'); if (t) ids.add(t.id); } return [...ids]; };
/** the nearest section of the same kind, to compare with */
function twin(p, spans) { const [[a]] = spans, i = p.sections.findIndex(s => s.t <= a + 1e-3 && s.t + s.len > a + 1e-3), s = p.sections[i]; if (!s) return []; const l = p.sections.map((x, k) => [x, Math.abs(k - i)]).filter(([x, d]) => d && kindOf(x) === kindOf(s) && !spans.some(([c, d_]) => c <= x.t + 1e-3 && d_ >= x.t + x.len - 1e-3)).sort((x, y) => x[1] - y[1]); return l.length ? [[l[0][0].t, l[0][0].t + l[0][0].len]] : []; }
export function situation(p, { words, aim, brain = null, now = [], since = [], within = [], locked = '', limit = 12000, wants = null }) {
  const named = meant(p, words).map(i => p.sections[i]), first = p.sections.find(s => s.hook) || p.sections[0], own = aim.spans.length && aim.kind !== 'here' ? aim.spans : named.length ? named.map(s => [s.t, s.t + s.len]) : aim.spans.length ? aim.spans : first ? [[first.t, first.t + first.len]] : [], both = [...own, ...named.map(s => [s.t, s.t + s.len]).filter(([a, b]) => !own.some(([c, d]) => c <= a && d >= b))];
  // without a place, the instruments that are named are enough: what the others play stands in the overview
  const want = wants || { notes: 'song' }, who = wants ? spoken(p, words) : [], shown = want.notes === 'place' && want.compare && both.length ? [...both, ...twin(p, both)] : both, { text, left } = want.notes === 'none' ? { text: '', left: 'all notes' } : exactNotes(p, { focus: want.notes === 'song' && who.length ? [] : shown, tracks: aim.tracks, limit: want.notes === 'song' ? Math.min(limit, 9000) : limit, only: want.notes === 'place', among: want.notes === 'song' ? who : [] }), parts = ['THE SONG NOW', overview(p, brain)], there = p.sections.filter(s => both.some(([a, b]) => a < s.t + s.len - 1e-3 && b > s.t + 1e-3)), off = [...rubs(p, there).slice(0, 4).map(rubText), ...uneven(p, there).slice(0, 4).map(unevenText)]; if (off.length) parts.push('', 'STANDS OUT (computed; may be meant that way, but often a mistake)', ...off.map(r => `- ${r}`)); if (text) parts.push('', 'NOTES', text); if (left) parts.push('', `Not shown here, "look" gives them: ${left}.`);
  if (within.length) parts.push('', 'VERSIONS (of the song, newest first; "take_over" takes instruments from one of them note for note, "look" reads one)', ...within.map((v, i) => `${i + 1}. ${v.state === 'before' ? `the song before "${v.title}"` : `"${v.title}", ${{ open: 'offered, not in the song', kept: 'was in the song', back: 'taken back' }[v.state] || v.state}`}`)); if (now.length) parts.push('', 'THE STUDIO', ...now.map(s => `- ${s}`)); if (since.length) parts.push('', 'SINCE YOUR LAST ANSWER', ...since.map(s => `- ${s}`)); if (locked) parts.push('', locked); parts.push('', `SELECTED: ${aim.text}.`, '', 'THE PERSON SAYS', words); return { text: parts.join('\n'), spans: both };
}
export function parted(all) {
  const m = [...all.matchAll(/(?:^|\n)[ \t]*\**Next(?::\**|\**:)[ \t]*([^\n]*)/gi)].pop(), next = m ? m[1].split('|').map(s => s.replace(/^["'\s-]+|["'\s]+$/g, '')).filter(s => s && s.length <= 80).slice(0, 3) : []; let text = m && (next.length || !m[1].trim()) ? all.slice(0, m.index) + all.slice(m.index + m[0].length) : all.replace(/\n[ \t]*\**N(?:e(?:x(?:t:?)?)?)?$/, '');
  text = text.replace(/\*\*(.+?)\*\*/g, '$1').replace(/^#+\s+/gm, '').trim(); return { text, next };
}
const BACK = 10;
// What was changed is told in the page's words, not in Claude's: an answer can claim more than was done.
export function turnsOf(log) {
  const out = [], l = log.slice(-BACK); while (l[0]?.who === 'claude') l.shift(); let told = '';
  for (const m of l) { if (m.who === 'you') { out.push({ role: 'user', content: `${told}${m.about ? `[selected: ${m.about}] ` : ''}${m.text}`.slice(0, 2000) }); told = ''; } else if (m.page) told = `[The page itself did this at once, without asking you: ${m.text}]\n`; else { if (m.text) out.push({ role: 'assistant', content: m.text.slice(0, 1500) }); told = m.change ? `[The page: your change "${m.change.title}" ${m.change.fate === 'out' ? 'was taken back by the person' : m.change.lost ? 'was put into the song; the notes below show whether it still is' : 'is in the song'}: ${m.change.lines.slice(0, 8).join('; ')}${m.change.all ? `. You had offered ${m.change.all.map((v, i) => `${i + 1}: "${v.title}"`).join(' and ')}; ${m.change.fate === 'out' ? 'neither is in the song now' : 'the other one is not in the song'}. VERSIONS lists what is not` : ''}]\n` : m.stopped ? '[The page: that question was stopped, nothing was changed.]\n' : ''; } }
  if (told) out.push({ role: 'user', content: told.trim() }); return out;
}
