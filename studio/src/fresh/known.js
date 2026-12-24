// Old tunes everybody knows, all in the public domain, note:length. A list finds only what is on it, so readers still go over samples (rack/README.md, "Likeness").
const KNOWN = {
  'Frère Jacques': 'F4:1 G4:1 A4:1 F4:1 F4:1 G4:1 A4:1 F4:1 A4:1 Bb4:1 C5:2 A4:1 Bb4:1 C5:2 C5:.5 D5:.5 C5:.5 Bb4:.5 A4:1 F4:1',
  'Ode to Joy': 'F#4:1 F#4:1 G4:1 A4:1 A4:1 G4:1 F#4:1 E4:1 D4:1 D4:1 E4:1 F#4:1 F#4:1.5 E4:.5 E4:2',
  Greensleeves: 'A4:1 C5:2 D5:1 E5:1.5 F5:.5 E5:1 D5:2 B4:1 G4:1.5 A4:.5 B4:1 C5:2 A4:1 A4:1.5 G#4:.5 A4:1 B4:2',
  'Auld Lang Syne': 'C4:1 F4:1.5 F4:.5 F4:1 A4:1 G4:1.5 F4:.5 G4:1 A4:1 F4:1.5 F4:.5 A4:1 C5:1 D5:3',
  'Twinkle, Twinkle': 'C4:1 C4:1 G4:1 G4:1 A4:1 A4:1 G4:2 F4:1 F4:1 E4:1 E4:1 D4:1 D4:1 C4:2',
  'Happy Birthday': 'C4:.75 C4:.25 D4:1 C4:1 F4:1 E4:2 C4:.75 C4:.25 D4:1 C4:1 G4:1 F4:2 C4:.75 C4:.25 C5:1 A4:1 F4:1 E4:1 D4:1',
  'Mary Had a Little Lamb': 'E4:1 D4:1 C4:1 D4:1 E4:1 E4:1 E4:2 D4:1 D4:1 D4:2 E4:1 G4:1 G4:2',
  'Jingle Bells': 'E4:1 E4:1 E4:2 E4:1 E4:1 E4:2 E4:1 G4:1 C4:1.5 D4:.5 E4:4 F4:1 F4:1 F4:1.5 F4:.5 F4:1 E4:1 E4:1',
  'Star-Spangled Banner': 'G4:.75 E4:.25 C4:1 E4:1 G4:1 C5:2 E5:.75 D5:.25 C5:1 E4:1 F#4:1 G4:2',
  'La Marseillaise': 'D4:.25 D4:.75 D4:.25 G4:1 G4:1 A4:1 A4:1 D5:1.5 B4:.5 G4:.75 G4:.25 B4:.75 G4:.25 E4:1 C5:2 A4:.75 F#4:.25 G4:2',
  'God Save the King': 'G4:1 G4:1 A4:1 F#4:1.5 G4:.5 A4:1 B4:1 B4:1 C5:1 B4:1.5 A4:.5 G4:1 A4:1 G4:1 F#4:1 G4:3',
  'Bella ciao': 'E4:.5 A4:.5 B4:.5 C5:.5 A4:2 E4:.5 A4:.5 B4:.5 C5:.5 A4:2 E4:.5 A4:.5 B4:.5 C5:1 B4:.5 A4:.5 C5:1 B4:.5 A4:.5 E5:1 E5:1 E5:1',
  Korobeiniki: 'E5:1 B4:.5 C5:.5 D5:1 C5:.5 B4:.5 A4:1 A4:.5 C5:.5 E5:1 D5:.5 C5:.5 B4:1.5 C5:.5 D5:1 E5:1 C5:1 A4:1 A4:2',
  'Surprise Symphony': 'C4:.5 C4:.5 E4:.5 E4:.5 G4:.5 G4:.5 E4:1 F4:.5 F4:.5 D4:.5 D4:.5 B3:.5 B3:.5 G3:1',
  'Camptown Races': 'G4:.5 G4:.5 E4:.5 G4:.5 A4:.5 G4:.5 E4:1 E4:.5 D4:1.5 E4:.5 D4:1.5',
  'Brahms’ Lullaby': 'E4:.5 E4:.5 G4:1.5 E4:.5 E4:1 G4:1.5 E4:.5 G4:.5 C5:1 B4:1.5 A4:.5 A4:1 G4:1 D4:.5 E4:.5 F4:1 D4:1',
  'God Rest Ye Merry': 'E4:1 E4:1 B4:1 B4:1 A4:1 G4:1 F#4:1 E4:1 D4:1 E4:1 F#4:1 G4:1 A4:1 B4:3',
  'Amazing Grace': 'D4:1 G4:2 B4:.5 G4:.5 B4:2 A4:1 G4:2 E4:1 D4:2 D4:1 G4:2 B4:.5 G4:.5 B4:2 A4:1 D5:3',
  'When the Saints': 'C4:1 E4:1 F4:1 G4:5 C4:1 E4:1 F4:1 G4:5 C4:1 E4:1 F4:1 G4:2 E4:2 C4:2 E4:2 D4:5',
  'Silent Night': 'G4:1.5 A4:.5 G4:1 E4:3 G4:1.5 A4:.5 G4:1 E4:3 D5:2 D5:1 B4:3 C5:2 C5:1 G4:3',
  'Für Elise': 'E5:.5 D#5:.5 E5:.5 D#5:.5 E5:.5 B4:.5 D5:.5 C5:.5 A4:1.5 C4:.5 E4:.5 A4:.5 B4:1.5',
  'Yankee Doodle': 'C4:.5 C4:.5 D4:.5 E4:.5 C4:.5 E4:.5 D4:1 C4:.5 C4:.5 D4:.5 E4:.5 C4:1 B3:1 C4:.5 C4:.5 D4:.5 E4:.5 F4:.5 E4:.5 D4:.5 C4:.5 B3:.5 G3:.5 A3:.5 B3:.5 C4:1 C4:1',
  'London Bridge': 'G4:.75 A4:.25 G4:.5 F4:.5 E4:.5 F4:.5 G4:1 D4:.5 E4:.5 F4:1 E4:.5 F4:.5 G4:1',
  'Oh! Susanna': 'C4:.25 D4:.25 E4:.5 G4:.5 G4:.75 A4:.25 G4:.5 E4:.5 C4:.75 D4:.25 E4:.5 E4:.5 D4:.5 C4:.5 D4:1.5',
  'Scarborough Fair': 'D4:2 D4:1 A4:2 A4:1 E4:1.5 F4:.5 E4:1 D4:3 A4:1 C5:1 D5:2 C5:1 A4:1 B4:1 G4:1 A4:3',
  'Joy to the World': 'C5:1 B4:.75 A4:.25 G4:1.5 F4:.5 E4:1 D4:1 C4:1.5 G4:.5 A4:1.5 A4:.5 B4:1.5 B4:.5 C5:3',
  'Deck the Halls': 'G4:1.5 F4:.5 E4:1 D4:1 C4:1 D4:1 E4:1 C4:1 D4:.5 E4:.5 F4:.5 D4:.5 E4:1.5 D4:.5 C4:1 B3:1 C4:2',
  'We Wish You a Merry Christmas': 'C4:1 F4:1 F4:.5 G4:.5 F4:.5 E4:.5 D4:1 D4:1 D4:1 G4:1 G4:.5 A4:.5 G4:.5 F4:.5 E4:1 C4:1 C4:1 A4:1 A4:.5 Bb4:.5 A4:.5 G4:.5 F4:1 D4:1',
  'Eine kleine Nachtmusik': 'G4:1 D4:.5 G4:1 D4:.5 G4:.5 D4:.5 G4:.5 B4:.5 D5:1 C5:1 A4:.5 C5:1 A4:.5 C5:.5 A4:.5 F#4:.5 A4:.5 D4:1',
  'Row, Row, Row Your Boat': 'C4:1 C4:1 C4:.67 D4:.33 E4:1 E4:.67 D4:.33 E4:.67 F4:.33 G4:2',
  'Old MacDonald': 'F4:1 F4:1 F4:1 C4:1 D4:1 D4:1 C4:2 A4:1 A4:1 G4:1 G4:1 F4:2',
  'Swan Lake': 'F#5:2 B4:.5 C#5:.5 D5:.5 E5:.5 F#5:1.5 D5:.5 F#5:1.5 D5:.5 F#5:1.5 B4:.5 D5:.5 B4:.5 G4:.5 D5:.5 B4:2',
  'O Tannenbaum': 'C4:.5 F4:.75 F4:.25 F4:1 G4:.5 A4:.75 A4:.25 A4:1.5 A4:.5 G4:.5 A4:.5 Bb4:1 E4:1 G4:1 F4:1',
  'Kumbaya': 'C4:1 E4:1 G4:1.5 G4:.5 G4:1 A4:1 A4:1 G4:3 C4:1 E4:1 G4:1.5 G4:.5 G4:1 F4:1 E4:1 D4:3',
};
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, number = name => { const [, l, sign, o] = /^([A-G])([#b]?)(\d)$/.exec(name); return PC[l] + (sign === '#') - (sign === 'b') + 12 * (+o + 1); };
const steps = notes => notes.slice(1).map((m, i) => [m.n - notes[i].n, m.t - notes[i].t]);
const TUNES = Object.entries(KNOWN).map(([name, text]) => { let t = 0; return { name, steps: steps(text.split(' ').map(x => { const [n, l] = x.split(':'), note = { t, n: number(n) }; t += +l; return note; })) }; });
const RUN = 6, LONG = 9, same = (a, b, scale) => Math.abs(a - b * scale) < 0.06;
// scales, broken chords on even notes and one note said again are in everything
const plain = l => new Set(l.map(([, d]) => d.toFixed(2))).size === 1 && (l.every(([n]) => n > 0) || l.every(([n]) => n < 0)) || l.filter(([n]) => !n).length >= l.length - 1;
/** the known tune a line runs along with, in any key and at half, the same or double speed: six steps with their rhythm, or nine without it */
export function reminds(notes) {
  const own = steps(notes); for (const { name, steps: k } of TUNES) for (let i = 0; i + RUN <= own.length; i++) for (let j = 0; j + RUN <= k.length; j++) {
    let n = 0; while (own[i + n] && k[j + n] && own[i + n][0] === k[j + n][0]) n++; if (n < RUN) continue; const part = own.slice(i, i + n); if (plain(part)) continue; if (n >= LONG) return name;
    for (const scale of [0.5, 1, 2]) for (let a = 0; a + RUN <= n; a++) if (Array.from({ length: RUN }, (_, x) => same(own[i + a + x][1], k[j + a + x][1], scale)).every(Boolean)) return name;
  }
  return null;
}
export const KNOWN_TUNES = TUNES.map(t => t.name);
