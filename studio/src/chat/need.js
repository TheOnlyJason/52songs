import { HELP } from '../ops.js';

/** What a wish needs of the instructions and of the notes. Everything that is sent is read anew in every round and paid by the person. */
const SHORT = {
  effect: 'effect {tracks (or "mix"), fx: reverb | delay | chorus | distortion | lowpass | highpass | width | phaser | tremolo | bitcrusher | compressor ..., amount?: 0..100, remove?: true}: puts an effect on instruments. Reverb 15-35 is usual; more lowpass is darker. The amount takes the place of the one it has.',
  move: 'move {tracks, knob: "Delay: Amount", from: bar, to: bar, start: 0..100, end: 0..100}: a knob of the mixer turns over these bars.',
  group: 'group {name, tracks?, db?}: instruments under one fader. Its name stands for them everywhere.', fade: 'fade {tracks (or "mix"), from: bar, to: bar, start: 0..150, end: 0..150, stay?: true}: the volume glides, in per cent of the usual one. A fade out: end 0, stay true.',
  slide: 'slide {track, bars, kind: next | join | scoop | fall | bend | vibrato | straight, by?: semitones}: pitch slides within notes; join is how an 808 glides.',
  time_effect: 'time_effect {kind: stutter | roll | half_speed | tape_stop | backwards | scratch | gate | pump | silence | none, bars, tracks?, last?: counts}: changes the sound that is played there, no notes.',
  arrange: 'arrange {shape: short (verses and bridge cut down, one chorus less) | long | first (hook in place of the intro) | clip, seconds?}: another shape for the whole song; to end it on a certain section, cut by hand instead. Give it first and alone.', duck: 'duck {tracks, by: "Drums: Kick", db, ms}: they step back at every hit of that one drum: for a pump name the kick, never all drums. db 0 ends it.',
  own_channel: 'own_channel {drum}: makes one drum ("Drums: Kick") an instrument of its own.', colour: 'colour {tracks, to}: on the page only.', words: 'words {bars, text, track?}: new words on the notes that are sung there, in syl-la-bles.',
};
const TOPICS = {
  effect: /\b(?:reverb|echo|delay|distort\w*|dirt\w*|fuzz\w*|satur\w*|chorus effect|phas\w+|flang\w+|tremolo|wid\w+|stereo|lo-? ?fi|spac\w+|room|hall|wet|dry|filter\w*|telephone|radio|under ?water|muffl\w+|warm\w*|air\w*|punch\w*|fat\w*|effects?|fx|mono|crush\w*|retro|vintage|80s|90s|polish\w*|professional|club|festival|dream\w*|myster\w*|dark\w*|bright\w*|bigger|huge|thin|vibe|mood)\b/, move: /\b(?:knob|sweep\w*|filter\w*|automat\w*|build ?-?ups?|riser|over time|wobbl\w*|lfo|modulat\w*|slowly|gradual\w*)\b/, fade: /\b(?:fad\w+|swell\w*|build ?-?ups?|gradual\w*|slowly|die|dies|grow\w*|automat\w*|ending|outro)\b/,
  group: /\b(?:group\w*|bus|together|all the (?:drums|voices|synths|guitars))\b/, slide: /\b(?:slid\w+|glid\w+|bend\w*|808s?|portamento|vibrato|scoop\w*|pitch)\b/, time_effect: /\b(?:stutter\w*|tape|stops?|revers\w+|backwards|glitch\w*|half ?-?(?:time|speed)|scratch\w*|gate\w*|chop\w*|drop|transition|silence|pump\w*|surpris\w*)\b/,
  arrange: /\b(?:longer|shorter|structure|arrang\w*|(?:whole|full|complete|finished|entire) song|seconds|minutes?|tiktok|build a|make a song|into a song|sections?|parts|loop)\b/, duck: /\b(?:duck\w*|side ?-?chain\w*|pump\w*|room for|kick|808)\b/, own_channel: /\b(?:kick|snare|hats?|hi ?-?hats?|clap|toms?|crash|cymbals?|drums?)\b/, colour: /\bcolou?rs?\b/, words: /\b(?:words?|lyrics?|text|syllabl\w+|rhym\w+|(?:sung|vocal|new|first|last|next|opening) lines?|sing\w*|sung)\b/,
};
// Wishes about sound and level alone. One word about what is played, or how it feels, and the notes are needed.
const SETTINGS = /\b(?:loud\w*|quiet\w*|soft\w*|volume|level\w*|mute\w*|unmute\w*|solo|pan\w*|left|right|reverb|echo|delay|eq|compress\w*|distort\w*|wid\w+|stereo|filter\w*|muffl\w*|muddy|boomy|harsh|boxy|tinny|mix\w*|master\w*|balance\w*|effects?|dry|wet|gain|decibels?|db|bass-?heavy|treble|clip\w*|rename|call|export\w*|save|record\w*|metronome|grid|count-?in|open|colou?rs?|mp3|wav|stems?|tempo|bpm|buried|sits?)\b/;
const PLAYED = /\b(?:notes?|melod\w+|tunes?|chords?|harmon\w+|rhythm\w*|groov\w+|beat|patterns?|fills?|busy|busier|empt\w+|full\w*|simpl\w+|bor\w+|dull|interest\w+|catch\w+|sad\w*|happ\w+|myster\w*|moods?|feel\w*|vibe|like|why|wrong|off|differen\w+|better|worse|weird|hit\w*|drop|variation|vary|repet\w+|counter|motif|riff|arp\w*|solo for|lyrics?|words?|sing\w*|rhym\w+|ending|build|energy|exciting|transpos\w+|key|octave|minor|major|write|add|new|another|instead|follow\w*|play\w*|swing|human\w*|tight\w*|bars? \d+|weak\w*|good|bad|improve\w*|idea|surpris\w*|drums less|less drums|bigger|epic|movement|tension)\b/;
const COMPARED = /\b(?:why|dont like|empty|thin|lifeless|flat|compar\w+|differ\w+|like (?:the|in|verse|chorus|hook)|same as|other (?:verse|chorus|hook)|than|between|repet\w+|again|boring|bored|dull)\b/;

