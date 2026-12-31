export const meta = {
  name: 'best-chorus',
  description: 'Find the best chorus: 12 writers, blind judges, mending, a final jury',
  phases: [
    { title: 'Write', detail: '12 writers, each from another starting point, 4 choruses each' },
    { title: 'Cull', detail: 'two decks, three blind judges each, with our best songs hidden among them' },
    { title: 'Mend', detail: 'the 8 best, each in a careful and a bold version' },
    { title: 'Final', detail: 'five judges and one who hunts for resemblance to known songs' },
  ],
}
const DIR = args.dir, CHECK = args.check, ANCHORS = args.anchors
const HOOK = { type: 'object', properties: { title: { type: 'string' }, key: { type: 'string' }, bpm: { type: 'number' }, chords: { type: 'string' }, hook: { type: 'string' }, idea: { type: 'string' }, words: { type: 'string' } }, required: ['title', 'key', 'bpm', 'chords', 'hook', 'idea', 'words'] }
const HOOKS = { type: 'object', properties: { hooks: { type: 'array', items: HOOK } }, required: ['hooks'] }
const MARKS = { type: 'object', properties: { tunes: { type: 'array', items: { type: 'object', properties: { n: { type: 'number' }, hum: { type: 'number' }, chill: { type: 'number' }, weak: { type: 'string' }, strong: { type: 'string' }, like: { type: ['string', 'null'] } }, required: ['n', 'hum', 'chill', 'weak', 'strong', 'like'] } }, best: { type: 'array', items: { type: 'number' } }, general: { type: 'string' } }, required: ['tunes', 'best', 'general'] }

const FORM = `Form of a chorus: "chords" and "hook" are eight bars each, separated by " | ", in 4/4. Tune: pitch:beats, for example "E4:.5 A4:1.5 C5:.5 B4:.5 A4:1"; "-:1" is a rest; every bar adds up to exactly 4. Pitches A3 to G5, a range of 9 to 16 semitones, one voice. Chords: one, two or four in a bar, such as Am7, Fmaj7, C/E, G7sus4, Dm9, Bbm6, E7. "key" like "F major". The chorus goes round: after bar 8 comes bar 1, and a run-up to bar 1 stands at the end of bar 8.
Check: write your choruses as a JSON list of {title, key, bpm, chords, hook} into a file and run \`node ${CHECK} FILE\`. Mend what is really wrong (beats, chords it cannot read, a note that rubs by accident); a note you want against the chord may stay. Too close to an existing tune: throw it away.`
const KNOWN = `What we know from some 300 choruses that blind judges sang. The ones they would build a song on have:
- one small gesture of three to six notes with a rhythm of its own that you would know from the rhythm alone;
- a harmony that changes what the gesture MEANS: the same notes come back over another chord, or one note of the tune itself is a semitone paler or brighter, and that hurts or shines;
- a landing that matters more each time, a long note there, and silence after it;
- one place you wait for, prepared, in the second half, and after it nothing smaller: a conclusion only this tune could have, which answers the opening.
What gets thrown out: chord notes one after the other; one figure pushed up a step in every bar like an exercise; long notes joined by steps; the same bar three times unchanged; leaps between registers as if two people sang; bars 6 to 8 that run home by a formula; an idea that is clever and that nobody hums.`
const TASTE = `The person it is for sings their own words, loves slow, nostalgic songs, R&B, soul, sung hip-hop and pop ballads, and has asked for the best song there is, no less. Slow in feeling, 58 to 96 beats a minute.`
const ANGLES = [
  'One note of the tune comes back a semitone darker the second time, and it is the most important note of the line. The chord turns with it. Find where that hurts most.',
  'The voice holds on to one note, comes back to it at the end of every line, and only the chords beneath change what it says: hope, doubt, goodbye. The last time it lets go of it.',
  'A lazy limping walk downwards in three-three-two that springs back up at its end, like somebody smiling while telling something sad. Warm, soul, major with one sour-sweet chord.',
  'A question sung lower every time, until it is asked once out loud. What comes after that one outcry is the real hook: quiet, plain, final.',
  'Begin in the middle of a sentence: a few spoken notes before the bar line that tip into a long one. The spoken part must be a melody as well, not one note hammered.',
  'A slow waltz told in four beats: threes that drift across the bar line and come out right only at the end of the fourth bar. An old ballroom, an old photograph.',
  'Two people in one chorus: a line and its answer in the same voice, close together, a third or fourth apart. In the second half the answer comes first, and one understands who has left.',
  'A sigh of two notes that everything is made of. It is sung four times, over four chords, and is each time another feeling. A sixth or seventh opens once.',
  'The chorus does not begin at home: the first chord is the fourth or sixth step, the tune leans, and home is reached once, on the last word, and it costs something.',
  'Old soul: a five-note line with one blue or borrowed note, sung behind the beat, with a hole after it that the whole room fills. Gospel chords moving by step beneath.',
  'A lullaby an adult sings to themselves. Simple enough for a child, with one chord no child would expect. No note too many.',
  'First write ONE plain sentence somebody would really say at a door, late, that breaks the heart without a single big word. Then find the melody that this sentence already has when it is spoken slowly.',
]
phase('Write')
const wrote = await parallel(ANGLES.map((angle, i) => () => agent(`You are a songwriter. Write the best chorus of your life; then three more that nobody would take for versions of it. Everything original: never a tune that exists, in no part, also not turned a little.

${TASTE}

Your starting point, nobody else has it: ${angle}

${KNOWN}

Work like this: words first. For every chorus write a plain original title line and sing it until it has a melody; prosody makes the rhythm. Sing at least fifteen openings, keep the four you cannot get rid of. Sing each to its end over its chords, twice round, slowly. Then be your own harshest judge: would a stranger hum it in the shower tomorrow? If not, begin again; do not polish. Do not fulfil the starting point when the tune wants something better.

${FORM}
Your folder for files: ${DIR}/w${i + 1} (create it). Change nothing in /home/user/52songs and read nothing there except by running the check. Return the four choruses, the best first; "words" are the words you sang on it, "idea" one sentence.`, { label: `writer ${i + 1}`, phase: 'Write', schema: HOOKS, effort: 'high' })))
let all = wrote.flatMap((w, i) => (w?.hooks || []).slice(0, 4).map((h, k) => ({ ...h, id: `${i + 1}${'abcd'[k]}` })))
log(`${all.length} choruses written`)

