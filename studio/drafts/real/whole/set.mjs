// The third batch as a set: what no single song shows and ten in a row do. One line for a hook: style, mode, tempo, where it begins, where its highest note is, range, how much it says, what it is.
export const SET = [
  ['rnb', 'minor', 64, 'upbeat', 3, 'middle', 'usual', 'a question of three bars, and one long answer that takes the other five'],
  ['rnb', 'minor', 71, 'rest', 'twice', 'small', 'talks', 'spoken quickly and close together, the way one tells somebody something at a door; hardly a leap'],
  ['rnb', 'major', 68, 'one', 2, 'wide', 'usual', 'everything is said at once at the top, the rest of the hook is the way down and the regret'],
  ['rnb', 'minor', 58, 'rest', 8, 'middle', 'little', 'about one note a bar; the last note is the highest and the only one that stays'],
  ['rnb', 'major', 84, 'upbeat', 5, 'middle', 'usual', 'the end of every line hangs over into the next bar'],
  ['rnb', 'minor', 76, 'one', 'none', 'small', 'usual', 'a circle of four notes that never opens, with chords that change its meaning'],
  ['trap', 'minor', 138, 'rest', 2, 'middle', 'little', 'two notes and a long nothing; dark, sung in half time'],
  ['trap', 'minor', 146, 'upbeat', 'twice', 'small', 'talks', 'a run of short words over the bar line, always landing on the same low note'],
  ['trap', 'minor', 132, 'one', 5, 'wide', 'usual', 'a cry in the middle, calm before and after'],
  ['trap', 'major', 141, 'rest', 3, 'middle', 'usual', 'bright and tired at once; every second line is the first one with its end cut off'],
  ['trap', 'minor', 150, 'upbeat', 8, 'middle', 'usual', 'climbs by one step a line, without a leap, and arrives on the very last word'],
  ['trap', 'minor', 126, 'one', 'none', 'small', 'talks', 'a lullaby in the wrong place: rocks between neighbours'],
  ['lofi', 'major', 74, 'rest', 3, 'small', 'usual', 'like humming while washing up; the second half is the first one a little lazier'],
  ['lofi', 'minor', 82, 'upbeat', 2, 'middle', 'usual', 'begins in the middle of a sentence'],
  ['lofi', 'major', 69, 'one', 8, 'middle', 'little', 'long notes that lean on the chord and give way, one after the other'],
  ['lofi', 'minor', 88, 'rest', 'twice', 'wide', 'usual', 'a low line and a high one take turns, as if two people sang'],
  ['lofi', 'major', 78, 'upbeat', 5, 'middle', 'talks', 'cheerful chatter that stops dead once'],
  ['lofi', 'minor', 65, 'one', 'none', 'small', 'little', 'three notes, always the same three, each time in another order'],
  ['pop', 'major', 72, 'upbeat', 'twice', 'middle', 'usual', 'an old photograph: a tune like a slow waltz told in four'],
  ['ballad', 'minor', 63, 'rest', 5, 'wide', 'usual', 'the verse of a letter read aloud; the voice breaks in the middle'],
  ['folk', 'major', 88, 'upbeat', 3, 'middle', 'usual', 'a song for walking home, four short lines that rhyme two and two'],
  ['ballad', 'major', 66, 'one', 8, 'small', 'little', 'one voice in a room; hardly louder than speaking'],
  ['pop', 'minor', 96, 'rest', 2, 'middle', 'talks', 'remembers a summer too fast and has to breathe'],
  ['ballad', 'major', 78, 'upbeat', 'none', 'middle', 'usual', 'goes round like a music box and could go on for ever'],
  // the fourth batch: hip-hop. No summit in bar 7, none of the rules that cost most (small range, few notes)
  ['trap', 'minor', 134, 'upbeat', 5, 'middle', 'usual', 'a promise made to oneself in a parked car at night; the second half takes the gesture of the first and turns it over'],
  ['trap', 'minor', 144, 'rest', 3, 'wide', 'usual', 'an old voice message played again: every thought begins high and lands somewhere softer than the one before'],
  ['trap', 'major', 128, 'upbeat', 2, 'middle', 'usual', 'warm; remembers the street one grew up in, and is sung, hardly rapped'],
  ['trap', 'minor', 139, 'one', 6, 'middle', 'usual', 'two lines ask and two answer, long notes against the running hats'],
  ['trap', 'minor', 148, 'upbeat', 'twice', 'middle', 'talks', 'a flow in groups of three over the four, and one line of it is sung out long'],
  ['boombap', 'minor', 88, 'upbeat', 5, 'middle', 'usual', 'the one line of an old soul singer that a producer would cut out and repeat, and what it says when it is let go on'],
  ['boombap', 'major', 92, 'rest', 3, 'middle', 'usual', 'a Sunday kitchen and the radio of ones parents; smiling and a little sad'],
  ['boombap', 'minor', 84, 'one', 6, 'middle', 'usual', 'a letter to a friend one lost sight of; the line leans back behind the beat'],
  ['boombap', 'minor', 96, 'upbeat', 2, 'wide', 'usual', 'a stairwell late at night: a call, and an echo that changes its last word'],
  ['boombap', 'major', 86, 'upbeat', 'twice', 'middle', 'talks', 'a long story told with a grin, and one plain line at the end of it'],
];
const WORDS = {
  upbeat: 'begins with an upbeat: the first notes stand at the end of bar 8 (the hook goes round, so there they lead back into bar 1), and bar 1 goes on from them', rest: 'bar 1 begins with a rest of at least half a beat', one: 'begins on the first beat',
  twice: 'the highest note comes exactly twice, in two different bars', none: 'no summit: the highest note is nothing special, it comes three times or more', small: 'the whole tune within a sixth (9 semitones)', middle: 'a range of about an octave (10 to 14 semitones)', wide: 'a range of 16 semitones or more', little: '7 to 13 notes in eight bars', usual: '20 to 30 notes in eight bars', talks: '34 notes or more in eight bars' };
