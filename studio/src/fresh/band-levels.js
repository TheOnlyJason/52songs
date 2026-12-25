// measured by test/tools/band-levels.cjs: the factor that makes an instrument as loud as the same part of the band the style was mixed with
export const BAND_LEVELS = {
 "rnb": {
  "organ": { "Drums": 0.9, "Finger bass": 0.96, "Tenor sax": 1.06, "Jazz organ": 0.7, "Jazz guitar": 2.86, "Muted trumpet": 1.1 },
  "strings": { "Drums": 0.86, "Upright bass": 1.44, "Melody": 1.92, "Dark piano": 1.23, "Slow strings": 0.28, "Cello": 1.47 },
  "nylon": { "Drums": 1.19, "Deep bass": 0.64, "Flute": 1.42, "Nylon guitar": 1.18, "Kalimba": 1.6 }
 },
 "trap": {
  "strings": { "808": 0.47, "Drums": 0.8, "Violin": 1.9, "Plucked strings": 2.33, "Low strings": 0.38, "Cello": 1.31 },
  "guitar": { "Drums": 0.72, "Round bass": 0.42, "Pan flute": 1.04, "Nylon guitar": 0.89, "Hummed voices": 0.67, "Clarinet": 0.77 },
  "synths": { "Drums": 0.9, "Reese bass": 0.52, "Square lead": 1.74, "Pluck": 1.77, "Wide pad": 1.41, "Bell": 1.3 }
 },
 "lofi": {
  "guitars": { "Drums": 1.39, "Finger bass": 0.83, "Clarinet": 2, "Jazz guitar": 0.64, "Nylon guitar": 1.43, "Vibraphone": 1.63 },
  "piano": { "Drums": 1.36, "Upright bass": 1.28, "Muted trumpet": 1.8, "Dark piano": 0.87, "Slow strings": 0.37, "Flute": 1.22 },
  "toys": { "Drums": 1.79, "Round bass": 0.51, "Pan flute": 1.85, "Kalimba": 0.98, "Marimba": 1.29, "Warm pad": 1.62, "Celesta": 1.6 }
 },
 "ballad": {
  "guitar": { "Drums": 1.72, "Finger bass": 1.35, "Melody": 1.98, "Steel guitar": 0.73, "Accordion": 0.4, "Violin": 1.78 },
  "chapel": { "Drums": 2.28, "Round bass": 0.72, "English horn": 0.64, "Church organ": 0.5, "Choir": 0.2, "Voices": 2.18 },
  "strings": { "Drums": 1.77, "Upright bass": 2.19, "Clarinet": 1.16, "Vibraphone": 1.24, "Slow strings": 0.25, "Cello": 1.49 },
  "night": { "Drums": 1.78, "Finger bass": 1.36, "Harmonica": 1.61, "Electric piano": 0.6, "Nylon guitar": 0.95, "Vibraphone": 1.67 }
 }
};
