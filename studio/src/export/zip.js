const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? (n >>> 1) ^ 0xedb88320 : n >>> 1; return n; });
const crc32 = data => { let c = -1; for (const b of data) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return ~c; };
const le = (size, ...numbers) => numbers.flatMap(n => Array.from({ length: size }, (_, i) => (n >>> 8 * i) & 255));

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

const inflated = async data => new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
/** the files in a zip, also one that another program packed: [{name, data}] */
export async function unzip(bytes) {
  const b = new Uint8Array(bytes), v = new DataView(b.buffer, b.byteOffset, b.byteLength), out = []; let end = b.length - 22; while (end >= 0 && v.getUint32(end, true) !== 0x06054b50) end--; if (end < 0) throw new Error('no zip');
  for (let i = v.getUint16(end + 10, true), o = v.getUint32(end + 16, true); i--;) {
    if (v.getUint32(o, true) !== 0x02014b50) throw new Error('a damaged zip'); const how = v.getUint16(o + 10, true), size = v.getUint32(o + 20, true), n = v.getUint16(o + 28, true), at = v.getUint32(o + 42, true), name = new TextDecoder().decode(b.subarray(o + 46, o + 46 + n)), from = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true), data = b.subarray(from, from + size);
    if (!/\/$|(^|\/)(__MACOSX\/|\._)/.test(name)) out.push({ name, data: how === 8 ? await inflated(data) : data }); o += 46 + n + v.getUint16(o + 30, true) + v.getUint16(o + 32, true);
  }
  return out;
}
