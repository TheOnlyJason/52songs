/** the files in a ZIP archive: [{name, bytes()}]. Only what a person's archive has: stored or deflated, no password */
export function unzip(buffer) {
  const b = new Uint8Array(buffer), v = new DataView(b.buffer, b.byteOffset, b.length); let e = b.length - 22; while (e >= 0 && e > b.length - 66000 && v.getUint32(e, true) !== 0x06054b50) e--; if (e < 0 || v.getUint32(e, true) !== 0x06054b50) throw new Error('This ZIP file is damaged');
  const out = [], many = v.getUint16(e + 10, true); let o = v.getUint32(e + 16, true); for (let i = 0; i < many && o + 46 <= b.length && v.getUint32(o, true) === 0x02014b50; i++) {
    const flags = v.getUint16(o + 8, true), method = v.getUint16(o + 10, true), packed = v.getUint32(o + 20, true), size = v.getUint32(o + 24, true), n = v.getUint16(o + 28, true), at = v.getUint32(o + 42, true), raw = b.subarray(o + 46, o + 46 + n), name = new TextDecoder(flags & 0x800 ? 'utf-8' : 'windows-1252').decode(raw).replace(/\\/g, '/'); o += 46 + n + v.getUint16(o + 30, true) + v.getUint16(o + 32, true);
    if (name.endsWith('/') || /(^|\/)(__MACOSX|\._)/.test(name)) continue;
    out.push({ name, size, bytes: async () => {
      if (flags & 1) throw new Error('This ZIP file has a password'); if (at + 30 > b.length || v.getUint32(at, true) !== 0x04034b50) throw new Error('This ZIP file is damaged'); const from = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true), data = b.subarray(from, from + packed); if (method === 0) return data; if (method !== 8) throw new Error('This ZIP file is packed in a way the page cannot read');
      const got = new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()); if (got.length !== size) throw new Error('This ZIP file is damaged'); return got;
    } });
  } return out;
}
