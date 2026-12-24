import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as M from '../../src/model.js';
import * as S from '../../src/sounds/index.js';
import { find } from '../../src/sounds/find.js';
import { keepFiles } from '../../src/sounds/library.js';
import { pcm } from '../../src/sounds/folder/pcm.js';
import { fold, idOf, namedKind, telling, wordsIn } from '../../src/sounds/folder/words.js';
import { fromFiles, isSoundFile } from '../../src/sounds/folder/source.js';

const file = p => JSON.parse(fs.readFileSync(new URL(p, import.meta.url))); S.load(file('../../src/sounds/library.json')); const one = M.prepare(file('../../songs/w01.json'));
const wave = (x, { bits = 16, kind = 1, channels = 1, rate = 44100, before = 0, wide = false } = {}) => {
  const b = bits / 8, fmt = wide ? 40 : 16, out = Buffer.alloc(12 + 8 + fmt + (before ? 8 + before + (before & 1) : 0) + 8 + x.length * b * channels); let o = out.write('RIFF', 0); out.writeUInt32LE(out.length - 8, 4); out.write('WAVE', 8); o = 12; out.write('fmt ', o); out.writeUInt32LE(fmt, o + 4); out.writeUInt16LE(wide ? 0xfffe : kind, o + 8); out.writeUInt16LE(channels, o + 10); out.writeUInt32LE(rate, o + 12); out.writeUInt32LE(rate * b * channels, o + 16); out.writeUInt16LE(b * channels, o + 20); out.writeUInt16LE(bits, o + 22); if (wide) out.writeUInt16LE(kind, o + 32); o += 8 + fmt; if (before) { out.write('LIST', o); out.writeUInt32LE(before, o + 4); o += 8 + before + (before & 1); } out.write('data', o); out.writeUInt32LE(x.length * b * channels, o + 4); o += 8;
  for (const v of x) for (let c = 0; c < channels; c++) { const y = c ? -v : v; if (kind === 3) b === 8 ? out.writeDoubleLE(y, o) : out.writeFloatLE(y, o); else if (b === 1) out.writeUInt8(Math.round(y * 127) + 128, o); else out.writeIntLE(Math.round(y * (2 ** (bits - 1) - 1)), o, b); o += b; } return out.buffer.slice(out.byteOffset, out.byteOffset + out.length);
};
test('WAV files of every kind are read as numbers, others are left to the browser', () => {
  const x = Array.from({ length: 500 }, (_, i) => 0.8 * Math.sin(i / 9)); for (const o of [{}, { bits: 8 }, { bits: 24 }, { bits: 32 }, { bits: 32, kind: 3 }, { bits: 64, kind: 3 }, { channels: 2 }, { before: 27 }, { bits: 24, wide: true, channels: 2, rate: 96000 }]) { const s = pcm(wave(x, o)); assert.equal(s.channels.length, o.channels || 1); assert.equal(s.rate, o.rate || 44100); assert.equal(s.channels[0].length, 500, JSON.stringify(o)); x.forEach((v, i) => assert.ok(Math.abs(s.channels[0][i] - v) < (o.bits === 8 ? 0.02 : 1e-4), `${JSON.stringify(o)} ${i}`)); if (o.channels) assert.ok(Math.abs(s.channels[1][5] + x[5]) < 1e-4); }
  assert.equal(pcm(new ArrayBuffer(10)), null); assert.equal(pcm(Buffer.from('ID3 something that is no wave file at all, longer than forty-four').buffer), null); assert.equal(pcm(wave(x), 0.001).channels, null); const cut = wave(x).slice(0, 200); assert.ok(pcm(cut).channels[0].length < 100);
});
test('the kind by the name, else by the nearest folder that says one', () => {
  for (const [path, kind] of [['Drums/Kicks/Tight 04.wav', 'kick'], ['Snares/808 snare 2.wav', 'snare'], ['Kit A/HiHat_Closed_01.wav', 'hat'], ['Bass/808/Deep_C.wav', '808'], ['Loops/Chords_120bpm_Am.wav', 'loop'], ['Drum Loops/Top 3.wav', 'loop'], ['Kicks/Clap one.wav', 'clap'], ['Misc/zz01.wav', 'sample']]) assert.equal(namedKind(path), kind, path); assert.match(telling('Drums/Kicks/Tight 04.wav'), /^Kicks /);
  assert.deepEqual(wordsIn('My Samples', 'Zenhiser/Kicks/Tight_04.wav').filter(w => ['samples', 'zenhiser', 'kicks', 'tight', '04'].includes(w)).length, 5); assert.equal(idOf('a', 'b/c.wav'), idOf('a', 'b/c.wav')); assert.notEqual(idOf('a', 'b/c.wav'), idOf('a', 'b/d.wav')); assert.match(idOf('ä', 'ö.wav'), /^file-\w+$/); const ids = new Set(Array.from({ length: 50000 }, (_, i) => idOf('Samples', `Pack ${i % 40}/Kick ${i}.wav`))); assert.equal(ids.size, 50000);
});
test('what is no sound, or hidden, is passed over', async () => { const f = p => ({ webkitRelativePath: `Pack/${p}`, name: p.split('/').at(-1), size: 9, lastModified: 1 }), s = fromFiles(['a.wav', 'b/c.MP3', '.DS_Store', '._a.wav', '__MACOSX/a.wav', 'read me.txt', 'b/.hidden/d.wav'].map(f)), l = []; for await (const x of s.list()) l.push(x.path); assert.equal(s.name, 'Pack'); assert.deepEqual(l, ['a.wav', 'b/c.MP3']); assert.ok(isSoundFile('x/y.aiff')); });
test('found by folder words, only where they are asked for', () => {
  const like = S.get('kick-808'), l = ['Zenhiser/Kicks/Tight 04.wav', 'Zenhiser/Snares/Fat 01.wav', 'Misc/zz01.wav'].map(path => ({ ...like, id: idOf('Pack', path), own: undefined, name: path.split('/').at(-1).slice(0, -4), kind: namedKind(path), tags: wordsIn('Pack', path), f: like.f, file: { folder: 'Pack', path } })); keepFiles(l);
  assert.equal(find('zenhiser kick', { project: one, local: true })[0].sound.id, l[0].id); assert.ok(find('zenhiser', { project: one, local: true, limit: 50 }).every(x => x.sound.file)); assert.equal(find('zz01', { project: one, local: true })[0].sound.id, l[2].id); assert.ok(!find('kick', { project: one, limit: 1000 }).some(x => x.sound.file), 'not for the operations: Claude cannot open the files'); assert.equal(find('', { project: one, local: true, folder: true, limit: 50 }).length, 3); keepFiles([]);
});

