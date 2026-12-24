import { parseKey } from '../theory.js';
import { MORE } from './seeds-more.js';
import { LAST } from './seeds-last.js';
import { bars, below, comp, eight, text, walk, NONE, REST } from './voicing.js';

export const SEEDS = {
  trap: {
    pre: { bass: ['-:4', '-:4', 'r!:1.5 r:1.5 r:1', 'r!:1 -:3'], keys: ['c\':4', 'c\':4', '1\':.5 2\':.5 3:.5 2\':.5 1\':.5 2\':.5 3:.5 2\':.5', 'c:1 -:3'], pad: ['c\':4', 'c\':4', 'c:4', 'c:1 -:3'] },
    kit: { verse: { Kick: text(['X---------------', 'X---------x-----'], ['X---------x-----', 'X--x------x-----']), Hat: text(['x---x---x---x---', 'x---x---x---x-x-'], ['x-x-x-x-x-x-x-x-', 'x-x-x-x-x-xoxox-']), 'Open hat': NONE, Rim: text([NONE], ['-----------x----', NONE]) }, fill: { Hat: 'x-x-t-x-r-r-rrrr', Clap: '--------X--x-xXX', Kick: 'X-----x---------' }, build: { Clap: '--------x-------|--------x-----xX', Hat: 'x-x-x-x-r-r-t-t-|x-x-t-t---------', Rim: '---x--x---x-----|----------------' } },
    parts: [
      { name: '808', voice: 'sub808', role: 'bass', hook: ['r!:1.5 r:1 r^:1 n:.5', 'r!:.75 r:1.75 5:1 n:.5', 'r!:1.5 r:1 8:1 5:.5', 'r!:.75 r:1.25 r^:1 5:.5 n:.5'], verse: eight(['r!:3.5 -:.5'], ['r!:3 -:1', 'r:1.5 r:1.5 n:1']), low: 28, high: 40 },
      { name: 'Melody', voice: 'bell', role: 'lead', tune: true },
      { name: 'Keys', voice: 'real-grand-dark', role: 'keys', hook: ['1\':.5 3\':.5 2\':.5 3\':.5 1\':.5 3\':.5 2\':.5 3\':.5', '1\':.5 3\':.5 2\':.5 3\':1 2\':.5 3\':.5 2\':.5'], verse: eight(['c\':4'], ['c\':1.5 c\':2.5']), low: 55, high: 70, voices: 3 },
      { name: 'Dark choir', voice: 'padChoir', role: 'pad', hook: ['c:4'], verse: eight(REST, ['c\':4']), low: 53, high: 67, voices: 3 },
      { name: 'Answer', voice: 'real-clarinet', role: 'backing', answer: true },
      { name: 'Glass run', voice: 'real-celesta', role: 'keys', ornament: ['-:4', '-:4', '-:4', '-:3 1\':.25 2\':.25 3:.25 4:.25', '-:4', '-:4', '-:4', '-:2 4\':.25 3\':.25 2\':.25 1\':.25 2\':.25 3:.25 4:.5'], low: 72, high: 86, voices: 3 }],
    turns: [
      { chords: 'Fm | Db | Ab | Eb | Fm | Db | Ab | C', verse: 'Fm | Fm | Bbm | Bbm | Db | Db | C7 | C7',
        pre: { chords: 'Db | Eb | Db | C7', tune: bars('F4:.5 F4\':.5 F4:.5 Ab4:1 F4\':.5 Ab4:1', 'G4:.5 G4\':.5 G4:.5 Bb4:1 G4\':.5 Bb4:1', 'Ab4:.5 Ab4\':.5 Ab4:.5 Db5:1 C5\':.5 Db5:1', 'C5:1 Bb4:.5 C5:1 -:1.5'), again: { 2: 'G4:.5 G4\':.5 Bb4:1 C5\':.5 Bb4:1.5', 4: 'C5:1 Bb4:.5 C5:.5 -:.5 G4:.5 Bb4\':.5 C5:.5' } },
        hook: bars('F5!:2 C5:.5 Eb5\':.5 C5:1', 'Ab4:3 -:1', 'Eb5!:2 C5:.5 Eb5\':.5 C5:1', 'Bb4:1 Eb5:2 -:1', 'F5!:2 C5:.5 Eb5\':.5 C5:1', 'Ab4:1 Db5:2 -:1', 'C5:.5 Eb5:.5 Ab5!:2 F5:1', 'E5!:3 -:1'),
        answer: bars('-:4', '-:1 F5\':.5 Ab5\':.5 F5:1 Db5\':1', '-:4', '-:3 G5\':.5 F5\':.5', '-:4', '-:3 F5\':.5 Ab5\':.5', '-:4', '-:1 G5\':.5 E5\':.5 C5:1 G5\':1'),
        tune: bars('F4:.5 F4\':.5 G4:.5 Ab4:1 F4\':.5 C4:1', '-:1.5 C4:.5 F4:.5 G4\':.5 Ab4:1', 'Bb4:1.5 Ab4\':.5 F4:2', 'Bb4:.5 Ab4\':.5 F4:2 -:1', 'F4:.5 F4\':.5 G4:.5 Ab4:1 F4\':.5 C4:1', '-:1.5 F4:.5 Ab4:.5 Bb4\':.5 Ab4:1', 'G4:1.5 F4\':.5 E4:2', 'E4:.5 G4:.5 Bb4:1 G4:1 -:1'), last: { 4: 'Bb4:1 G5!:2 -:1', 7: 'C5:.5 Eb5:.5 Ab5!:1 Bb5!:1 Ab5:1', 8: 'G5:.5 F5:2.5 -:1' }, end: 'Ab C7 | Fm', again: { 2: '-:1 C4:.5 F4:.5 G4:.5 Ab4\':.5 Bb4:1', 7: 'G4:.5 G4\':.5 Ab4:.5 Bb4:1 G4\':.5 E4:1' } },
      { lead: 'real-pan-flute', echo: 'real-harp', chords: 'Fm | Fm | Db | Eb | Fm | Fm | Bbm | C', verse: 'Db | Db | Eb | Eb | Fm | Fm | C7 | C7',
        pre: { chords: 'Bbm | Bbm | C7 | C7', tune: bars('Bb4:1.5 Db5:.5 Bb4:1 -:1', 'Bb4:1.5 Db5:.5 C5:1 Bb4:1', 'C5:1.5 E5:.5 C5:1 -:1', 'C5:.5 C5\':.5 Bb4:.5 C5:1 -:1.5'), again: { 2: '-:.5 F4:.5 Bb4:.5 Db5:1.5 -:1', 4: 'E5:2.5 -:.5 C5:.5 C5\':.5' } },
        hook: bars('F5:.75 Eb5:.75 C5:.5 F5!:.75 Eb5:.75 C5:.5', 'Ab4:1 C5:2 -:1', 'F5:.75 Eb5:.75 Db5:.5 F5!:.75 Eb5:.75 Db5:.5', 'Bb4:1 Eb5:2 -:1', 'F5:.75 Eb5:.75 C5:.5 Ab5!:1 F5:1', 'Eb5:.5 C5:1.5 Ab4:1 -:1', 'F5:.75 Db5:.75 Bb4:.5 Db5:1 F5:1', 'E5!:1.5 G5:.5 C5:1 -:1'),
        answer: bars('-:4', '-:2 Ab5:.5 G5\':.5 F5:1', '-:4', '-:2 G5:.5 F5\':.5 Eb5:1', '-:4', '-:4', '-:4', '-:2.5 C5\':.5 E5:.5 G5:.5'),
        tune: bars('Ab4:1 Ab4:.5 Bb4\':.5 Ab4:.5 F4:1.5', '-:2 F4:.5 Ab4:.5 Bb4:1', 'G4:1.5 Eb4:.5 G4:1 Bb4:1', 'C5:.5 Bb4\':.5 G4:2 -:1', 'Ab4:.5 C5:1 C5\':.5 Bb4:.5 Ab4:1.5', '-:1.5 F4:.5 G4:.5 Ab4\':.5 C5:1', 'Bb4:1 G4:.5 E4:1.5 -:1', 'G4:.5 Bb4:.5 C5:2 -:1'), last: { 6: 'Eb5:.5 C5:1.5 F5:1 -:1', 7: 'F5:.75 Db5:.75 Bb5!:.5 G5:1 E5:1', 8: 'F5:3 -:1' }, end: 'Bbm C7 | Fm', again: { 2: 'F4:.5 Ab4:.5 Bb4:.5 Ab4\':.5 F4:1 -:1', 7: 'Bb4:.5 Bb4\':.5 G4:.5 E4:1 G4\':.5 Bb4:1' } },
      { lead: 'real-grand', echo: 'real-violin', keys: 'real-kalimba', chords: 'Fm | Cm | Ab | C | Fm | Cm | Db | C', verse: 'Bbm | Bbm | Fm | Fm | Db | Db | C7 | C7',
        pre: { chords: 'Db | Eb | Bbm | C7', tune: bars('Ab4:1 F4:1 Ab4:2', 'G4:1 Eb4:1 G4:2', 'F4:.5 F4\':.5 Bb4:1 F4:.5 Bb4:1.5', 'G4:1 Bb4:1.5 -:1.5'), again: { 2: 'Bb4:1.5 G4:.5 Bb4:2', 4: 'C5:1 Bb4:.5 G4:1 -:.5 G4:.5 Bb4:.5' } },
        hook: bars('C5!:2.5 Ab4:.5 Bb4\':.5 C5:.5', 'Eb5:3 -:1', 'C5!:2.5 Ab4:.5 Bb4\':.5 C5:.5', 'E5:3 -:1', 'C5!:2.5 Ab4:.5 Bb4\':.5 C5:.5', 'C5:1 G5!:2 -:1', 'F5:1 Ab5!:1.5 F5\':.5 Db5:1', 'E5:1 C5:2 -:1'),
        answer: bars('-:4', '-:1.5 C5\':.5 G5\':1 C5\':1', '-:4', '-:1.5 C5\':.5 G5\':2', '-:4', '-:3 Eb5\':.5 C5\':.5', '-:4', '-:1.5 E5\':.5 G5\':2'),
        tune: bars('Bb4:.5 Ab4\':.5 F4:1 -:.5 F4:.5 Bb4:1', 'F4:1.5 Db4:1.5 -:1', 'Ab4:.5 G4\':.5 F4:1 -:.5 C4:.5 F4:1', 'G4:.5 F4:2.5 -:1', '-:.5 Ab4:.5 Ab4:1 Bb4\':.5 Ab4:.5 F4:1', 'F4:.5 Ab4:.5 Bb4:1 Ab4:2', '-:.5 G4:.5 Bb4:1 Bb4\':.5 G4:.5 E4:1', 'E4:.5 G4:.5 Bb4:2 -:1'), last: { 4: 'G5:3 -:1', 7: 'F5:1 Ab5!:1 Bb5!:1 G5:1', 8: 'F5:3 -:1' }, end: 'Db C7 | Fm', again: { 2: '-:1.5 Db4:.5 F4:.5 Ab4\':.5 Bb4:1', 6: 'F4:.5 F4\':.5 Ab4:.5 Bb4:1 Ab4\':.5 F4:1' } }],
  },
  pop: {
    kit: { verse: { Kick: text(['X---------------', 'X-------X-------'], ['X-------X-------', 'X-------X-x-----']), Snare: '-'.repeat(16), Clap: '-'.repeat(16), Rim: '----x-------x---', Hat: text([NONE], ['x-o-x-o-x-o-x-o-']), 'Open hat': '-'.repeat(16), Tambourine: '-'.repeat(16) }, build: { Kick: 'X---X---X---X---|X-X-X-X-X-X-----', Snare: 'x---x---x---x---|x-x-x-x-xxxxXXXX', Hat: 'x-x-x-x-x-x-x-x-' } },
    parts: [
      { name: 'Bass', voice: 'real-finger-bass', role: 'bass', hook: ['r!:1.5 r:.5 r:1 5:.5 r:.5', 'r!:1.5 r:.5 8:.5 r:.5 5:.5 n:.5'], verse: eight(['r!:4'], ['r!:3 r:1', 'r:2.5 r:.5 n:1']), low: 29, high: 41 },
      { name: 'Melody', voice: 'leadVoice', role: 'lead', tune: true },
      { name: 'Piano', voice: 'real-grand', role: 'chords', hook: ['c!:1.5 c:1.5 c:1', 'c!:1.5 c:1 c:.5 c:1'], verse: eight(REST, ['c\':4']), low: 55, high: 72, voices: 3 },
      { name: 'Guitar', voice: 'real-clean-guitar', role: 'keys', hook: eight(REST, ['-:.5 2\':.5 3:.5 2\':.5 -:.5 3\':.5 2:1', '1\':.5 2\':.5 3:1 -:.5 3\':.5 2\':1']), verse: eight(['1\':2 3\':2'], ['1\':1 3\':1 2\':2']), low: 57, high: 72, voices: 3 },
      { name: 'Soft pad', voice: 'padWarm', role: 'pad', hook: ['c:4'], verse: eight(REST, ['c\':4']), low: 53, high: 67, voices: 3 },
      { name: 'Answer', voice: 'real-oohs', role: 'backing', answer: true },
      { name: 'Glockenspiel', voice: 'real-celesta', role: 'keys', ornament: ['-:4', '-:3 1\':.5 3\':.5', '-:4', '-:3 2\':.5 4\':.5', '-:4', '-:4', '-:4', '-:2 1\':.5 2\':.5 3:.5 4:.5'], low: 72, high: 86, voices: 3 }],
    turns: [
      { chords: 'Bb | C | Dm | Am | Bb | C | F | C', verse: 'Dm | Dm | Bb | Bb | F | F | C7 | C7',
        pre: { chords: 'Gm | Am | Bb | C7', tune: bars('G4:.5 G4\':.5 A4:.5 Bb4:1.5 -:1', 'A4:.5 A4\':.5 Bb4:.5 C5:1.5 -:1', 'Bb4:.5 Bb4\':.5 C5:.5 Bb4\':.5 Bb4:.5 C5\':.5 Bb4:1', 'G4:1.5 C5:1 -:1.5'), again: { 2: 'C5:1 C5\':.5 A4:1.5 -:1', 4: 'E4:.5 G4:.5 Bb4:1.5 -:.5 C5:1' } },
        hook: bars('F4:.5 Bb4:.5 D5!:1 D5:.5 C5\':.5 Bb4:1', 'C5:.5 E5:1.5 -:2', 'F4:.5 A4:.5 D5!:1 D5:.5 C5\':.5 A4:1', 'C5:.5 E5:1 C5:1 -:1.5', 'F4:.5 Bb4:.5 D5!:1 D5:.5 C5\':.5 Bb4:1', 'C5:.5 G5!:2 -:1.5', 'A5!:1.5 G5\':.5 F5:.5 C5\':.5 F5:1', 'E5:1 C5:1.5 -:1.5'),
        answer: bars('-:4', '-:2.5 G5\':.5 E5\':.5 C5\':.5', '-:4', '-:3 A4\':.5 C5\':.5', '-:4', '-:3 E5\':.5 C5\':.5', '-:4', '-:2.5 G5\':.5 E5\':.5 G5\':.5'),
        tune: bars('A4:.5 A4\':.5 G4:.5 F4:1 D4\':.5 F4:1', '-:1.5 A4:.5 G4:.5 F4\':.5 A4:1', 'Bb4:1 A4:.5 F4:1.5 -:1', 'D4:.5 F4:.5 G4:1 F4:2', 'A4:1 F4:.5 A4\':.5 G4:.5 F4:1.5', '-:1.5 A4:.5 Bb4:.5 A4\':.5 C5:1', 'Bb4:1 G4:.5 E4:1.5 -:1', 'G4:.5 A4:.5 Bb4:1.5 G4:.5 -:1'), last: { 4: 'C5:.5 A5!:1.5 G5:.5 -:1.5', 7: 'A5!:1 F5:1 G5:1 E5:1', 8: 'F5:3 -:1' }, end: 'F C | F', again: { 2: '-:1 F4:.5 A4:.5 G4:.5 F4\':.5 A4:1', 4: 'D4:.5 F4:.5 G4:.5 A4\':.5 Bb4:1 F4:1' } },
      { lead: 'leadVoice', echo: 'real-oohs', chords: 'F | Am | Bb | C | F | Am | Bb | C', verse: 'Bb | Bb | Am | Am | Gm | Gm | C7 | C7',
        pre: { chords: 'Gm | Gm | C7sus4 | C7', tune: bars('G4:.5 A4:.5 Bb4:1 G4:.5 A4:.5 Bb4:1', 'G4:.5 A4:.5 Bb4:1 D5:1 -:1', 'F4:.5 G4:.5 Bb4:1 F4:.5 G4:.5 Bb4:1', 'E4:.5 G4:.5 Bb4:1.5 -:1.5'), again: { 2: 'G4:.5 A4:.5 Bb4:.5 C5\':.5 D5:1.5 -:.5', 4: 'E4:.5 G4:.5 Bb4:.5 C5:2.5' } },
        hook: bars('C5!:3 A4\':.5 C5:.5', 'E5!:2.5 -:1.5', 'D5!:3 Bb4\':.5 D5:.5', 'E5:1 C5:1.5 -:1.5', 'C5!:3 A4\':.5 C5:.5', 'E5!:2.5 -:1.5', 'Bb4:.5 F5:1 G5!:1.5 F5:1', 'E5:3 -:1'),
        answer: bars('-:4', '-:2.5 C5\':.5 A4:.5 C5\':.5', '-:4', '-:2.5 G4\':.5 C5:.5 G4\':.5', '-:4', '-:2.5 C5\':.5 A4:.5 E4\':.5', '-:4', '-:3 G4\':.5 C5:.5'),
        tune: bars('F4:.5 F4\':.5 F4:.5 D4\':.5 F4:.5 G4:1 F4\':.5', '-:1 D4:.5 F4\':.5 Bb4:1 F4:1', 'E4:.5 E4\':.5 E4:.5 C4\':.5 E4:.5 G4:1 E4\':.5', '-:1 C4:.5 E4\':.5 A4:1 -:1', 'G4:.5 G4\':.5 G4:.5 D4\':.5 G4:.5 Bb4:1 G4\':.5', '-:1 Bb4:.5 A4\':.5 G4:1 D4:1', 'G4:.5 G4\':.5 A4:.5 Bb4:.5 -:.5 Bb4:.5 A4\':.5 G4:.5', 'Bb4:1 C5:2 -:1'), last: { 4: 'G5:1 E5:1.5 -:1.5', 7: 'Bb4:.5 F5:1 A5!:.5 G5:1 E5:1', 8: 'F5:3 -:1' }, end: 'Bb C | F', again: { 4: '-:.5 C4:.5 E4:.5 G4\':.5 A4:1 G4:1', 6: 'Bb4:.5 A4\':.5 G4:.5 Bb4:1 A4\':.5 G4:1' } },
      { lead: 'real-alto-sax', echo: 'real-clarinet', chords: 'Dm | Am | Bb | F | Dm | Am | Bb | C', verse: 'Gm | Gm | Dm | Dm | Bb | Bb | C7 | C7',
        pre: { chords: 'Gm | Am | Bb | A7', tune: bars('Bb4:1 A4\':.5 G4:1.5 -:1', 'C5:1 A4\':.5 E4:1.5 -:1', 'D5:1 C5\':.5 Bb4:1.5 -:1', 'C#5:1.5 E5:1 -:1.5'), again: { 2: 'A4:.5 C5:.5 E5:2 -:1', 4: 'C#5:1.5 A4:1 -:.5 A4:.5 C#5\':.5' } },
        hook: bars('A4:.5 D5:1 D5\':.5 F5!:1.5 E5:.5', 'E5:1 C5:2 -:1', 'Bb4:.5 D5:1 D5\':.5 F5!:1 D5:1', 'C5:1 A4:2 -:1', 'A4:.5 D5:1 D5\':.5 A5!:2', 'C5:.5 E5:2.5 -:1', 'D5:.5 D5\':.5 F5:1.5 D5\':.5 F5:1', 'G5:3 -:1'),
        answer: bars('-:4', '-:2 A4\':.5 C5:.5 E5\':1', '-:4', '-:2.5 C5\':.5 A4:.5 F4\':.5', '-:4', '-:3 C5\':.5 A4:.5', '-:4', '-:2.5 E4\':.5 G4:.5 C5\':.5'),
        tune: bars('Bb4:.5 A4\':.5 G4:1.5 D4:.5 G4:1', 'Bb4:1 G4:2 -:1', '-:.5 A4:.5 A4\':.5 G4:.5 F4:1 D4:1', 'F4:.5 A4:1.5 -:2', 'Bb4:.5 A4\':.5 F4:1.5 D4:.5 F4:1', 'D5:1 Bb4:2 -:1', '-:.5 G4:.5 G4\':.5 A4:.5 Bb4:1 G4:1', 'C5:3 -:1'), last: { 3: 'D5:.5 F5:1 F5\':.5 G5!:1 F5:1', 7: 'D5:.5 F5:.5 Bb5!:1 G5:1 E5:1', 8: 'F5:.5 A5:2.5 -:1' }, end: 'Bb C | F', again: { 4: '-:.5 F4:.5 A4:1 A4\':.5 G4:.5 F4:1', 6: 'D5:.5 C5\':.5 Bb4:1.5 F4:.5 Bb4:1' } }],
  },
  lofi: {
    pre: { bass: ['r:4', 'r:4', 'r:4', 'r:2.5 -:1.5'], chords: ['c\':4', 'c\':4', 'c\':2 c\':2', 'c:2.5 -:1.5'], keys: ['-:4', '1\':1 2\':1 3\':1 2\':1', '1\':1 2\':1 3\':1 2\':1', '-:4'] },
    kit: { verse: { Kick: text(['x---------------', 'x---------x-----'], ['x---------x-----', 'x-----x---------']), Snare: text([NONE], ['----x-------x---']), Hat: text(['x---x---x---x---'], ['x-x-x-x-x-x-x-x-']), Rim: text(['----o-------o---'], [NONE]) }, build: { Rim: '----o-------o---|----x---x-------', Hat: 'x---x---x---x---|x---------------' } },
    parts: [
      { name: 'Bass', voice: 'real-upright', role: 'bass', hook: ['r:1.75 5:.75 r:.5 n:1', 'r:1.5 8\':.5 5:1 r:.5 n:.5'], verse: eight(['r:4'], ['r:2.5 5:1.5', 'r:3 n:1']), low: 28, high: 41 },
      { name: 'Melody', voice: 'real-vibraphone', role: 'lead', tune: true },
      { name: 'Electric piano', voice: 'real-tine', role: 'chords', strum: 0.03, hook: ['c:1.75 c\':1.25 -:1', 'c:2.5 c\':1.5'], verse: ['c:4', 'c:2.5 c\':1.5'], low: 53, high: 71, voices: 4 },
      { name: 'Nylon guitar', voice: 'real-nylon', role: 'keys', hook: ['-:1 3\':.5 2\':.5 -:1 4\':.5 3\':.5', '-:1.5 2\':.5 3\':1 -:1'], verse: eight(REST, ['1\':.5 2\':.5 3\':.5 4\':1.5 -:1']), low: 55, high: 74, voices: 4 },
      { name: 'Answer', voice: 'real-clarinet', role: 'backing', answer: true },
      { name: 'Kalimba', voice: 'real-kalimba', role: 'keys', ornament: ['-:4', '-:4', '-:4', '-:3 4\':.5 3\':.5', '-:4', '-:4', '-:4', '-:2 1\':.5 2\':.5 3:.5 4\':.5'], low: 70, high: 86, voices: 3 }],
    turns: [
      { chords: 'Fm9 | Bb13 | Ebmaj7 | Cm7 | Fm9 | Bb7 | Ebmaj9 | Ebmaj9', verse: 'Abmaj7 | Abmaj7 | Gm7 | Cm7 | Abmaj7 | Abmaj7 | Bb7sus4 | Bb7',
        pre: { chords: 'Abmaj7 | Gm7 | Cm7 | C7', tune: bars('Eb4:.5 G4:.5 C5:1 -:2', 'D4:.5 F4:.5 Bb4:1 -:2', 'Eb4:.5 G4:.5 C5:1 Eb5:1 -:1', 'E5:1.5 C5:1 -:1.5'), again: { 2: '-:.5 G4:.5 Bb4:.5 D5:1.5 -:1', 4: 'E5:1 C5:.5 Bb4:.5 C5:2' } },
        hook: bars('-:.5 C5:.5 Eb5:.5 G5!:1 F5:.5 Eb5:1', 'D5:1.5 C5\':.5 Bb4:1 -:1', '-:.5 Bb4:.5 D5:.5 F5!:1 Eb5:.5 D5:1', 'C5:1.5 Bb4\':.5 G4:1 -:1', '-:.5 Eb5:.5 G5:.5 Ab5!:1.5 G5:1', 'F5:1.5 D5:.5 Bb4:1 -:1', '-:.5 G5:.5 F5:.5 Eb5:1 D5\':.5 G5:1', 'Eb5:3 -:1'),
        answer: bars('-:4', '-:2.5 F5\':.5 G5\':.5 F5\':.5', '-:4', '-:2.5 G5\':.5 Eb5\':.5 C5\':.5', '-:4', '-:3 F5\':.5 D5\':.5', '-:4', '-:1 Bb4\':.5 G4\':.5 Bb4\':1 -:1'),
        tune: bars('C5:.5 Bb4\':.5 G4:1 -:1 Eb4:.5 G4:.5', 'Ab4:2 -:2', '-:1 D5:.5 Bb4\':.5 G4:1 F4:1', 'Eb4:.5 G4:.5 Bb4:1 G4:1 -:1', 'C5:.5 Bb4\':.5 G4:1 -:.5 C5:.5 Eb5:1', 'C5:1.5 Ab4:1.5 -:1', 'F4:.5 Ab4\':.5 Bb4:1 -:.5 Bb4:.5 C5:.5 Eb5:.5', 'D5:2 -:2'), last: { 4: 'C5:1 Eb5:.5 G5:1.5 -:1', 7: '-:.5 G5:.5 Bb5!:1 Ab5\':.5 G5:.5 Eb5:1' }, again: { 2: 'Ab4:1.5 -:.5 C5:.5 Bb4\':.5 Ab4:1', 4: 'Eb4:.5 G4:.5 Bb4:.5 C5:1 Bb4\':.5 G4:1' } },
      { lead: 'real-muted-trumpet', echo: 'real-vibraphone', chords: 'Ebmaj9 | Gm7 | Cm9 | Abmaj7 | Ebmaj9 | Gm7 | Abmaj7 | Bb7', verse: 'Cm7 | Cm7 | Fm7 | Fm7 | Abmaj7 | Abmaj7 | Bb7 | Bb7',
        pre: { chords: 'Fm7 | Gm7 | Abmaj7 | Bb7', tune: bars('Ab4:1 F4:.5 C5:1.5 -:1', 'Bb4:1 G4:.5 D5:1.5 -:1', 'C5:1 Ab4:.5 Eb5:1.5 -:1', 'D5:1.5 Bb4:1 -:1.5'), again: { 2: 'D5:1 Bb4:.5 G4:1.5 -:1', 4: 'D5:1 Bb4:.5 F4:1 -:.5 D5:1' } },
        hook: bars('G4:.5 Bb4:.5 D5!:1.5 -:.5 D5:.5 Eb5\':.5', 'D5:2.5 -:1.5', 'G4:.5 Bb4:.5 D5!:1.5 -:.5 D5:.5 Eb5\':.5', 'Eb5:1 C5:1.5 -:1.5', 'G4:.5 Bb4:.5 D5!:1.5 -:.5 F5:.5 G5\':.5', 'F5:1 D5:1.5 -:1.5', 'Ab5!:1.5 G5\':.5 Eb5:1 C5:1', 'D5:1 F5:.5 Bb4:1 -:1.5'),
        answer: bars('-:4', '-:2.5 Bb4\':.5 F5\':.5 D5\':.5', '-:4', '-:2.5 G5\':.5 Eb5\':.5 C5\':.5', '-:4', '-:2.5 Bb4\':.5 D5\':.5 G5\':.5', '-:4', '-:2.5 Ab5\':.5 F5\':.5 D5\':.5'),
        tune: bars('-:1 Eb4:.5 G4\':.5 Bb4:.5 G4:1.5', 'C5:1 Bb4:.5 G4:1.5 -:1', '-:1.5 F4:.5 Ab4:1 C5:1', 'Bb4:.5 Ab4\':.5 F4:2 -:1', '-:1 C5:.5 Bb4\':.5 C5:.5 Eb5:1.5', 'C5:1 Ab4:2 -:1', '-:1.5 Bb4:.5 Ab4:.5 F4\':.5 D4:1', 'F4:.5 Ab4:.5 Bb4:1 D5:1 -:1'), last: { 4: 'Eb5:1 G5:1.5 -:1.5', 7: 'Ab5:1 Bb5!:.5 G5:.5 F5:1 D5:1', 8: 'Eb5:3 -:1' }, end: 'Abmaj7 Bb7 | Ebmaj7', again: { 2: 'C5:.5 Bb4\':.5 G4:1 Eb4:.5 G4:.5 Bb4:1', 6: 'C5:.5 Bb4\':.5 Ab4:1.5 Eb4:.5 Ab4:1' } },
      { lead: 'real-jazz-guitar', echo: 'real-alto-sax', keys: 'real-harp', chords: 'Abmaj7 | Gm7 | Fm7 | Ebmaj7 | Abmaj7 | Gm7 | Fm7 | Bb7', verse: 'Fm7 | Bb7 | Ebmaj7 | Cm7 | Fm7 | Gm7 | Abmaj7 | Bb7',
        pre: { chords: 'Fm7 | Gm7 | Cm7 | Eb7', tune: bars('F4:1 Ab4:1 C5:1 -:1', 'D4:1 G4:1 Bb4:1 -:1', 'Eb4:1 G4:1 C5:1 -:1', 'Bb4:1.5 Db5:1 -:1.5'), again: { 2: 'Bb4:1 G4:1 D4:1 -:1', 4: 'Db5:1 Bb4:1.5 -:.5 G4:.5 Bb4\':.5' } },
        hook: bars('C5:.5 Eb5!:1 -:.5 C5:.5 Eb5:1 -:.5', 'D5:.5 Bb4:1.5 -:2', 'C5:.5 Eb5!:1 -:.5 C5:.5 G5:1 -:.5', 'F5:.5 Eb5:1.5 -:2', '-:.5 Eb5:.5 Eb5\':.5 G5!:1.5 Eb5:1', 'D5:3 -:1', '-:.5 C5:.5 Eb5:.5 Ab5!:1.5 G5:1', 'F5:3 -:1'),
        answer: bars('-:4', '-:2.5 F4\':.5 Ab4:.5 Bb4\':.5', '-:4', '-:2.5 Bb4\':.5 G4:.5 Eb4\':.5', '-:4', '-:3 F4\':.5 Bb4:.5', '-:4', '-:2.5 Ab4\':.5 F4:.5 D4\':.5'),
        tune: bars('Ab4:1.5 G4\':.5 F4:1 C4:1', 'D4:.5 F4:.5 Ab4:2 -:1', 'G4:.5 F4\':.5 Eb4:1 -:.5 Eb4:.5 G4:1', 'Bb4:1 G4:2 -:1', 'Ab4:1.5 Bb4\':.5 Ab4:1 F4:1', 'Bb4:1 G4:.5 D4:1.5 -:1', '-:.5 Bb4:.5 Ab4\':.5 G4:.5 Eb4:1 Ab4:1', 'F4:.5 Ab4:.5 Bb4:2 -:1'), last: { 4: 'G5:.5 Eb5:1.5 -:2', 7: '-:.5 C5:.5 Eb5:.5 Ab5:.5 Bb5!:1 F5:1', 8: 'G5:.5 Eb5:2.5 -:1' }, end: 'Fm7 Bb7 | Ebmaj7', again: { 2: 'D4:.5 F4:.5 Ab4:.5 Bb4:1 Ab4\':.5 F4:1', 4: 'Bb4:.5 Bb4\':.5 G4:1 -:.5 Eb4:.5 G4:1' } }],
  },
  rnb: {
    pre: { bass: ['r:4', 'r:4', 'r:4', 'r:1 -:3'], chords: ['c\':4', 'c\':4', 'c:4', 'c:2.5 -:1.5'], keys: ['-:4', '-:4', '-:2 3\':.5 2\':.5 1\':1', '-:4'], pad: ['-:4', 'c\':4', 'c:4', 'c:2.5 -:1.5'] },
    kit: { verse: { Kick: text([NONE, 'x---------------'], ['x---------x-----', 'x-----x---------']), Snap: '----x-------x---', Snare: '-'.repeat(16), Hat: text([NONE], ['x-x-x-x-x-x-x-x-', 'x-x-x-x-x-x-x-r-']), Shaker: '-'.repeat(16) }, build: { Snap: '----x-------x---|----x-----------', Shaker: 'o-x-o-x-o-x-o-x-|----------------' } },
    parts: [
      { name: 'Sub bass', voice: 'subRound', role: 'bass', hook: ['r:.75 r:1.75 5:.5 n:1', 'r:1.5 r:1 8\':.5 n:1'], verse: eight(['r:4'], ['r:2.5 r:1.5', 'r:3 n:1']), low: 29, high: 41 },
      { name: 'Melody', voice: 'leadVoice', role: 'lead', tune: true },
      { name: 'Electric piano', voice: 'real-tine', role: 'chords', strum: 0.04, hook: ['c:2.5 c\':1.5', 'c:1.5 c\':2.5'], verse: ['c:4'], low: 53, high: 71, voices: 4 },
      { name: 'Clean guitar', voice: 'real-clean-guitar', role: 'keys', hook: ['-:.5 1\':.25 2\':.25 4\':1 -:.5 3\':.25 2\':.25 1\':1', '-:1.5 4\':.25 3\':.25 2\':1 -:1'], verse: eight(REST, ['-:3 3\':.25 2\':.75', '-:4']), low: 58, high: 75, voices: 4 },
      { name: 'Soft voices', voice: 'padChoir', role: 'pad', hook: ['c:4'], verse: eight(REST, ['c\':4']), low: 53, high: 68, voices: 3 },
      { name: 'Answer', voice: 'real-oohs', role: 'backing', answer: true },
      { name: 'Harp', voice: 'real-harp', role: 'keys', ornament: ['-:4', '-:4', '-:4', '-:3 1\':.25 2\':.25 3\':.25 4\':.25', '-:4', '-:4', '-:4', '-:2 1\':.25 2\':.25 3\':.25 4\':.25 5\':.25 6:.75'], low: 68, high: 82, voices: 3 }],
    turns: [
      { chords: 'Dbmaj9 | C7#5 | Fm9 | Eb9 | Dbmaj9 | C7#5 | Fm9 | Bb9', verse: 'Fm9 | Fm9 | Bbm9 | Bbm9 | Dbmaj7 | Dbmaj7 | C7sus4 | C7',
        pre: { chords: 'Bbm9 | Cm7 | Dbmaj7 | Ab7', tune: bars('F4:.5 Ab4:.25 Bb4\':.25 Db5:1 -:2', 'G4:.5 Bb4:.25 C5\':.25 Eb5:1 -:2', 'Ab4:.5 Bb4:.25 C5\':.25 Db5:1 C5:1 -:1', 'C5:1 Eb5:1.5 -:1.5'), again: { 2: 'Eb5:1 C5:.5 Bb4:1 -:1.5', 4: 'Eb5:1 C5:.5 Ab4:1 -:.5 Ab4:.5 C5\':.5' } },
        hook: bars('-:.5 C5:.25 C5\':.25 Eb5!:.75 F5:.25 Eb5:1 C5:1', 'Bb4:.75 Ab4\':.25 Bb4:.5 C5:1.5 -:1', '-:.5 C5:.25 C5\':.25 Eb5!:.75 F5:.25 G5:1 Eb5:1', 'F5:.75 Eb5\':.25 Db5:.5 Bb4:1.5 -:1', '-:.5 C5:.25 C5\':.25 F5!:.75 Eb5:.25 C5:1 Ab4:1', 'Bb4:.75 Ab4\':.25 Bb4:.5 E5:1.5 -:1', '-:.5 F5:.25 F5\':.25 Ab5!:1.25 G5\':.25 F5:.5 Eb5:1', 'D5:.75 C5\':.25 Bb4:2 -:1'),
        answer: bars('-:4', '-:2.5 E5\':.5 G#5\':1', '-:4', '-:2.5 G5\':.5 F5\':1', '-:4', '-:3 G#5\':.5 Bb5\':.5', '-:4', '-:1.5 F5\':.5 D5\':1 F5\':1'),
        tune: bars('Ab4:.5 G4\':.25 F4:.25 Ab4:.5 F4:.5 -:.5 C4:.5 Eb4:.5 F4:.5', 'Eb4:1 C4:1 -:2', 'Bb4:1 Ab4:.5 F4:.5 -:.5 F4:.5 Ab4:.5 Bb4:.5', 'Ab4:1 F4:1 -:2', '-:.5 F4:.5 Ab4:.25 Bb4\':.25 C5:1 Ab4:1 -:.5', '-:1 Ab4:.5 C5:.5 Bb4:1 Ab4:1', 'Bb4:.5 C5\':.25 Bb4:.25 G4:1 -:.5 G4:.5 Ab4:.5 Bb4:.5', 'C5:1 Bb4:.5 G4:1 -:1.5'), last: { 4: 'F5:.75 G5\':.25 F5:.5 Db5:1.5 -:1', 7: '-:.5 F5:.25 F5\':.25 Bb5!:1.25 Ab5\':.25 G5:.5 Eb5:1', 8: 'Eb5:.75 C5\':.25 Ab4:2 -:1' }, end: 'Dbmaj7 Eb7sus4 | Abmaj7', again: { 2: 'Eb4:.5 F4\':.25 Eb4:.25 C4:1 -:.5 Eb4:.5 F4:.5 G4:.5', 4: 'Ab4:.75 Bb4\':.25 Ab4:.5 F4:1.5 -:1' } },
      { lead: 'real-alto-sax', echo: 'real-tine', chords: 'Abmaj7 | Eb/G | Fm7 | Dbmaj7 | Abmaj7 | Eb/G | Dbmaj7 | Eb7sus4', verse: 'Dbmaj7 | Dbmaj7 | Cm7 | Cm7 | Bbm7 | Bbm7 | Eb7sus4 | Eb7',
        pre: { chords: 'Fm7 | Dbmaj7 | Bbm7 | Eb7sus4', tune: bars('C5:1.5 Ab4:.5 C5:1 -:1', 'Db5:1.5 Ab4:.5 Db5:1 -:1', 'Db5:.5 C5\':.5 Bb4:1 Db5:1 -:1', 'Bb4:.5 C5:.5 Db5:1.5 -:1.5'), again: { 2: 'Ab4:.5 C5:.5 Db5:2 -:1', 4: 'Db5:.5 C5:.5 Bb4:2 -:.5 Ab4:.5' } },
        hook: bars('Eb5!:1.5 C5:.25 Bb4\':.25 Ab4:.5 C5:1.5', 'Bb4:1 G4:.5 Eb4:1 -:1.5', 'Eb5!:1.5 C5:.25 Bb4\':.25 Ab4:.5 F4:1.5', 'Ab4:1 F4:.5 C5:1 -:1.5', 'Eb5!:1 G5:.5 Eb5:.5 C5:.25 Bb4\':.25 C5:1.5', 'Bb4:1 Eb5:.5 G5:1 -:1.5', 'F5!:1.5 Ab5!:.25 F5\':.25 Eb5:.5 C5:1.5', 'Bb4:1 Db5:.5 Eb5:1 -:1.5'),
        answer: bars('-:4', '-:2.5 G4\':.5 Bb4\':.5 Eb5\':.5', '-:4', '-:2.5 F5\':.5 Ab5\':.5 F5\':.5', '-:4', '-:3 Bb5\':.5 G5\':.5', '-:4', '-:2.5 Ab5\':.5 Bb5\':.5 Ab5\':.5'),
        tune: bars('-:.5 Ab4:.5 Ab4:.25 Bb4\':.25 C5:.5 Ab4:1 F4:1', 'F4:.5 Ab4:1.5 -:2', '-:.5 G4:.5 Bb4:1.5 -:.5 G4:.5 F4\':.5', 'Eb4:2.5 -:1.5', '-:.5 F4:.5 F4:.25 Ab4\':.25 Bb4:.5 Db5:1 Bb4:1', 'Ab4:1 F4:1.5 -:1.5', '-:.5 Ab4:.5 Bb4:1 Db5:.5 Bb4\':.5 Ab4:1', 'G4:1 Bb4:1 Db5:1 -:1'), last: { 4: 'Ab4:1 F5:.5 C5:1 -:1.5', 7: 'F5!:1 Ab5:.5 Bb5!:.5 Ab5:1 Eb5:1', 8: 'C5:1 Bb4:.5 Ab4:1.5 -:1' }, end: 'Dbmaj7 Eb7sus4 | Abmaj7', again: { 2: 'F4:.5 Ab4:.5 Ab4:.25 Bb4\':.25 C5:1.5 -:1', 4: 'Eb4:.5 G4:.5 Bb4:.25 C5\':.25 Bb4:1.5 -:1' } },
      { lead: 'real-tine', echo: 'real-clarinet', keys: 'real-nylon', chords: 'Bbm9 | Eb9 | Abmaj9 | Fm9 | Bbm9 | Eb9 | Cm7 | F7', verse: 'Dbmaj7 | Cm7 | Bbm7 | Eb7sus4 | Dbmaj7 | Cm7 | Bbm7 | F7',
        pre: { chords: 'Cm7 | Dbmaj7 | Cm7 | F7', tune: bars('G4:.5 Bb4:.5 C5:1.5 -:1.5', 'Ab4:.5 C5:.5 Db5:1.5 -:1.5', 'G4:.5 Bb4:.5 Eb5:1.5 -:1.5', 'A4:.5 C5:.5 Eb5:1.5 -:1.5'), again: { 2: 'Ab4:.5 C5:.5 Db5:1 C5:1 -:1', 4: 'A4:.5 C5:.5 Eb5:1 C5:1 -:1' } },
        hook: bars('Db5:.75 C5\':.25 Bb4:.5 F5!:1 Db5:.5 C5:1', 'Bb4:.5 C5:.5 G4:2 -:1', 'C5:.75 Bb4\':.25 Ab4:.5 Eb5!:1 C5:.5 Bb4:1', 'Ab4:.5 G4:.5 C5:2 -:1', 'Db5:.75 C5\':.25 Bb4:.5 F5!:.5 Eb5\':.5 Db5:.5 F5:1', 'Bb4:.5 Db5:.5 F5:2 -:1', 'Eb5:.75 C5\':.25 Eb5:.5 G5!:1 F5:.5 Eb5:1', 'C5:.5 Eb5:.5 A4:2 -:1'),
        answer: bars('-:4', '-:2 F5\':.5 G5\':.5 Bb5\':1', '-:4', '-:2 Ab5\':.5 G5\':.5 Eb5\':1', '-:4', '-:3 Db5\':.5 Bb4\':.5', '-:4', '-:2 Eb5\':.5 F5\':.5 A5\':1'),
        tune: bars('F4:1 Ab4:.5 C5:1 Ab4\':.5 F4:1', '-:1.5 G4:.5 Bb4:.5 C5\':.5 G4:1', 'F4:.5 Ab4\':.5 Bb4:1 Db5:2', 'Bb4:.75 Ab4\':.25 Bb4:.5 Eb4:1.5 -:1', 'Ab4:1 C5:.5 Db5:1 C5\':.5 Ab4:1', '-:1.5 C5:.5 Bb4:.5 G4\':.5 Eb4:1', 'F4:.5 Ab4:.5 Db5:1.5 Bb4:.5 F4:1', 'A4:1 C5:.5 Eb5:1.5 -:1'), last: { 4: 'Ab4:.5 G4:.5 Eb5:2 -:1', 7: 'F5:.75 Ab5\':.25 Bb5!:1 G5:1 Db5:1', 8: 'C5:1 Ab4:2 -:1' }, end: 'Bbm7 Eb7 | Abmaj7', again: { 2: '-:.5 G4:.5 G4\':.5 Bb4:1 C5\':.5 G4:1', 6: 'Eb5:.5 C5\':.5 Bb4:1 G4:.5 Bb4\':.5 C5:1' } }],
  },
  house: {
    pre: { bass: ['-:4', '-:4', '-:4', '-:4'], chords: ['c\':.5 -:1 c\':.5 -:1 c\':.5 -:.5', 'c\':.5 -:1 c\':.5 -:1 c\':.5 -:.5', 'c:.5 -:.5 c:.5 -:.5 c:.5 -:.5 c:.5 -:.5', 'c!:2.5 -:1.5'], keys: ['-:4', '-:4', 'c\':.5 -:.5 c\':.5 -:.5 c:.5 -:.5 c:.5 -:.5', '-:4'] },
    kit: { verse: { Kick: 'X---x---X---x---', Clap: NONE, 'Open hat': NONE, Shaker: text([NONE], ['xoxoxoxoxoxoxoxo']), Rim: '---x--x----x----|---x--x--x----x-' }, build: { Kick: 'X---X---X---X---|X-X-X-X-XXXX----', Clap: '----x-------x---|x-x-x-x-xxxxXXXX', Shaker: 'xoxoxoxoxoxoxoxo' } },
    parts: [
      { name: 'Bass', voice: 'bassPluck', role: 'bass', hook: ['-:.5 r:.5 -:.5 r:.25 r:.25 -:.5 r:.5 -:.25 8\':.25 5:.5', '-:.5 r:.5 -:.5 r:.25 r:.25 -:.5 5:.5 -:.25 r:.25 n:.5'], verse: eight(['r!:1 -:3'], ['-:.5 r:.5 -:.5 r:.5 -:.5 r:.5 -:.5 r:.5']), low: 29, high: 42 },
      { name: 'Melody', voice: 'synthPluck', role: 'lead', tune: true },
      { name: 'Piano', voice: 'real-grand', role: 'chords', hook: ['c!:.5 -:.25 c:.5 -:.25 c:.25 -:.75 c:.5 -:.25 c\':.25 -:.5', 'c!:.5 -:.25 c:.5 -:.25 c:.25 -:.25 c:.5 -:.5 c:.5 c\':.5'], verse: eight(['c\':1.5 -:2.5'], REST), low: 55, high: 73, voices: 4 },
      { name: 'Organ', voice: 'organStab', role: 'keys', hook: eight(REST, ['-:.5 c\':.25 -:.75 c\':.25 -:.75 c\':.25 -:.75 c\':.25 -:.25']), verse: eight(['c\':.5 -:3.5'], ['-:.5 c\':.25 -:1.75 c\':.25 -:1.25']), low: 58, high: 74, voices: 3 },
      { name: 'Pad', voice: 'padWarm', role: 'pad', hook: ['c:4'], verse: eight(REST, ['c\':4']), low: 53, high: 67, voices: 3 },
      { name: 'Answer', voice: 'real-strings-fast', role: 'backing', answer: true },
      { name: 'Bell', voice: 'real-vibraphone', role: 'keys', ornament: ['-:4', '-:3.5 3\':.5', '-:4', '-:2.5 1\':.5 2\':.5 3:.5', '-:4', '-:3.5 3\':.5', '-:4', '-:2 1\':.25 2\':.25 3\':.25 1\':.25 2\':.25 3\':.25 4:.5'], low: 71, high: 86, voices: 3 }],
    turns: [
      { chords: 'Am7 | Fmaj7 | C | G | Am7 | Fmaj7 | Dm7 | E7', verse: 'Am7 | Am7 | Dm7 | Dm7 | Fmaj7 | Fmaj7 | E7 | E7',
        pre: { chords: 'Fmaj7 | G | Am | E7', tune: bars('A4:.5 A4\':.5 C5:.5 A4:.5 C5:1 -:1', 'B4:.5 B4\':.5 D5:.5 B4:.5 D5:1 -:1', 'C5:.5 C5\':.5 C5:.5 C5\':.5 C5:.5 C5\':.5 C5:1', 'B4:.5 B4\':.5 D5:1.5 -:1.5'), again: { 2: 'D5:.5 D5\':.5 B4:.5 G4:1 -:1.5', 4: 'B4:.5 B4\':.5 D5:.5 B4:.5 G#4:1 D5:1' } },
        hook: bars('E5!:.75 E5:.75 D5\':.5 C5:.5 A4:.5 -:1', 'C5:.75 D5:.75 C5\':.5 A4:1 -:1', 'E5!:.75 E5:.75 D5\':.5 C5:.5 G4:.5 -:1', 'B4:.75 D5:.75 B4\':.5 G4:1 -:1', 'E5!:.75 E5:.75 D5\':.5 E5:.5 G5:.5 -:1', 'F5:1.5 E5:.5 C5:1 -:1', 'F5:.75 A5!:1.25 F5:.5 D5:.5 -:1', 'E5:.75 D5:.75 B4\':.5 G#4:1 -:1'),
        answer: bars('-:3 E5\':.5 G5:.5', 'A5:1 -:3', '-:3 E5\':.5 G5:.5', 'D5:1 -:3', '-:3 E5\':.5 G5:.5', '-:3 A5\':.5 C6:.5', '-:3 A5\':.5 F5:.5', '-:3 B4\':.5 E5:.5'),
        tune: bars('-:1 E4:.5 A4\':.5 C5:1 -:1', '-:1 B4:.5 A4:1 G4\':.5 E4:1', '-:.5 F4:.5 A4:1 D5:1 -:1', '-:1.5 C5:.5 A4:.5 G4\':.5 F4:1', '-:1 A4:.5 C5\':.5 C5:1 A4:1', 'C5:.5 D5\':.5 C5:1 A4:1 -:1', '-:1.5 B4:.5 B4:.5 G#4\':.5 B4:1', 'E4:.5 G#4:.5 B4:1 D5:1 -:1'), last: { 4: 'B4:.75 D5:.75 G5\':.5 D5:1 -:1', 7: 'F5:.75 A5:.75 C6!:.5 B5:.5 G#5:.5 -:1', 8: 'A5:2 -:2' }, end: 'Dm7 E7 | Am7', again: { 3: '-:.5 C5:.5 A4:.5 C5\':.5 D5:1 A4:1', 6: 'C5:.5 D5\':.5 E5:1 D5:.5 C5:.5 A4:1' } },
      { lead: 'real-marimba', echo: 'real-clarinet', chords: 'Fmaj7 | G | Em7 | Am7 | Fmaj7 | G | Am7 | Am7', verse: 'Dm7 | Dm7 | Am7 | Am7 | Fmaj7 | Fmaj7 | G | G',
        pre: { chords: 'Dm7 | Em7 | Fmaj7 | G', tune: bars('D5:1 A4:1 D5:1 -:1', 'D5:1 B4:1 D5:1 -:1', 'C5:.5 A4:.5 C5:.5 A4:.5 C5:1 -:1', 'D5:1.5 B4:1 -:1.5'), again: { 2: 'E5:1 B4:1 G4:1 -:1', 4: 'D5:1 B4:.5 D5:1 -:1 G4:.5' } },
        hook: bars('A4:.5 A4\':.5 E5!:1.5 D5\':.5 C5:1', 'D5:.5 B4:2 -:1.5', 'G4:.5 G4\':.5 D5!:1.5 B4\':.5 D5:1', 'E5:3 -:1', 'A4:.5 A4\':.5 E5!:1.5 F5\':.5 G5:1', 'D5:.5 B4:2 -:1.5', 'C5:.5 E5:.5 A5!:1.5 G5\':.5 E5:1', 'C5:.5 A4:2.5 -:1'),
        answer: bars('-:4', '-:2.5 G4\':.5 B4:.5 D5\':.5', '-:4', '-:3 C5\':.5 A4:.5', '-:4', '-:2.5 G4\':.5 B4:.5 D5\':.5', '-:4', '-:3 E4\':.5 G4:.5'),
        tune: bars('F4:.5 F4\':.5 A4:.5 F4:.5 D4:1 -:1', '-:1 A4:.5 C5\':.5 D5:1.5 C5:.5', '-:1 E4:.5 G4\':.5 A4:1.5 G4:.5', 'E4:2.5 -:1.5', 'A4:.5 A4\':.5 C5:.5 A4:.5 F4:1 -:1', '-:1 C5:.5 D5\':.5 E5:1 C5:1', 'B4:1.5 G4:.5 D4:1 -:1', 'G4:.5 B4:.5 D5:2 -:1'), last: { 4: 'E5:1 A5!:2 -:1', 7: 'C5:.5 E5:.5 B5!:1.5 A5\':.5 E5:1' }, again: { 4: 'E4:.5 G4:.5 A4:1.5 -:.5 G4:.5 E4\':.5', 5: 'A4:.5 A4\':.5 C5:.5 D5:1 C5\':.5 A4:1' } },
      { lead: 'real-tenor-sax', echo: 'real-oohs', chords: 'Am | Em7 | Fmaj7 | Dm7 | Am | Em7 | Fmaj7 | E7', verse: 'Fmaj7 | Fmaj7 | Em7 | Em7 | Dm7 | Dm7 | E7 | E7',
        pre: { chords: 'Dm7 | Dm7 | E7 | E7', tune: bars('A4:.5 -:.5 A4:.5 D5:1 A4:.5 -:1', 'A4:.5 -:.5 A4:.5 D5:1 C5:.5 -:1', 'G#4:.5 -:.5 G#4:.5 D5:1 B4:.5 -:1', 'B4:.5 -:.5 B4:.5 D5:1 -:1.5'), again: { 2: 'C5:.5 -:.5 A4:.5 F4:1 A4:.5 -:1', 4: 'D5:.5 -:.5 D5:.5 B4:1 -:.5 B4:.5 D5:.5' } },
        hook: bars('-:.5 C5:.5 -:.5 C5:.5 D5\':.5 E5!:1 C5:.5', 'B4:.5 D5:.5 E5:2 -:1', '-:.5 C5:.5 -:.5 C5:.5 D5\':.5 F5!:1 E5:.5', 'D5:.5 C5\':.5 A4:2 -:1', '-:.5 C5:.5 -:.5 C5:.5 E5\':.5 G5!:1 E5:.5', 'B4:.5 D5:.5 E5:2 -:1', '-:.5 C5:.5 -:.5 C5:.5 E5:.5 F5\':.5 A5!:1', 'G#5:3 -:1'),
        answer: bars('-:4', '-:2 G5\':1 E5:1', '-:4', '-:2 F5\':1 A5:1', '-:4', '-:2 D5\':1 G5:1', '-:4', '-:2 E5\':.5 G#5:.5 B5:1'),
        tune: bars('C5:1.5 A4\':.5 F4:1 -:1', '-:1.5 A4:.5 C5:.5 D5\':.5 C5:1', 'B4:1.5 G4\':.5 E4:1 -:1', '-:1.5 G4:.5 B4:.5 C5\':.5 B4:1', 'A4:.5 A4\':.5 D5:1 C5:.5 A4:1.5', 'F4:1 A4:2 -:1', '-:.5 G#4:.5 B4:1 B4\':.5 D5:1.5', 'B4:1 E4:2 -:1'), last: { 4: 'D5:.5 F5\':.5 A5:2 -:1', 7: '-:.5 C5:.5 F5:.5 A5!:.5 A5\':.5 G#5:.5 E5:1', 8: 'A5:2.5 -:1.5' }, end: 'Fmaj7 E7 | Am7', again: { 3: 'B4:.5 C5\':.5 B4:.5 G4:1 E4\':.5 G4:1', 6: 'F4:.5 A4:.5 C5:1 A4:1.5 -:.5' } }],
  },
  ...MORE,
  ...LAST,
};

