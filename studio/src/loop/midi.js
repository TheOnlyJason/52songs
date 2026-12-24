export const DRUM = 9;
const PIECES = [[/^(35|36)$/, 'Kick', 'kick-punch'], [/^(37|38|40)$/, 'Snare', 'snare-tight'], [/^39$/, 'Clap', 'clap-808'], [/^(42|44)$/, 'Closed hat', 'hat-closed'], [/^46$/, 'Open hat', 'hat-open'], [/^(49|51|52|53|55|57|59)$/, 'Cymbal', 'hat-open'], [/^(41|43|45|47|48|50)$/, 'Tom', 'tom-mid']];
const FAMILY = [[0, 7, 'keys-electric'], [8, 15, 'bell-pretty'], [16, 23, 'organ-soft'], [24, 31, 'pluck-string'], [32, 39, 'bass-pick'], [40, 55, 'pad-warm'], [56, 79, 'lead-voice'], [80, 87, 'lead-saw'], [88, 95, 'pad-warm'], [96, 127, 'keys-electric']];
const MAJOR = ['Cb', 'Gb', 'Db', 'Ab', 'Eb', 'Bb', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#'], MINOR = ['Ab', 'Eb', 'Bb', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#', 'G#', 'D#', 'A#'];

export function readMidi(buffer) {
  const b = new Uint8Array(buffer), v = new DataView(buffer), word = o => String.fromCharCode(...b.subarray(o, o + 4)); if (b.length < 14 || word(0) !== 'MThd') throw new Error('no MIDI file'); const per = v.getInt16(12); if (per <= 0) throw new Error('its time is counted in film frames');
  const out = { bpm: null, key: null, meter: null, parts: [] }; let o = 8 + v.getUint32(4), track = 0; while (o + 8 <= b.length) {
    const end = Math.min(o + 8 + v.getUint32(o + 4), b.length); if (word(o) !== 'MTrk') { o = end; continue; } o += 8; track++; let t = 0, status = 0, name = ''; const open = new Map(), parts = new Map(), programs = new Map(), number = () => { let n = 0; for (let k = 0; k < 4 && o < end; k++) { const x = b[o++]; n = n << 7 | x & 127; if (x < 128) break; } return n; };
    const part = c => { if (!parts.has(c)) parts.set(c, { channel: c, program: programs.get(c) || 0, notes: [] }); return parts.get(c); }, close = (c, n) => { const l = open.get(c << 8 | n), a = l?.shift(); if (a) part(c).notes.push({ t: a.t / per, l: Math.max((t - a.t) / per, 0.02), n, v: Math.round(a.v / 100 * 100) / 100 }); };
    while (o < end) {
      t += number(); if (b[o] >= 0x80) status = b[o++]; if (status === 0xff) { const kind = b[o++], n = number(), at = o; o += n; if (kind === 0x51 && !out.bpm) out.bpm = 6e7 / (b[at] << 16 | b[at + 1] << 8 | b[at + 2]); else if (kind === 0x58 && !out.meter) out.meter = [b[at], 2 ** b[at + 1]]; else if (kind === 0x59 && !out.key) { const s = v.getInt8(at) + 7; if (s >= 0 && s < 15) out.key = b[at + 1] ? `${MINOR[s]} minor` : `${MAJOR[s]} major`; } else if (kind === 3 && !name) name = new TextDecoder().decode(b.subarray(at, at + n)).trim(); else if (kind === 0x2f) break; continue; }
      if (status >= 0xf0) { o += number(); continue; } const c = status & 15, what = status >> 4, a = b[o++], z = what === 12 || what === 13 ? 0 : b[o++]; if (what === 12) { programs.set(c, a); if (parts.has(c) && !parts.get(c).notes.length) parts.get(c).program = a; } else if (what === 9 && z) { const k = c << 8 | a; if (!open.has(k)) open.set(k, []); open.get(k).push({ t, v: z }); } else if (what === 8 || what === 9) close(c, a);
    }
    for (const [k, l] of open) while (l.length) close(k >> 8, k & 255); for (const p of parts.values()) if (p.notes.length) out.parts.push({ ...p, name: name || `Part ${track}`, notes: p.notes.sort((x, y) => x.t - y.t || x.n - y.n) }); o = end;
  } return out;
}

const bassLine = notes => { const m = notes.map(x => x.n).sort((a, b) => a - b); return m[m.length >> 1] < 48 && new Set(notes.map(x => x.t.toFixed(2))).size > notes.length * 0.9; };
export const soundFor = part => part.program ? FAMILY.find(([a, z]) => part.program >= a && part.program <= z)[2] : bassLine(part.notes) ? 'bass-rubber' : 'keys-electric';
export function drumsFor(notes) { const rows = [], list = notes.map(m => { const p = PIECES.find(([re]) => re.test(m.n)) || [null, 'Percussion', 'perc-bongo']; let row = rows.findIndex(r => r[0] === p[1]); if (row < 0) row = rows.push([p[1], p[2]]) - 1; return { ...m, n: 60, x: row }; }); return { rows, notes: list }; }
export const isMidi = f => /\.midi?$/i.test(f.name || '') || /midi/.test(f.type || '');
