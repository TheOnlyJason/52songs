// An FL Studio project (.flp) or score (.fsc): a short head, then a row of events: one byte says what, below 64 one byte follows, below 128 two, below 192 four, above that a counted number.
const E = {
  meterBeats: 17, meterUnit: 18, swing: 11, on: 0, kind: 21, insert: 22, channel: 64, pattern: 65, oldTempo: 66, step: 91, color: 128, root: 135, markerAt: 148, insertColor: 149, patternColor: 150, tempo: 156,
  oldName: 192, patternName: 193, title: 194, sample: 196, version: 199, plugin: 201, name: 203, insertName: 204, markerName: 205, genre: 206, author: 207, levels: 219, notes: 224, mixer: 225, playlist: 233, routes: 235, insertFlags: 236, slot: 98, track: 238, trackName: 239,
};
const KNOWN = new Set(Object.values(E)), KINDS = { 0: 'sampler', 2: 'plugin', 3: 'layer', 4: 'plugin', 5: 'automation' };
/** centre and usual value of FL's own scales */
const LEVEL = 10000, FULL = 12800, MIDDLE = 6400, NOTE = 24, FIRST = 20480, OLD = 24576;
const LAST = 20000, STEP = 0.25, SLIDE = 8, MUTED = 0x2000, clamp = (x, a, b) => Math.min(Math.max(x, a), b), tidy = x => Math.round(x * 1e4) / 1e4;

export class NoProject extends Error {}
const hex = n => `#${[n & 255, n >> 8 & 255, n >> 16 & 255].map(x => x.toString(16).padStart(2, '0')).join('')}`;
const latin = new TextDecoder('windows-1252'), wide = new TextDecoder('utf-16le');
const newer = (version, major, minor) => { const [a, b = 0] = version.split('.').map(Number); return a > major || a === major && b >= minor; };

/** the length of one block of the playlist grew with the versions: the one at which every block has its fixed number in its place */
function blockSize(d) { const v = new DataView(d.buffer, d.byteOffset, d.length); for (const size of [32, 60, 80, 28, 36, 40, 44, 48, 52, 56, 64, 68, 72, 76, 84, 88, 92, 96, 100]) if (d.length % size === 0) { let ok = true; for (let o = 0; o < d.length && ok; o += size) ok = v.getUint16(o + 4, true) === FIRST || size === 32 && v.getUint16(o + 6, true) === OLD; if (ok) return size; } return 0; }

