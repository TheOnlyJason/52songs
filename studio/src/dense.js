import { bytesOf, lettersOf } from './shared.js';

/*
 * The page's database takes 256 KiB a document, and a song with forty rows comes close to that as plain text.
 * LZW and not the browser's own packing: that one answers later, and a page that is being closed has to hand its song over at once
 */
const MARK = 'lzw:', PLAIN = 150000;
/** the format of a stored song from which on `project` can be packed */
export const DENSE = 6;

export function small(text) {
  const from = new TextEncoder().encode(text), out = [], known = new Map(); if (!from.length) return ''; let next = 256, width = 9, held = 0, bits = 0, at = from[0];
  const put = code => { held |= code << bits; for (bits += width; bits > 7; bits -= 8, held >>>= 8) out.push(held & 255); };
  for (let i = 1; i < from.length; i++) { const pair = at * 256 + from[i], code = known.get(pair); if (code !== undefined) { at = code; continue; } put(at); known.set(pair, next++); if (next > 2 ** width) width++; at = from[i]; }
  put(at); if (bits) out.push(held); return lettersOf(Uint8Array.from(out));
}
export function full(letters) {
  const from = bytesOf(letters), out = [], places = [], lengths = []; let width = 9, held = 0, bits = 0, i = 0, place = 0, length = 0;
  while ((from.length - i) * 8 + bits >= width) {
    if (length) { places.push(place); lengths.push(length + 1); if (256 + places.length > 2 ** width) width++; }
    for (; bits < width; bits += 8) held |= from[i++] << bits; const code = held & 2 ** width - 1; held >>>= width; bits -= width; place = out.length;
    // the word may be the one that began just now: its last byte is the first one written here
    if (code < 256) { out.push(code); length = 1; } else { const p = places[code - 256]; length = lengths[code - 256]; if (!length) throw new Error('not packed by small()'); for (let k = 0; k < length; k++) out.push(out[p + k]); }
  }
  return new TextDecoder().decode(Uint8Array.from(out));
}

/** a stored song on its way to the database. Most stay plain, so that whatever else reads the database can read them */
export const dense = d => d.project?.length > PLAIN ? { ...d, f: Math.max(d.f || 0, DENSE), project: MARK + small(d.project) } : d;
/** and on its way back. What cannot be unpacked stays as it is: the store says that it cannot be read, and keeps it */
export const loose = d => { try { return d?.project?.startsWith?.(MARK) ? { ...d, project: full(d.project.slice(MARK.length)) } : d; } catch { return d; } };

/** a song on its way from this page to its next version, which gets 256 KiB at most as well */
export const handOver = p => { const text = JSON.stringify(p); return text.length > PLAIN ? MARK + small(text) : p; };
export const handedOver = h => typeof h === 'string' ? JSON.parse(loose({ project: h }).project) : h;
