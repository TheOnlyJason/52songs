// Files -> one zip archive, stored without compression, for macOS, Windows and unzip.

const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? (n >>> 1) ^ 0xedb88320 : n >>> 1; return n; });
const crc32 = data => { let c = -1; for (const b of data) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return ~c; };
/** numbers of `size` bytes each, lowest byte first */
const le = (size, ...numbers) => numbers.flatMap(n => Array.from({ length: size }, (_, i) => (n >>> 8 * i) & 255));

/** files: [{name, data: string | Uint8Array}] -> [the archive in pieces, its size] */
function pieces(files) {
  const utf8 = new TextEncoder(), now = new Date(), parts = [], index = []; let at = 0;
  const time = now.getHours() << 11 | now.getMinutes() << 5 | now.getSeconds() >> 1, date = now.getFullYear() - 1980 << 9 | now.getMonth() + 1 << 5 | now.getDate();
  const add = p => { parts.push(p); at += p.length; };
  for (const f of files) {
    const name = utf8.encode(f.name), data = typeof f.data === 'string' ? utf8.encode(f.data) : f.data;
    const about = [...le(2, 20, 0x0800, 0, time, date), ...le(4, data.crc ?? crc32(data), data.length, data.length), ...le(2, name.length, 0)];   // 0x0800: the name is UTF-8; method 0: stored
    index.push([...le(4, 0x02014b50), ...le(2, 0x0314), ...about, ...le(2, 0, 0, 0), ...le(4, 0o100644 << 16, at), ...name]);   // an ordinary file made on Unix: unzip on Linux garbles the names in DOS archives
    add([...le(4, 0x04034b50), ...about, ...name]); add(data);
  }
  const start = at; index.forEach(add);
  add([...le(4, 0x06054b50), ...le(2, 0, 0, files.length, files.length), ...le(4, at - start, start), ...le(2, 0)]);
  return [parts, at];
}
export function zip(files) { const [parts, size] = pieces(files), out = new Uint8Array(size); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out; }
/** a file for zipBlob that the browser may already move out of the page's memory */
export const stored = data => ({ blob: new Blob([data]), length: data.length, crc: crc32(data) });
/** for hundreds of megabytes: nothing is copied in the page's own memory */
export const zipBlob = files => new Blob(pieces(files)[0].map(p => p.blob || (p instanceof Uint8Array ? p : Uint8Array.from(p))), { type: 'application/zip' });
