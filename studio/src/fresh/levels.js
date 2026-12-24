// measured by test/tools/fresh-levels.cjs: the factor that makes an instrument as loud as the one a part was mixed with
export const LEVELS = {
 "trap": {
  "Melody": { "bell": 2.16, "real-grand": 1.97, "real-pan-flute": 1.12, "synthPluck": 1.89, "real-kalimba": 1.3, "real-harp": 1.65 },
  "Keys": { "real-grand-dark": 1.52, "real-kalimba": 1.42, "real-tine": 1.29, "real-nylon": 1.32 },
  "Dark choir": { "padChoir": 0.83, "real-choir": 0.27, "real-strings-slow": 0.41 },
  "Second tune": { "real-clarinet": 1.04, "synthPluck": 1.87, "bell": 1.83, "real-kalimba": 1.11, "leadSquare": 1.85, "real-harp": 1.36 },
  "Glass run": { "real-celesta": 1.16, "bell": 1.62, "synthPluck": 1.14, "real-kalimba": 0.78, "real-harp": 1.1 }
 },
 "pop": {
  "Bass": { "real-finger-bass": 0.94, "real-pick-bass": 0.96, "real-pop-bass": 0.91 },
  "Melody": { "leadVoice": 2.15, "real-alto-sax": 1.41, "synthPluck": 2.2, "real-grand": 2.38, "real-clean-guitar": 1.55 },
  "Guitar": { "real-clean-guitar": 0.95, "real-nylon": 1.31, "real-tine": 1.29, "synthPluck": 1.98 },
  "Soft pad": { "padWarm": 1.32, "real-strings-slow": 0.35, "real-choir": 0.25 },
  "Second tune": { "real-oohs": 1.92, "real-strings-fast": 3.06, "synthPluck": 1.85, "real-clean-guitar": 1.16 },
  "Glockenspiel": { "real-celesta": 2.07, "real-vibraphone": 2.33, "real-glockenspiel": 2.97, "bell": 2.23 }
 },
 "lofi": {
  "Melody": { "real-vibraphone": 2.81, "real-muted-trumpet": 1.97, "real-jazz-guitar": 2.94, "real-flute": 2.41, "real-tenor-sax": 1.83, "real-kalimba": 2.49 },
  "Nylon guitar": { "real-nylon": 1.7, "real-harp": 2.23, "real-jazz-guitar": 5.02 },
  "Second tune": { "real-clarinet": 1.44, "real-vibraphone": 2.28, "real-alto-sax": 1.95, "real-flute": 1.84, "real-nylon": 1.91 },
  "Kalimba": { "real-kalimba": 1.68, "real-celesta": 2.62, "real-harp": 2.36, "real-vibraphone": 2.27 }
 },
 "house": {
  "Melody": { "synthPluck": 2.29, "real-marimba": 2.27, "leadVoice": 2.59, "real-grand": 2.71, "real-vibraphone": 2.01, "leadSquare": 2.35 },
  "Piano": { "real-grand": 0.67, "real-tine": 0.49, "organStab": 0.93 },
  "Organ": { "organStab": 2.86, "synthPluck": 2.29, "real-tine": 1.32 },
  "Second tune": { "real-strings-fast": 2.42, "synthPluck": 1.71, "organStab": 1.93, "real-marimba": 1.4 },
  "Bell": { "real-vibraphone": 1.44, "bell": 1.72, "synthPluck": 1.21 }
 },
 "rnb": {
  "Melody": { "leadVoice": 2.6, "real-alto-sax": 1.86, "real-tine": 2, "real-clean-guitar": 2.35, "real-flute": 1.95 },
  "Clean guitar": { "real-clean-guitar": 1.38, "real-nylon": 1.82, "real-harp": 2.1 },
  "Soft voices": { "padChoir": 0.97, "real-strings-slow": 0.44, "real-choir": 0.32 },
  "Second tune": { "real-oohs": 2.89, "real-tine": 1.81, "real-clean-guitar": 1.64, "real-harp": 2.99 },
  "Harp": { "real-harp": 1.95, "real-celesta": 1.94, "real-kalimba": 1.29, "bell": 1.93 }
 },
 "boombap": {
  "Melody": { "real-muted-trumpet": 1.62, "real-vibraphone": 2.32, "real-tenor-sax": 1.45, "real-flute": 1.94, "real-jazz-guitar": 2.45, "real-tine": 1.73 },
  "Piano chops": { "real-grand": 0.7, "real-tine": 0.52 },
  "Jazz guitar": { "real-jazz-guitar": 5.24, "real-harp": 2.24, "real-nylon": 1.84 },
  "Second tune": { "real-clarinet": 1.16, "real-vibraphone": 1.8, "real-muted-trumpet": 1.31, "real-strings-fast": 3.33, "real-jazz-guitar": 3.83 },
  "Harp": { "real-harp": 1.39, "real-vibraphone": 1.45, "real-celesta": 1.45 }
 },
 "drill": {
  "Melody": { "real-grand-dark": 2.51, "bell": 2.61, "real-violin": 2.75, "real-choir": 1.79, "real-harp": 2.09, "synthPluck": 2.21 },
  "Bells": { "real-celesta": 2.41, "bell": 3.4, "real-harp": 2.39, "real-grand-dark": 2.59 },
  "Choir": { "real-choir": 0.49, "padChoir": 1.43, "real-strings-slow": 0.74 },
  "Second tune": { "real-oohs": 2.12, "bell": 2.26, "real-choir": 1.67, "real-violin": 2.63, "synthPluck": 1.77 },
  "Glockenspiel": { "real-glockenspiel": 3.95, "bell": 2.38, "synthPluck": 1.4, "real-harp": 3.92 }
 },
 "afro": {
  "Melody": { "real-marimba": 4.78, "real-alto-sax": 3.28, "real-pan-flute": 2.63, "real-kalimba": 3.62, "real-clean-guitar": 3.72, "leadVoice": 5.11 },
  "Nylon guitar": { "real-nylon": 1.22, "real-clean-guitar": 1.07, "real-kalimba": 1.15 },
  "Second tune": { "real-oohs": 2.48, "real-marimba": 2.5, "real-kalimba": 1.79, "real-nylon": 1.92 },
  "Kalimba": { "real-kalimba": 1.52, "real-marimba": 2.54, "real-vibraphone": 2.27 }
 },
 "reggaeton": {
  "Melody": { "real-muted-trumpet": 2.34, "synthPluck": 4.33, "real-pan-flute": 2.1, "real-nylon": 3.96, "leadSquare": 4.1, "real-marimba": 3.94 },
  "Nylon guitar": { "real-nylon": 1.02, "real-clean-guitar": 0.84 },
  "Marimba": { "real-marimba": 2.47, "synthPluck": 2.79, "real-kalimba": 1.83 },
  "Second tune": { "real-oohs": 3.35, "synthPluck": 3.99, "real-nylon": 2.5, "real-marimba": 3.06 },
  "Glockenspiel": { "real-glockenspiel": 6.03, "bell": 3.73 }
 },
 "poppunk": {
  "Lead guitar": { "real-overdrive": 5.13, "real-clean-guitar": 4.9, "leadSaw": 5.79 },
  "Second tune": { "real-oohs": 1.95, "real-clean-guitar": 1.05 }
 },
 "ballad": {
  "Melody": { "leadVoice": 1.99, "real-violin": 2.11, "real-english-horn": 0.78, "real-cello": 1.88, "real-flute": 1.45, "real-oohs": 3.12 },
  "Harp": { "real-harp": 1.7, "real-nylon": 1.53 },
  "Second tune": { "real-cello": 1.78, "real-violin": 2.32, "real-oohs": 2.94, "real-clarinet": 1.54 },
  "Celesta": { "real-celesta": 2.35, "real-harp": 2.78, "bell": 1.66 }
 },
 "synthwave": {
  "Lead": { "leadSaw": 1.64, "leadSquare": 2.18, "leadVoice": 2.24, "synthPluck": 2.37 },
  "Arpeggio": { "arp": 5.18, "synthPluck": 2.99 },
  "Second tune": { "leadSquare": 2.22, "leadSaw": 1.67, "synthPluck": 2.25 },
  "Bells": { "real-celesta": 2.07, "bell": 2 }
 },
 "dnb": {
  "Melody": { "leadVoice": 1.84, "real-vibraphone": 1.31, "real-oohs": 2.39, "synthPluck": 1.57, "bell": 1.99, "real-grand": 1.79 },
  "Electric piano": { "real-tine": 0.88, "real-grand": 0.94 },
  "Marimba": { "real-marimba": 2.28, "synthPluck": 2.17, "real-kalimba": 1.69 },
  "Second tune": { "real-clarinet": 1.9, "real-oohs": 2.95, "synthPluck": 2.53, "bell": 3.58, "real-vibraphone": 2.46 },
  "Celesta": { "real-celesta": 3.31, "bell": 3.54 }
 },
 "disco": {
  "Melody": { "real-strings-fast": 3.2, "real-alto-sax": 1.64, "real-flute": 1.74, "leadSaw": 1.85, "synthPluck": 2.51 },
  "Electric piano": { "real-tine": 1.12, "real-grand": 1.4 },
  "Second tune": { "real-brass-section": 1.52, "real-strings-fast": 4.28, "real-oohs": 2.99 },
  "Glockenspiel": { "real-glockenspiel": 5.19, "bell": 3.54 }
 },
 "amapiano": {
  "Melody": { "real-flute": 1.66, "real-alto-sax": 1.59, "real-vibraphone": 1.98, "leadVoice": 2.55, "real-marimba": 2.32, "real-pan-flute": 1.25 },
  "Piano": { "real-grand": 0.57, "real-tine": 0.45 },
  "Marimba": { "real-marimba": 1.52, "real-kalimba": 1.08 },
  "Second tune": { "real-oohs": 2.09, "real-marimba": 1.73, "real-vibraphone": 1.79, "synthPluck": 2.2 },
  "Kalimba": { "real-kalimba": 1.12, "real-vibraphone": 1.96 }
 },
 "folk": {
  "Melody": { "real-flute": 1.55, "real-harmonica": 1.85, "real-violin": 2.42, "real-pan-flute": 1.23, "real-oohs": 3.41, "real-accordion": 2.42 },
  "Banjo": { "real-banjo": 0.94, "real-nylon": 1.25, "real-clean-guitar": 0.9 },
  "Accordion": { "real-accordion": 0.95, "real-strings-slow": 0.54 },
  "Second tune": { "real-oohs": 2.06, "real-clarinet": 1.1, "real-violin": 2.1, "real-harmonica": 1.39 }
 }
};