const later = l => l.length === BARS ? [...l.slice(4), ...l.slice(4)] : l, BARS = 8;
const TOP = l => Math.max(...[...l.matchAll(/([A-G][#b]?)(\d)/g)].map(m => PITCH[m[1]] + 12 * m[2])), PITCH = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
// An answer above the tune takes its highest note away before it comes.
const beneath = (answer, tune) => TOP(answer) > TOP(tune) - 4 ? answer.replace(/([A-G][#b]?)(\d)/g, (_, n, o) => `${n}${o - 1}`) : answer;
// Four bars that climb and stop short, so that the hook comes into a silence.
const PRE = { bass: ['r!:1 r:1 r:1 r:1', 'r!:1 r:1 r:1 r:1', 'r!:.5 r:.5 r:.5 r:.5 r:.5 r:.5 r:.5 r:.5', 'r!:2.5 -:1.5'], chords: ['c\':2 c\':2', 'c\':2 c\':2', 'c:1 c:1 c:1 c:1', 'c!:2.5 -:1.5'], keys: ['1\':1 2\':1 3\':1 2\':1', '1\':1 2\':1 3\':1 2\':1', '1\':.5 2\':.5 3:.5 2\':.5 1\':.5 2\':.5 3:.5 2:.5', 'c:2.5 -:1.5'], pad: ['c\':4', 'c\':4', 'c:4', 'c:2.5 -:1.5'] };
const END = { bass: ['r!:2 r:2', 'r!:3 -:1'], chords: ['c:2 c:1.5 -:.5', 'c!:3 -:1'], keys: ['-:4', '-:4'], pad: ['c\':2 c\':2', 'c\':4'] };
// The last hook ends on the home chord (`end`: its last two bars); the others stay open so that the song goes on.
const changed = (tune, again = {}) => tune.split(' | ').map((b, i) => again[i + 1] || b).join(' | ');
// The second verse goes on where the first one ended up: everybody from its first bar on, and the tune turns another way twice. The second build starts almost without drums.
export const kitOf = seed => ({ ...seed.kit, build2: Object.fromEntries(Object.entries(seed.kit.build).map(([row, t], i) => { const l = t.split('|'); return [row, [i ? NONE : l[0], i ? NONE : l[0], l[0], l.at(-1)].join('|')]; })), verse2: Object.fromEntries(Object.entries(seed.kit.verse).map(([row, t]) => [row, later(t.split('|')).join('|')])), build: Object.fromEntries(Object.entries(seed.kit.build).map(([row, t]) => { const l = t.split('|'); return [row, [l[0], l[0], l[0], l.at(-1)].join('|')]; })) });
/** one of the turns of a seed as the parts of a style: what the loop plays (`line`), and what lies ready beside it */
export function partsOf(seed, turn, key) {
  const t = seed.turns[turn % seed.turns.length], scale = new Set(parseKey(key).pcs), home = t.end ? [...t.chords.split('|').slice(0, 6), t.end].join('|') : t.chords;
  return seed.parts.flatMap(({ hook, verse, ornament, tune, answer, low, high, voices, ...p }) => {
    const range = { low, high, voices, scale }, by = p.role === 'bass' ? walk : comp;
    if (tune) return [{ ...p, voice: t.lead || p.voice, line: t.hook, verse: t.tune, verse2: changed(t.tune, t.again), pre: t.pre.tune, pre2: changed(t.pre.tune, t.pre.again), last: changed(t.hook, t.last) }]; if (answer) { const line = beneath(t.answer, t.hook); return [{ ...p, voice: t.echo || p.voice, line, harmony: below(t.hook, t.chords, line), last: `${line.split(' | ').slice(0, 6).join(' | ')} | -:4 | -:4`, under: below(changed(t.hook, t.last), home, `${line.split(' | ').slice(0, 6).join(' | ')} | -:4 | -:4`) }]; } if (ornament) return [{ ...p, ornament: by(ornament, t.chords, range) }];
    return [{ ...p, voice: (p.role === 'keys' && t.keys) || p.voice, line: by(hook, t.chords, range), ...(t.end ? { last: by([...Array.from({ length: 6 }, (_, i) => hook[i % hook.length]), ...END[p.role]], home, range) } : {}), ...(verse ? { verse: by(verse, t.verse, range), verse2: by(later(verse), t.verse, range), pre: by((seed.pre || {})[p.role] || PRE[p.role], t.pre.chords, range) } : {}) }];
  });
}