const mix = (list, seed) => { const l = [...list]; let x = seed * 7919 + 17; for (let i = l.length - 1; i > 0; i--) { x = (x * 48271) % 2147483647; const j = x % (i + 1); [l[i], l[j]] = [l[j], l[i]] } return l }
const LENS = ['You are a listener with a long memory for songs: which one is still there an hour later, uninvited?', 'You are a singer: which one wants to be sung, where does it sit in the throat, where does the line break?', 'You are a producer who has heard ten thousand demos and stops most of them after eight bars.', 'You choose songs for a late-night list of slow, nostalgic music. One bad song and people leave.', 'You are a songwriter who has written well-known ballads and is jealous of very little.']
const sheet = list => list.map((h, i) => `=== ${i + 1} === ${h.key}, ${h.bpm} beats a minute\nchords: ${h.chords}\ntune:   ${h.hook}`).join('\n\n')
const judge = (deck, seed, lens, phase, label) => { const l = mix(deck, seed); return agent(`${lens} You judge choruses, eight bars each, written by different people. Tune: pitch:beats, "-" is a rest, bars are separated by "|"; each goes round, so notes at the end of bar 8 can lead into bar 1. Nobody can play them to you: sing every one in your head, in its tempo, over its chords, twice. Do not write a program, do not read any files.

For every tune: hum, 1 to 10: would you still hum it tomorrow? chill, 1 to 10: is there a moment that goes through you? Use the whole scale: 5 does its job and is gone, 8 you would build a career on, 10 is one of the great ones, 3 you throw away. Most are 4 to 6. No politeness, no equal marks out of comfort. weak: at most 25 words, what hurts most, with the bar. strong: at most 12 words. like: the title of an existing song it follows for four notes or more in rhythm and steps, only if you know it for certain, else null. Then best: the numbers of the five you would fight for, best first; and general: three sentences on what separates them from the rest.

${sheet(l)}`, { label, phase, schema: MARKS, effort: 'medium' }).then(v => v && { by: Object.fromEntries(v.tunes.filter(t => l[t.n - 1]).map(t => [l[t.n - 1].id, { ...t, rank: v.best.indexOf(t.n) }])), general: v.general }) }
const table = (deck, votes) => deck.map(h => { const m = votes.filter(Boolean).map(v => v.by[h.id]).filter(Boolean); const avg = k => m.reduce((a, x) => a + x[k], 0) / (m.length || 1); return { id: h.id, title: h.title, hum: avg('hum'), chill: avg('chill'), fought: m.reduce((a, x) => a + (x.rank >= 0 ? 5 - x.rank : 0), 0), marks: m.map(x => `${x.hum}/${x.chill}`).join(' '), weak: m.map(x => x.weak), strong: m.map(x => x.strong), like: m.map(x => x.like).filter(Boolean) } }).map(r => ({ ...r, score: r.hum + 0.6 * r.chill + 0.1 * r.fought })).sort((a, b) => b.score - a.score)

