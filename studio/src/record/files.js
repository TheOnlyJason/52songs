import { round } from '../model.js';
import { blobs } from '../blobs.js';
import { flac } from './flac.js';
import { pcm } from '../sounds/folder/pcm.js';
import { channelsOf, decode, waveform } from './waves.js';

export const LONGEST = 20 * 60;   // seconds
export const SOUNDS = 'audio/*,.wav,.aif,.aiff,.mp3,.flac,.m4a,.aac,.ogg,.opus,.mid,.midi';
export const isSound = f => /^audio\//.test(f.type) || /\.(wav|wave|mp3|flac|m4a|aac|ogg|oga|opus|aif[fc]?|weba)$/i.test(f.name || '');
const LOUD = -12;   // dB: how loud the voice of a recording is in the song at first. The instruments of the songs lie around this
export const levelled = loud => round(Math.min(Math.max(10 ** ((LOUD - loud) / 20), 0.05), 12));
export const roleOf = name => { const s = ` ${name.toLowerCase().replace(/[^a-z0-9]+/g, ' ')} `, has = re => re.test(s); return has(/ (back|backing|bvs?|harmon\w*|choir|adlibs?) /) ? 'backing' : has(/ (vocals?|vox|voice|sing\w*|rap|lead vox|acapella) /) ? 'vocal' : has(/ (bass|808|sub) /) ? 'bass' : has(/ (drums?|kick|snare|hats?|beat|perc\w*|loop|break) /) ? 'perc' : has(/ (guitar|gtr|git) /) ? 'lead' : has(/ (piano|keys|rhodes|organ) /) ? 'keys' : has(/ (pads?|strings?) /) ? 'pad' : 'fx'; };
/** what the first bytes say, pure: {kind, rate?, bits?}. rate: samples per second as the file has them, so that nothing is converted twice */
export function look(bytes) {
  const b = new Uint8Array(bytes), v = new DataView(bytes instanceof ArrayBuffer ? bytes : b.buffer, b.byteOffset, b.byteLength), word = (o, n = 4) => String.fromCharCode(...b.subarray(o, o + n));
  if (word(0) === 'RIFF' && word(8) === 'WAVE') { for (let o = 12; o + 24 < b.length;) { const len = v.getUint32(o + 4, true); if (word(o) === 'fmt ') return { kind: 'wav', rate: v.getUint32(o + 12, true), bits: v.getUint16(o + 22, true) }; o += 8 + len + (len & 1); } return { kind: 'wav' }; }
  if (word(0) === 'fLaC') { const x = v.getUint32(18); return { kind: 'flac', rate: x >>> 12, bits: ((x >>> 4) & 31) + 1 }; }
  let o = 0; if (word(0, 3) === 'ID3') o = 10 + ((b[6] & 127) << 21 | (b[7] & 127) << 14 | (b[8] & 127) << 7 | b[9] & 127);
  for (const end = Math.min(o + 8192, b.length - 4); o < end; o++) if (b[o] === 0xff && (b[o + 1] & 0xe0) === 0xe0 && (b[o + 1] & 6) && (b[o + 1] & 0x18) !== 8 && (b[o + 2] & 0xf0) !== 0xf0 && (b[o + 2] & 12) !== 12) return { kind: 'mp3', rate: [44100, 48000, 32000][b[o + 2] >> 2 & 3] / ({ 3: 1, 2: 2, 0: 4 })[b[o + 1] >> 3 & 3] };
  if (word(4) === 'ftyp') return { kind: 'm4a' }; if (word(0) === 'OggS') return { kind: 'ogg', rate: 48000 }; return { kind: '' };
}
// a worker is loaded when it is needed: without a connection the same is done here, and the page stands still for a moment
export const pack = (channels, rate, bits, onProgress) => new Promise((ok, no) => { const w = new Worker(new URL('./flac-worker.js', import.meta.url), { type: 'module' }); w.onmessage = ({ data }) => { if (data.bytes) { w.terminate(); ok(data.bytes); } else onProgress(data.progress); }; w.onerror = e => { w.terminate(); no(new Error(e.message || 'the sound could not be packed')); }; w.postMessage({ channels, rate, bits }); });
/** keep sound that is in memory: channels [Float32Array, ...]. Resolves with what addAudio() needs: {src, dur, channels, name, wave, gain}; gain: by how much it had to be made softer to fit into a file */
export async function store(channels, rate, { name = 'Recording', bits = 24, onProgress = () => {}, ...about } = {}) {
  if (channels.length > 2) channels = channels.slice(0, 2); if (channels.length === 2 && channels[0].every((v, i) => Math.abs(v - channels[1][i]) < 1e-6)) channels = [channels[0]];   // twice the same is one
  let gain = 1; const wave = waveform(channels, rate); if (wave.top > 1) { gain = wave.top; channels = channels.map(x => x.map(v => v / gain)); wave.loud -= 20 * Math.log10(gain); wave.top = 1; }
  const dur = channels[0].length / rate, bytes = await pack(channels, rate, bits, onProgress).catch(() => flac(channels, rate, bits).buffer), src = await blobs.put(bytes, { name, seconds: dur, rate, channels: channels.length, wave, ...about }); return { src, dur, channels: channels.length, name, wave, gain };
}
/** AIFF, and WAV files of a kind that the browser does not know */
function numbers(bytes) { const s = pcm(bytes, LONGEST); return s && { length: s.channels?.[0].length || 1, duration: s.seconds, sampleRate: s.rate, numberOfChannels: s.channels?.length || 0, getChannelData: k => s.channels[k] }; }
export async function take(file, onProgress) {
  const name = (file.name || 'Sound').normalize('NFC').replace(/\.[a-z0-9]{2,5}$/i, '').slice(0, 80) || 'Sound', say = text => { throw Object.assign(new Error(text), { plain: true }); }; if (file.size > 600e6) say(`"${name}" is too large. Up to ${LONGEST / 60} minutes of sound can go into a song.`);
  const bytes = await file.arrayBuffer().catch(() => say(`"${name}" could not be read.`)), is = look(bytes); let sound; if (is.rate && !(is.rate >= 8000 && is.rate <= 96000)) is.rate = 48000;
  try { sound = await decode(bytes, is.rate || 44100); } catch { sound = numbers(bytes); if (!sound) say(is.kind === 'm4a' ? `This browser cannot read "${name}". Chrome, Edge and Safari read M4A files; WAV, MP3 and FLAC work everywhere.` : `"${name}" is no sound file this browser can read. WAV, MP3 and FLAC work everywhere.`); }
  if (!sound.length) say(`There is no sound in "${name}".`); if (sound.duration > LONGEST) say(`"${name}" is ${Math.round(sound.duration / 60)} minutes long. Up to ${LONGEST / 60} minutes can go into a song.`);
  return store(channelsOf(sound), sound.sampleRate, { name, bits: is.kind === 'flac' || is.kind === 'wav' ? is.bits <= 16 ? 16 : 24 : 16, onProgress });
}