// What the studio itself does, beside notes and mixer: then its tool is explained in full.
const PROGRAM = /\b(?:how|where|show|open|find|record\w*|mic\w*|voice|vocals?|singing|sang|sung|take|takes|tun(?:e|ed|ing)|autotune|save|export|download|file|mp3|wav|stems?|midi|link|send|share|undo|undid|redo|back|version|original|changed|history|metronome|click|count-?in|grid|snap|loop|repeat|play|stop|zoom|mix|master\w*|loud as|spotify|clip\w*|video|tiktok|project|song called|help|button|other takes)\b/;

// Other versions of the song: what was before, what was offered and not taken.
const EARLIER = /\b(?:versions?|ideas?|(?:first|second|third|other|last|old|previous) one|before|earlier|previous\w*|old|older|original\w*|used to|back|again|keep the|had|liked|instead|yesterday|both|together|combin\w*|either|neither)\b/;

const WRONG = /\b(?:off|wrong|weird|sour|clash\w*|out of tune|mistake\w*|strange|ugly|bad note|not (?:right|working)|isnt working|doesnt (?:work|fit|sound right)|fix)\b/;

// what they made before matters where something new comes in, not where the snare is turned down
const CASTING = /\b(?:new|another|other|different|instead|replace|swap|add|warmer|older?|dust\w*|sounds?|instruments?|synths?|strings?|piano|guitar|choir|voices?|harp|organ|brass|trumpet|style|song like|boring|interesting|special|make me)\b/;
const LYRICS = /\b(?:about|lyrics?|words?|story|text|sings?|singing|line about|mean(?:s|ing)?|rhym\w+|title)\b/;
/** {full: operations explained in full, notes: 'none' | 'place' | 'song', compare, program: the studio itself is meant, light: only settings are meant, no music has to be written} */
export function need(words, { placed = false } = {}) {
  const s = ` ${String(words).toLowerCase().replace(/[’']/g, '').replace(/\s+/g, ' ')} `, full = new Set(Object.keys(TOPICS).filter(k => TOPICS[k].test(s))), light = SETTINGS.test(s) && !PLAYED.test(s);
  return { full, notes: light ? 'none' : placed ? 'place' : 'song', compare: COMPARED.test(s), light, program: PROGRAM.test(s), earlier: EARLIER.test(s), wrong: WRONG.test(s), lyrics: LYRICS.test(s), casting: CASTING.test(s) };
}
export const manual = (full = null, without = []) => Object.entries(HELP).filter(([k]) => !without.includes(k)).map(([k, h]) => `- ${full && SHORT[k] && !full.has(k) && SHORT[k].length < h.length ? SHORT[k] : h}`).join('\n');
/** operations that were sent in short: a mistake with one of them brings its full explanation */
export const cut = (name, full) => Boolean(full && SHORT[name] && !full.has(name) && HELP[name]);