export const told = ([style, mode, bpm, start, peak, range, much, idea], i) => `${i + 1}. for ${style}, ${mode}, about ${bpm} beats a minute. Idea: ${idea}.\n   - ${WORDS[start]}\n   - ${WORDS[peak] || `the highest note comes once, in bar ${peak}`}\n   - ${WORDS[range]}\n   - ${WORDS[much]}`;
/** what a hook does not keep of its line; bars counted from 0 in the notes */
export function off([, , , start, peak, range, much], notes) {
  const out = [], top = Math.max(...notes.map(m => m.n)), high = notes.filter(m => m.n === top), bars = [...new Set(high.map(m => Math.floor(m.t / 4 + 1e-6) + 1))], wide = top - Math.min(...notes.map(m => m.n)), first = Math.min(...notes.map(m => m.t)), last = notes.at(-1);
  if (start === 'one' && first > 0.01) out.push('does not begin on the one'); if (start === 'rest' && first < 0.49) out.push('no rest at the beginning'); if (start === 'upbeat' && !(last.t >= 28 + 1.99 && last.t + last.l >= 31.7)) out.push('no upbeat at the end of bar 8');
  if (peak === 'twice' ? high.length !== 2 || bars.length !== 2 : peak === 'none' ? high.length < 3 : high.length !== 1 || bars[0] !== peak) out.push(`highest note ${high.length} times, in bar ${bars.join(' and ')}, wanted ${peak}`);
  if (range === 'small' ? wide > 9 : range === 'wide' ? wide < 16 : wide < 9 || wide > 15) out.push(`range ${wide}, wanted ${range}`); if (much === 'little' ? notes.length > 14 : much === 'talks' ? notes.length < 33 : notes.length < 17 || notes.length > 33) out.push(`${notes.length} notes, wanted ${much}`); return out;
}