test('AIFF files, which most browsers do not know', () => {
  const x = Array.from({ length: 300 }, (_, i) => 0.7 * Math.sin(i / 7)), aiff = (bits, how) => { const b = bits / 8, comm = how ? 24 : 18, d = Buffer.alloc(12 + 8 + comm + 16 + x.length * b); d.write('FORM', 0); d.writeUInt32BE(d.length - 8, 4); d.write(how ? 'AIFC' : 'AIFF', 8); d.write('COMM', 12); d.writeUInt32BE(comm, 16); d.writeUInt16BE(1, 20); d.writeUInt32BE(x.length, 22); d.writeUInt16BE(bits, 26); d.writeUInt16BE(0x400e, 28); d.writeUInt32BE(0xac440000, 30); if (how) d.write(how, 38); let o = 20 + comm; d.write('SSND', o); d.writeUInt32BE(8 + x.length * b, o + 4); o += 16; for (const v of x) { if (how === 'fl32') d.writeFloatBE(v, o); else if (how === 'sowt') d.writeInt16LE(Math.round(v * 32767), o); else d.writeIntBE(Math.round(v * (2 ** (bits - 1) - 1)), o, b); o += b; } return d.buffer.slice(d.byteOffset, d.byteOffset + d.length); };
  for (const [bits, how] of [[16], [24], [32], [16, 'sowt'], [32, 'fl32']]) { const s = pcm(aiff(bits, how)); assert.equal(s.rate, 44100); assert.equal(s.channels[0].length, 300); x.forEach((v, i) => assert.ok(Math.abs(s.channels[0][i] - v) < 1e-4, `${bits} ${how} ${i}`)); }
});
test('names in any letters, and names that are wishes elsewhere', () => {
  const like = S.get('snare-909') || S.library().find(s => s.kind === 'snare'), make = path => ({ ...like, id: idOf('Pack', path), name: path.split('/').at(-1).slice(0, -4), kind: namedKind(path), tags: wordsIn('Pack', path), file: { folder: 'Pack', path } }), l = ['Snares/Tight.wav', 'Snares/Deep.wav', 'Fl\u00f6ten/H\u00fcpfer.wav', 'Fx/gr\u00f6\u00dfe.wav', '\u0411\u0438\u0442\u044b/\u0423\u0434\u0430\u0440.wav', 'Snares/Plain 1.wav'].map(make); keepFiles(l); const top = (w, o = {}) => find(w, { project: one, local: true, folder: true, limit: 50, ...o });
  for (const [w, i] of [['tight', 0], ['deep', 1], ['hupfer', 2], ['h\u00fcpfer', 2], ['gr\u00f6\u00dfe', 3], ['\u0443\u0434\u0430\u0440', 4]]) { const r = top(w); assert.equal(r[0]?.sound.id, l[i].id, w); assert.deepEqual(r.unknown, [], w); } assert.equal(top('\u0443\u0434\u0430\u0440').length, 1); assert.equal(top('\u043d\u0435\u0442').length, 0); assert.equal(fold('Gr\u00f6\u00dfe'), 'Grosse'); keepFiles([]);
});