phase('Cull')
const decks = [0, 1].map(d => [...all.filter((_, i) => i % 2 === d), ...ANCHORS])
const culled = await parallel(decks.flatMap((deck, d) => [0, 1, 2].map(k => () => judge(deck, 10 * d + k + 1, LENS[k], 'Cull', `deck ${d + 1} judge ${k + 1}`))))
const tables = decks.map((deck, d) => { const t = table(deck, culled.slice(3 * d, 3 * d + 3)); const base = t.filter(r => ANCHORS.some(a => a.id === r.id)).reduce((a, r) => a + r.score, 0) / ANCHORS.length; return t.map(r => ({ ...r, above: r.score - base })) })
const ranked = tables.flat().filter(r => !ANCHORS.some(a => a.id === r.id) && !r.like.length).sort((a, b) => b.above - a.above), top = ranked.slice(0, 8)
log(`best after the cull: ${top.map(r => `${r.title} ${r.hum.toFixed(1)}`).join(', ')}; ${all.length - top.length} dropped`)

phase('Mend')
const mended = await parallel(top.map((r, i) => () => { const h = all.find(x => x.id === r.id); return agent(`You are the songwriter other songwriters call when a chorus is nearly great. This one was liked by blind judges, and is not yet unforgettable.

${TASTE}

"${h.title}", ${h.key}, ${h.bpm} beats a minute. ${h.idea}
words it was sung on: ${h.words}
chords: ${h.chords}
tune:   ${h.hook}
what holds it up: ${r.strong.join('; ')}
what hurts: ${r.weak.join(' // ')}

Make two versions, first the careful one, then the bold one.
Careful: keep the gesture, its rhythm and everything the judges praise note for note; change only what hurts, and as few notes as possible. A mended place must be a better idea, not a smoother one.
Bold: keep only the gesture. Ask what this tune really wants to say, find the one moment one waits for, and build the eight bars around it anew, chords too.
If a version is not better than the original when you sing them one after the other, start it again. Everything original.

${KNOWN}

${FORM}
Your folder for files: ${DIR}/m${i + 1} (create it). Change nothing in /home/user/52songs and read nothing there except by running the check. Return exactly two choruses, careful first.`, { label: `mend ${h.title}`, phase: 'Mend', schema: HOOKS, effort: 'high' }).then(v => (v?.hooks || []).slice(0, 2).map((x, k) => ({ ...x, id: `${r.id}-${k ? 'bold' : 'careful'}` }))) }))
const finalists = [...top.map(r => all.find(x => x.id === r.id)), ...mended.filter(Boolean).flat(), ...ANCHORS]
log(`${finalists.length} in the final, ${ANCHORS.length} of them our best songs so far`)

phase('Final')
const last = await parallel([...LENS.map((lens, k) => () => judge(finalists, 50 + k, lens, 'Final', `final judge ${k + 1}`)), () => agent(`You hunt for resemblance. Here are choruses that are meant to be original. For each one ask whether the tune (rhythm and steps together, in any key) follows an existing, known song for four notes or more in a way a listener would notice. Name only what you are sure of; say how many notes, and where. Do not read files.\n\n${sheet(finalists)}`, { label: 'resemblance', phase: 'Final', effort: 'high', schema: { type: 'object', properties: { found: { type: 'array', items: { type: 'object', properties: { n: { type: 'number' }, song: { type: 'string' }, where: { type: 'string' }, sure: { type: 'boolean' } }, required: ['n', 'song', 'where', 'sure'] } } }, required: ['found'] } })])
const votes = last.slice(0, 5), alike = (last[5]?.found || []).map(f => ({ ...f, id: finalists[f.n - 1]?.id }))
return { all, cull: tables.map(t => t.map(({ weak, strong, ...r }) => r)), finalists, final: table(finalists, votes), alike, general: votes.filter(Boolean).map(v => v.general), missing: { writers: wrote.filter(x => !x).length, cull: culled.filter(x => !x).length, mend: mended.filter(x => !x).length, final: votes.filter(x => !x).length, resemblance: !last[5] } }