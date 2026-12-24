// measured by test/tools/fresh-levels.cjs: the factor that makes an instrument as loud as the one a part was mixed with
export const LEVELS = {
 "trap": {
  "Melody": { "bell": 2.16, "real-grand": 2.33, "real-pan-flute": 1.52, "synthPluck": 1.84, "real-kalimba": 1.99, "real-harp": 2.53 },
  "Keys": { "real-grand-dark": 1.35, "real-kalimba": 1.19, "real-tine": 1.14, "real-nylon": 1.18 },
  "Dark choir": { "padChoir": 0.91, "real-choir": 0.37, "real-strings-slow": 0.55 },
  "Second tune": { "real-clarinet": 2.12, "synthPluck": 3.31, "bell": 3.49, "real-kalimba": 2.11, "leadSquare": 3.5, "real-harp": 2.84 },
  "Glass run": { "real-celesta": 1.29, "bell": 1.5, "synthPluck": 1.38, "real-kalimba": 0.9, "real-harp": 1.26 }
 },
 "pop": {
  "Bass": { "real-finger-bass": 1.02, "real-pick-bass": 1.05, "real-pop-bass": 0.97 },
  "Melody": { "leadVoice": 2.34, "real-alto-sax": 1.79, "synthPluck": 2.61, "real-grand": 3.16, "real-clean-guitar": 1.91 },
  "Guitar": { "real-clean-guitar": 1.95, "real-nylon": 2.36, "real-tine": 2.29, "synthPluck": 3.44 },
  "Soft pad": { "padWarm": 1.42, "real-strings-slow": 0.49, "real-choir": 0.34 },
  "Second tune": { "real-oohs": 3.32, "real-strings-fast": 5.4, "synthPluck": 3.12, "real-clean-guitar": 1.67 },
  "Glockenspiel": { "real-celesta": 1.56, "real-vibraphone": 1.56, "real-glockenspiel": 2.09, "bell": 1.45 }
 },
 "lofi": {
  "Melody": { "real-vibraphone": 2.81, "real-muted-trumpet": 1.33, "real-jazz-guitar": 2.06, "real-flute": 1.54, "real-tenor-sax": 1.13, "real-kalimba": 2.4 },
  "Nylon guitar": { "real-nylon": 2.69, "real-harp": 3.32, "real-jazz-guitar": 8.39 },
  "Second tune": { "real-clarinet": 2.73, "real-vibraphone": 4.22, "real-alto-sax": 2.89, "real-flute": 3.13, "real-nylon": 3.62 },
  "Kalimba": { "real-kalimba": 1.74, "real-celesta": 2.2, "real-harp": 2.36, "real-vibraphone": 2.16 }
 },
 "house": {
  "Melody": { "synthPluck": 2.29, "real-marimba": 3.25, "leadVoice": 2.05, "real-grand": 2.74, "real-vibraphone": 2.69, "leadSquare": 2.41 },
  "Piano": { "real-grand": 0.7, "real-tine": 0.53, "organStab": 0.96 },
  "Organ": { "organStab": 4.03, "synthPluck": 2.98, "real-tine": 1.95 },
  "Second tune": { "real-strings-fast": 6.52, "synthPluck": 3.6, "organStab": 4.3, "real-marimba": 3.22 },
  "Bell": { "real-vibraphone": 1.3, "bell": 1.39, "synthPluck": 1.36 }
 },
 "rnb": {
  "Melody": { "leadVoice": 2.6, "real-alto-sax": 2.01, "real-tine": 2.88, "real-clean-guitar": 2.36, "real-flute": 2.04 },
  "Clean guitar": { "real-clean-guitar": 2.21, "real-nylon": 2.6, "real-harp": 3.2 },
  "Soft voices": { "padChoir": 0.8, "real-strings-slow": 0.52, "real-choir": 0.35 },
  "Second tune": { "real-oohs": 3.89, "real-tine": 2.3, "real-clean-guitar": 1.98, "real-harp": 3.46 },
  "Harp": { "real-harp": 2.09, "real-celesta": 1.96, "real-kalimba": 1.48, "bell": 1.77 }
 },
 "boombap": {
  "Melody": { "real-muted-trumpet": 1.62, "real-vibraphone": 3.43, "real-tenor-sax": 1.38, "real-flute": 1.88, "real-jazz-guitar": 2.37, "real-tine": 2.48 },
  "Piano chops": { "real-grand": 1.5, "real-tine": 1.11 },
  "Jazz guitar": { "real-jazz-guitar": 7.76, "real-harp": 3.08, "real-nylon": 2.45 },
  "Second tune": { "real-clarinet": 2.57, "real-vibraphone": 3.93, "real-muted-trumpet": 2.54, "real-strings-fast": 7.24, "real-jazz-guitar": 10.6 },
  "Harp": { "real-harp": 1.84, "real-vibraphone": 1.84, "real-celesta": 1.82 }
 },
 "drill": {
  "Melody": { "real-grand-dark": 2.46, "bell": 2.45, "real-violin": 2.67, "real-choir": 1.76, "real-harp": 2.69, "synthPluck": 2.09 },
  "Bells": { "real-celesta": 4.12, "bell": 4.34, "real-harp": 4.14, "real-grand-dark": 3.68 },
  "Choir": { "real-choir": 0.38, "padChoir": 0.93, "real-strings-slow": 0.58 },
  "Second tune": { "real-oohs": 4.17, "bell": 4.43, "real-choir": 3.81, "real-violin": 5.2, "synthPluck": 4.03 },
  "Glockenspiel": { "real-glockenspiel": 4.17, "bell": 1.96, "synthPluck": 1.72, "real-harp": 3.85 }
 },
 "afro": {
  "Melody": { "real-marimba": 3.8, "real-alto-sax": 1.83, "real-pan-flute": 1.96, "real-kalimba": 2.74, "real-clean-guitar": 1.93, "leadVoice": 2.65 },
  "Nylon guitar": { "real-nylon": 0.93, "real-clean-guitar": 0.76, "real-kalimba": 0.87 },
  "Second tune": { "real-oohs": 4.03, "real-marimba": 3.49, "real-kalimba": 2.52, "real-nylon": 2.64 },
  "Kalimba": { "real-kalimba": 1.4, "real-marimba": 2.14, "real-vibraphone": 2.11 }
 },
 "reggaeton": {
  "Melody": { "real-muted-trumpet": 2.34, "synthPluck": 4.16, "real-pan-flute": 2.87, "real-nylon": 3.81, "leadSquare": 3.86, "real-marimba": 5.57 },
  "Nylon guitar": { "real-nylon": 1.14, "real-clean-guitar": 0.9 },
  "Marimba": { "real-marimba": 1.99, "synthPluck": 2.07, "real-kalimba": 1.51 },
  "Second tune": { "real-oohs": 4.57, "synthPluck": 4.38, "real-nylon": 3.01, "real-marimba": 4.08 },
  "Glockenspiel": { "real-glockenspiel": 5.07, "bell": 2.25 }
 },
 "poppunk": {
  "Lead guitar": { "real-overdrive": 5.13, "real-clean-guitar": 4.93, "leadSaw": 5.45 },
  "Second tune": { "real-oohs": 4.03, "real-clean-guitar": 2.18 }
 },
 "ballad": {
  "Melody": { "leadVoice": 1.99, "real-violin": 2.2, "real-english-horn": 0.76, "real-cello": 1.92, "real-flute": 1.47, "real-oohs": 3.35 },
  "Harp": { "real-harp": 7.42, "real-nylon": 5.42 },
  "Second tune": { "real-cello": 5.69, "real-violin": 6.55, "real-oohs": 7.71, "real-clarinet": 3.92 },
  "Celesta": { "real-celesta": 2.82, "real-harp": 3.25, "bell": 2.17 }
 },
 "synthwave": {
  "Lead": { "leadSaw": 1.64, "leadSquare": 2.19, "leadVoice": 2.07, "synthPluck": 2.29 },
  "Arpeggio": { "arp": 5.01, "synthPluck": 2.04 },
  "Second tune": { "leadSquare": 5.31, "leadSaw": 4.03, "synthPluck": 5.68 },
  "Bells": { "real-celesta": 1.72, "bell": 1.47 }
 },
 "dnb": {
  "Melody": { "leadVoice": 1.84, "real-vibraphone": 2.4, "real-oohs": 3.11, "synthPluck": 1.8, "bell": 2.37, "real-grand": 2.42 },
  "Electric piano": { "real-tine": 0.77, "real-grand": 0.93 },
  "Marimba": { "real-marimba": 2.46, "synthPluck": 2.12, "real-kalimba": 1.83 },
  "Second tune": { "real-clarinet": 3.47, "real-oohs": 5.24, "synthPluck": 4.81, "bell": 5.58, "real-vibraphone": 4.05 },
  "Celesta": { "real-celesta": 1.6, "bell": 1.4 }
 },
 "disco": {
  "Melody": { "real-strings-fast": 3.2, "real-alto-sax": 1.84, "real-flute": 1.87, "leadSaw": 1.97, "synthPluck": 2.62 },
  "Electric piano": { "real-tine": 1.03, "real-grand": 1.42 },
  "Second tune": { "real-brass-section": 3.2, "real-strings-fast": 9.74, "real-oohs": 6.16 },
  "Glockenspiel": { "real-glockenspiel": 4.47, "bell": 2.22 }
 },
 "amapiano": {
  "Melody": { "real-flute": 1.66, "real-alto-sax": 1.63, "real-vibraphone": 2.76, "leadVoice": 2.21, "real-marimba": 3.19, "real-pan-flute": 1.74 },
  "Piano": { "real-grand": 1.23, "real-tine": 0.95 },
  "Marimba": { "real-marimba": 3.55, "real-kalimba": 2.54 },
  "Second tune": { "real-oohs": 4.08, "real-marimba": 3.53, "real-vibraphone": 3.15, "synthPluck": 3.82 },
  "Kalimba": { "real-kalimba": 1.43, "real-vibraphone": 2.18 }
 },
 "folk": {
  "Melody": { "real-flute": 1.55, "real-harmonica": 1.85, "real-violin": 2.33, "real-pan-flute": 1.62, "real-oohs": 3.37, "real-accordion": 2.33 },
  "Banjo": { "real-banjo": 1.26, "real-nylon": 1.54, "real-clean-guitar": 1.22 },
  "Accordion": { "real-accordion": 1.38, "real-strings-slow": 1 },
  "Second tune": { "real-oohs": 5.07, "real-clarinet": 2.74, "real-violin": 4.95, "real-harmonica": 3.35 }
 }
};