export function readFlp(buffer) {
  const b = new Uint8Array(buffer), v = new DataView(b.buffer, b.byteOffset, b.length), tag = o => String.fromCharCode(...b.subarray(o, o + 4)); if (b.length < 22 || tag(0) !== 'FLhd') throw new NoProject('This is no FL Studio file');
  const head = v.getUint32(4, true), format = v.getInt16(8, true), ppq = v.getUint16(12, true); let o = 8 + head; while (o + 8 <= b.length && tag(o) !== 'FLdt') o += 8 + v.getUint32(o + 4, true); if (o + 8 > b.length || !ppq) throw new NoProject('This FL Studio file is damaged: its contents are missing');
  const said = v.getUint32(o + 4, true), end = Math.min(o + 8 + said, b.length), out = { score: format === 0x10, version: '', ppq, bpm: null, title: '', author: '', genre: '', meter: null, swing: 0, channels: [], patterns: [], blocks: [], tracks: [], inserts: [], markers: [], events: 0, unknown: new Map(), odd: [], cut: o + 8 + said > b.length }; o += 8;
  const channels = new Map(), patterns = new Map(), inserts = new Map(), channelOf = id => { if (!channels.has(id)) channels.set(id, { id, name: '', plugin: '', sample: '', color: null, kind: 'sampler', on: true, vol: 1, pan: 0, insert: null, root: null }); return channels.get(id); }, patternOf = id => { if (!patterns.has(id)) patterns.set(id, { id, name: '', color: null, notes: [] }); return patterns.get(id); }, insertOf = id => { if (!inserts.has(id)) inserts.set(id, { id, name: '', vol: 1, pan: 0, effects: [] }); return inserts.get(id); };
  const words = d => (!out.version || newer(out.version, 11, 5) ? wide : latin).decode(d).replace(/\0.*$/s, '').trim().slice(0, 200);   // two bytes per letter from version 11.5 on
  let channel = null, pattern = null, marker = null, insert = null, called = '', tracks = 0, coarse = null, playlist = null;
  const notes = d => { if (!pattern && out.score) pattern = patternOf(1); if (!pattern) return void out.odd.push('notes without a pattern'); if (d.length % NOTE) out.odd.push('notes of an unknown length'); const w = new DataView(d.buffer, d.byteOffset, d.length); for (let k = 0; k + NOTE <= d.length; k += NOTE) pattern.notes.push({ t: tidy(w.getUint32(k, true) / ppq), l: tidy(w.getUint32(k + 8, true) / ppq), n: w.getUint16(k + 12, true), v: d[k + 21] / 100, p: tidy(clamp((d[k + 20] - 64) / 64, -1, 1)), channel: w.getUint16(k + 6, true), slide: Boolean(w.getUint16(k + 4, true) & SLIDE), color: d[k + 19] & 15, fine: d[k + 16] ? (d[k + 16] - 120) / 10 : 0 }); };
  while (o < end) {
    const id = b[o++], size = id < 64 ? 1 : id < 128 ? 2 : id < 192 ? 4 : null; let n = 0, d = null; out.events++;
    if (size) { if (o + size > end) { out.cut = true; break; } n = size === 1 ? b[o] : size === 2 ? v.getUint16(o, true) : v.getUint32(o, true); o += size; } else { let len = 0, by = 1; for (;;) { if (o >= end) { out.cut = true; break; } const x = b[o++]; len += (x & 127) * by; by *= 128; if (x < 128) break; } if (o + len > end) { out.cut = true; break; } d = b.subarray(o, o + len); o += len; }
    switch (id) {
      case E.channel: channel = channelOf(n); insert = null; break;
      case E.pattern: pattern = patternOf(n); break;
      case E.step: if (channel && pattern) pattern.notes.push({ t: tidy((n & 255) * STEP), l: 0, n: 60, v: 1, p: 0, channel: channel.id, slide: false, color: 0, fine: 0 }); break;   // a step that was clicked and never opened as notes
      case E.on: if (channel) channel.on = Boolean(n); break;
      case E.kind: if (channel) channel.kind = KINDS[n] || 'plugin'; break;
      case E.insert: if (channel) channel.insert = n < 128 ? n : null; break;
      case E.color: if (channel) channel.color = hex(n); break;
      case E.root: if (channel) channel.root = n; break;
      case E.plugin: if (insert !== null) insertOf(insert).effects.push({ plugin: words(d), name: '' }); else if (channel) channel.plugin = words(d); break;   // in the mixer a slot without an effect has no such line
      case E.oldName: case E.name: if (insert !== null) { const last = insertOf(insert).effects.at(-1); if (last && id === E.name) last.name = words(d); } else if (channel) channel.name = words(d) || channel.name; break;
      case E.sample: if (channel && insert === null) channel.sample = words(d); break;
      case E.levels: if (channel && insert === null && d.length >= 8) { const w = new DataView(d.buffer, d.byteOffset, d.length); channel.pan = tidy(clamp((w.getInt32(0, true) - MIDDLE) / MIDDLE, -1, 1)); channel.vol = tidy(clamp(w.getInt32(4, true) / LEVEL, 0, 2)); } break;
      case E.notes: notes(d); break;
      case E.patternName: if (pattern) pattern.name = words(d); break;
      case E.patternColor: if (pattern) pattern.color = hex(n); break;
      case E.tempo: out.bpm = n / 1000; break;
      case E.oldTempo: coarse = n; break;
      case E.meterBeats: out.meter = [n, out.meter?.[1] || 4]; break;
      case E.meterUnit: if (out.meter) out.meter[1] = n; break;
      case E.swing: out.swing = n / 128; break;
      case E.title: out.title = words(d); break; case E.author: out.author = words(d); break; case E.genre: out.genre = words(d); break; case E.version: out.version = latin.decode(d).replace(/[^\d.].*$/s, ''); break;
      case E.markerAt: marker = { t: tidy((n & 0xffffff) / ppq), sign: n > 0xffffff, name: '' }; out.markers.push(marker); break;
      case E.markerName: if (marker) marker.name = words(d); break;
      case E.playlist: if (!playlist?.length) playlist = d; break;   // a project can hold several: the first one with something in it
      case E.track: tracks++; break;
      case E.trackName: if (tracks) out.tracks[tracks - 1] = words(d); break;
      case E.insertFlags: insert = insert === null ? 0 : insert + 1; insertOf(insert).name = called; called = ''; break;   // its name stands before it
      case E.insertName: called = words(d); break;
      case E.mixer: { const w = new DataView(d.buffer, d.byteOffset, d.length); for (let k = 0; k + 12 <= d.length; k += 12) { const what = d[k + 4], where = w.getUint16(k + 6, true), x = w.getInt32(k + 8, true), i = insertOf(where >> 6 & 127); if (what === 0xc0) i.vol = tidy(clamp(x / FULL, 0, 1.25)); else if (what === 0xc1) i.pan = tidy(clamp(x / MIDDLE, -1, 1)); } break; }
      default: if (!KNOWN.has(id)) out.unknown.set(id, (out.unknown.get(id) || 0) + 1);
    }
  }
  for (const q of patterns.values()) { const n = q.notes.length; q.notes = q.notes.filter(m => m.t < LAST && m.l < LAST); if (q.notes.length < n) out.odd.push('notes far behind the end of any song'); }
  if (!out.version && !channels.size && !patterns.size) throw new NoProject('There is nothing in this FL Studio file'); if (out.bpm === null) out.bpm = coarse; out.channels = [...channels.values()]; out.patterns = [...patterns.values()].filter(q => q.notes.length || q.name); out.inserts = [...inserts.values()];
  if (playlist?.length) blocks(out, playlist, ppq); return out;
}
/** Where a recording enters and ends, in milliseconds; should a version count beats, the length of the block shows it */
function entry(v, o, len, bpm) { const a = v.getFloat32(o, true), z = v.getFloat32(o + 4, true); if (!(a > 0) || a > 1e8) return 0; const ms = len * 60000 / bpm; return z > a && Math.abs(z - a - len) < Math.abs(z - a - ms) ? a : a * bpm / 60000; }
/** Up to version 9 a pattern lies in the row that has its number, and only recordings have rows of their own. Rows of the playlist are counted from the bottom, and how many there are changed with the versions: the uppermost used row comes first, their names only where the count is known */
function blocks(out, d, ppq) {
  const size = blockSize(d); if (!size) return void out.odd.push('a playlist of an unknown shape'); const v = new DataView(d.buffer, d.byteOffset, d.length), many = out.tracks.length;
  for (let o = 0; o < d.length; o += size) {
    const what = v.getUint16(o + 6, true), len = v.getUint32(o + 8, true) / ppq, whole = v.getInt32(o + 24, true), row = v.getUint16(o + 12, true), old = what === OLD && !v.getUint16(o + 4, true), pattern = old ? 999 - row : what > FIRST ? what - FIRST : null, from = old ? 0 : pattern !== null ? whole > 0 && whole < 1e8 ? whole / ppq : 0 : entry(v, o + 24, len, out.bpm || 140);
    out.blocks.push({ t: tidy(v.getUint32(o, true) / ppq), len: tidy(len), row: old ? pattern : row, ...(old ? { old } : {}), ...(pattern !== null ? { pattern } : { channel: what }), from: tidy(Number.isFinite(from) ? from : 0), mute: Boolean(v.getUint16(o + 18, true) & MUTED) });
  }
  const n = out.blocks.length; out.blocks = out.blocks.filter(k => k.t < LAST && k.len < LAST && k.from < LAST); if (out.blocks.length < n) out.odd.push('blocks far behind the end of any song');
  const early = Boolean(out.version) && !newer(out.version, 10, 0), top = out.blocks.reduce((m, k) => k.old ? m : Math.max(m, k.row), 0), rows = top > 198 ? 501 : early ? 99 : 198; for (const k of out.blocks) { if (k.old) delete k.old; else k.row = rows - k.row; if (many) k.track = out.tracks[k.row] || ''; } out.blocks.sort((a, b) => a.t - b.t || a.row - b.row);
}
export const isFlp = f => /\.(flp|fsc)$/i.test(f.name || '');
