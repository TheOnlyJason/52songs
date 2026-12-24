// What people call things, from other programs and from daily speech -> words that are in the names here
const SAID = {
  volume: 'level loudness', louder: 'level', quieter: 'level', softer: 'level softer', gain: 'level', speed: 'tempo', bpm: 'tempo', faster: 'tempo', slower: 'tempo', cycle: 'repeat', loop: 'repeat loop', again: 'repeat', silence: 'mute', silent: 'mute', erase: 'delete', remove: 'delete remove', clone: 'duplicate', double: 'duplicate', slice: 'split', razor: 'split', chop: 'split', scissors: 'split', quantize: 'straighten', quantise: 'straighten', tight: 'straighten', transpose: 'pitch octave', semitone: 'pitch', key: 'key', scale: 'key', snap: 'grid', magnet: 'grid', pen: 'pencil', draw: 'pencil', brush: 'pencil',
  playlist: 'timeline', arrangement: 'timeline arranger', piano: 'notes', roll: 'notes', midi: 'notes midi', melody: 'notes', editor: 'notes', step: 'channel', steps: 'channel', sequencer: 'channel', drum: 'channel drums', beat: 'channel beat', pads: 'channel', console: 'mixer', fader: 'mixer', eq: 'mixer', equalizer: 'mixer', equaliser: 'mixer', reverb: 'mixer', delay: 'mixer', echo: 'mixer', compressor: 'mixer', effect: 'mixer', effects: 'mixer', fx: 'mixer', plugin: 'mixer', pan: 'mixer',
  ai: 'claude', chat: 'claude', ask: 'claude', assistant: 'claude', preset: 'sound', presets: 'sound', sample: 'sound', samples: 'sound', instrument: 'sound', instruments: 'sound', library: 'sound', browser: 'sound', flex: 'sound', synth: 'sound', autotune: 'pitch', 'auto-tune': 'pitch', newtone: 'pitch', 'gross': 'pitch', stutter: 'pitch', slide: 'pitch', glide: 'pitch', bend: 'pitch slides', tune: 'pitch', stem: 'stem', stems: 'stem', acapella: 'stem', vocals: 'stem vocal', karaoke: 'stem words', lyrics: 'words', lyric: 'words', text: 'words', syllable: 'words', syllables: 'words', rhyme: 'words', rhymes: 'words', isolate: 'stem', extract: 'stem', microphone: 'recording', mic: 'recording', record: 'recording', sing: 'recording', guitar: 'recording guitar', hum: 'recording jam', band: 'jam', improvise: 'jam',
  mastering: 'doctor', master: 'doctor mixer', mix: 'doctor mixer', check: 'doctor', muddy: 'doctor', clash: 'doctor', structure: 'arranger', sections: 'arranger', outro: 'arranger outro', intro: 'arranger intro', chords: 'brain', habits: 'brain', facts: 'brain', ab: 'original takes', compare: 'original takes', diff: 'takes', backup: 'versions', revert: 'original undo', back: 'undo', save: 'export', export: 'mp3 wav files', history: 'versions takes', bounce: 'mp3', render: 'mp3', download: 'mp3 export', wav: 'mp3 export', share: 'mp3 export', new: 'new', open: 'open song', shortcuts: 'help', keys: 'help', keyboard: 'help', manual: 'help', tutorial: 'help', hook: 'chorus hook', drop: 'chorus hook', start: 'start play', rewind: 'start', 'playhead': 'playhead', metronome: 'recording',
};
export const plain = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9#+-]+/g, ' ').trim();
const near = (a, b) => {   // one letter wrong, missing, too many, or two swapped
  if (Math.abs(a.length - b.length) > 1 || a[0] !== b[0]) return false; let i = 0; while (i < a.length && a[i] === b[i]) i++; if (i === a.length && i === b.length) return true;
  const x = a.slice(i), y = b.slice(i); return x.slice(1) === y.slice(1) || x === y.slice(1) || x.slice(1) === y || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2));
};
const fits = (w, words) => { let best = 0; for (const [i, x] of words.entries()) { const first = i ? 0 : 0.4, v = x === w ? 4 + first : x.startsWith(w) ? 3 + first : w.length > 3 && [x, x.slice(0, w.length - 1), x.slice(0, w.length), x.slice(0, w.length + 1)].some(y => near(w, y)) ? 1.4 : w.length > 2 && x.includes(w) ? 1.2 : 0; if (v > best) best = v; } return best; };
const FILLER = new Set(['the', 'a', 'an', 'to', 'of', 'my', 'this', 'it', 'please', 'make', 'show', 'me', 'go']);

/** entries: [{id, label, words?, near?: it belongs to what is selected}]; used: {ids: {id: {n, at}}, said: {typed: id}}. Best first, each with its score */
export function rank(entries, typed, used = {}, now = Date.now()) {
  const q = plain(typed), all = q.split(' ').filter(Boolean), asked = all.filter(w => !FILLER.has(w)), ws = asked.length ? asked : all, often = e => { const u = used.ids?.[e.id]; return u ? Math.min(1.5, Math.log2(1 + u.n) * 0.5) * 0.5 ** ((now - u.at) / (30 * 864e5)) : 0; };
  const list = []; for (const [i, e] of entries.entries()) {
    const label = plain(e.label), names = label.split(' '), more = plain(e.words || '').split(' ').filter(Boolean); let s = 0, all_ = true;
    for (const w of ws) { const said = Object.hasOwn(SAID, w) ? SAID[w].split(' ') : [], v = Math.max(fits(w, names), fits(w, more) * 0.8, ...said.map((x, k) => fits(x, names) * (0.72 - 0.06 * k))); if (!v) { all_ = false; break; } s += v; }
    if (!all_) continue; if (ws.length) { s /= ws.length; if (label === q) s += 3; else if (ws.length > 1 && ` ${plain(e.words || '')} `.includes(` ${ws.join(' ')} `)) s += 1.5; else if (label.startsWith(q)) s += 1; s -= Math.min(names.length, 9) * 0.06; }
    s += often(e) + (e.near ? 0.5 : 0) + (q && used.said?.[q] === e.id ? 2.5 : 0); list.push({ ...e, score: s, i });
  }
  return list.sort((a, b) => b.score - a.score || a.i - b.i);
}
/** numbers that mean something by themselves: "bar 35", "35", "140 bpm", "tempo 92" */
export function numbers(typed) {
  const q = plain(typed), n = /(\d+(?:[.,]\d+)?)/.exec(String(typed)), v = n && parseFloat(n[1].replace(',', '.')); if (!n) return {}; const rest = q.replace(/\d+( \d+)?/, '').trim(), says = l => l.some(w => rest && w.startsWith(rest));
  return { bar: (!rest || says(['bar', 'go to bar', 'to bar'])) && Number.isInteger(v) && v > 0 ? v : null, tempo: (!rest || says(['bpm', 'tempo', 'speed'])) && v >= 40 && v <= 260 ? v : null };
}
/** what was chosen for what was typed */
export function learnt(used, id, typed, now = Date.now()) {
  const q = plain(typed), ids = { ...used.ids, [id]: { n: Math.min((used.ids?.[id]?.n || 0) + 1, 50), at: now } }, said = q ? { ...used.said, [q]: id } : { ...used.said }, cut = (o, n, at) => Object.fromEntries(Object.entries(o).sort(at).slice(0, n)); return { ids: cut(ids, 150, (a, b) => b[1].at - a[1].at), said: Object.fromEntries(Object.entries(said).slice(-150)) };
}
