import { pick } from './dice.js';

const STEPS = { minor: { i: 0, ii: 2, III: 3, iv: 5, IV: 5, v: 7, V: 7, VI: 8, VII: 10 }, major: { I: 0, ii: 2, II: 2, iii: 4, III: 4, IV: 5, iv: 5, V: 7, vi: 9, VI: 9, VII: 10 } };
const NAMES = { flat: ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'], sharp: ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] }, FLAT = new Set(['F minor', 'F major', 'Eb major', 'Ab major', 'C minor', 'D minor', 'G minor', 'Bb minor']), HOME = { minor: { F: 5, A: 9, C: 0, D: 2, 'F#': 6, G: 7, E: 4, Bb: 10 }, major: { F: 5, Eb: 3, Ab: 8, D: 2, G: 7, C: 0 } };

const MINOR = {
  hook: ['i VI III VII', 'i VI iv V', 'i iv VI V', 'VI VII i i', 'i VII VI V', 'i VII VI VII', 'VI VII v i', 'iv VI i V', 'i III VII iv', 'i v VI iv', 'i i VI VII', 'i i iv V', 'VI i VII VII', 'iv VII III VI', 'i VI VII V', 'VI iv i V', 'i III VI V', 'i i VI V', 'VI v iv V', 'i iv i V', 'III VII i VI', 'i VI i V', 'iv i VI V', 'VI III VII i', 'i v iv V'],
  close: ['iv V', 'VI V', 'VI VII', 'iv VII', 'VII V'], verse: ['iv i VI V', 'VI iv i V', 'VI VII i V', 'iv VI i V', 'VI i iv V', 'III VII iv V', 'i iv VI V', 'i VI iv V', 'VI III iv V', 'iv iv VI V'], pre: ['VI VII i V', 'iv VI VII V', 'VI VI VII V', 'iv iv V V', 'VI VII iv V', 'iv v VI V', 'iv i VI V', 'VI iv VII V'],
  bridge: ['VI VI III III iv iv V V', 'III VII VI VI III VII V V', 'iv iv III III VI VI V V', 'VI VII III i VI VII iv V', 'III VII iv i III VII VI V', 'iv VII III VI iv VII V V', 'VI III VII iv VI III iv V', 'iv iv i i VI VI V V'], end: ['iv V', 'VI V', 'VI VII'], home: 'i',
};
const MAJOR = {
  hook: ['I V vi IV', 'I iii IV V', 'vi IV I V', 'IV V iii vi', 'I vi IV V', 'IV I V vi', 'vi V IV V', 'I IV vi V', 'IV V vi I', 'ii IV I V', 'vi iii IV I', 'I ii IV V', 'IV iii ii V', 'ii V iii vi', 'I iii vi IV', 'IV vi I V', 'vi IV ii V', 'I V IV IV', 'IV I ii V', 'I IV ii V'],
  close: ['IV V', 'ii V', 'I V', 'vi V'], verse: ['vi IV I V', 'ii vi IV V', 'IV I ii V', 'vi I ii V', 'I IV ii V', 'IV iii ii V', 'ii I IV V', 'I vi ii V', 'vi ii IV V'], pre: ['ii iii IV V', 'IV V vi V', 'ii IV V V', 'IV iii ii V', 'vi iii IV V', 'ii ii V V', 'IV iii IV V', 'ii vi IV V'],
  bridge: ['vi vi iii iii IV IV V V', 'IV I ii vi IV I ii V', 'vi V IV I vi V ii V', 'ii iii IV I ii iii IV V', 'vi iii IV I ii iii IV V', 'IV IV vi vi ii ii V V', 'iii vi ii V iii vi IV V'], end: ['IV V', 'ii V', 'I V'], home: 'I',
};
const COLOUR = [{}, { i: 'm7', ii: 'm7', iii: 'm7', iv: 'm7', v: 'm7', vi: 'm7', I: 'maj7', III: 'maj7', IV: 'maj7', VI: 'maj7', V: '7' }, { i: 'm9', ii: 'm9', iii: 'm7', iv: 'm9', v: 'm7', vi: 'm9', I: 'maj7', III: 'maj7', IV: 'maj9', VI: 'maj9', V: '9' }];

/** chords by degree as names in the key a style is written in: how rich they are (0 plain, 1 sevenths, 2 ninths) belongs to the style */
export function rowsOf(roll, key, { rich = 0, minorFive = false } = {}) {
  const [tonic, mode] = key.split(' '), B = mode === 'minor' ? MINOR : MAJOR, spell = NAMES[FLAT.has(key) ? 'flat' : 'sharp'], five = minorFive ? 'v' : 'V';
  const name = (d, kind) => { const deg = d === 'V' ? five : d, root = spell[(HOME[mode][tonic] + STEPS[mode][deg]) % 12], small = deg === deg.toLowerCase(), more = COLOUR[rich][deg]; return `${root}${kind ?? (mode === 'minor' && deg === 'V' ? '7' : more ?? (small ? 'm' : ''))}`; }, row = text => text.split(' ').map(d => name(d)).join(' | '), twice = text => row(text.split(' ').flatMap(d => [d, d]).join(' '));
  const four = pick(roll, B.hook), head = four.split(' '), eight = [...head, ...head.slice(0, 2), ...(roll() < 0.72 ? pick(roll, B.close.filter(c => c !== head.slice(2).join(' '))).split(' ') : head.slice(2))], other = l => pick(roll, l.filter(x => x.split(' ')[0] !== head[0]).length ? l.filter(x => x.split(' ')[0] !== head[0]) : l), verse = other(B.verse), pre = pick(roll, B.pre.filter(x => x !== verse)), bridge = other(B.bridge), sus = roll() < 0.4 && !minorFive;
  const open = text => sus ? text.replace(/([A-G][#b]?)(7|9)? \| \1(7|9)?$/, (_, r) => `${r}7sus4 | ${r}7`) : text, before = pick(roll, B.end).split(' ').map(d => name(d)).join(' ');
  return { chords: row(eight.join(' ')), verse: open(twice(verse)), pre: row(pre), bridge: open(row(bridge)), end: `${before} | ${name(B.home)}`, degrees: eight.join(' ') };
}
export const RICH = { trap: 0, pop: 0, lofi: 1, house: 1, rnb: 2, boombap: 1, drill: 0, afro: 1, reggaeton: 0, poppunk: 0, ballad: 1, synthwave: 0, dnb: 1, disco: 1, amapiano: 1, folk: 0 };
