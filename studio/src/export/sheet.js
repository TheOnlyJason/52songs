import { STOPS } from '../engine.js';
import { dialog, say } from '../ui.js';
import { coarse } from '../view.js';
import { banded, groupsOf } from '../mixer/groups.js';
import { measure } from './loudness.js';

const db = x => `${x < 0 ? '−' : ''}${Math.abs(x).toFixed(1)}`, mb = n => `${(n / 1e6).toFixed(n < 2e7 ? 1 : 0)} MB`, para = (...l) => { const box = document.createElement('div'); box.append(...l.map(t => { const p = document.createElement('p'); p.textContent = t; return p; })); return box; };
export const loudness = ({ lufs, peak }) => Number.isFinite(lufs) ? `Loudness ${db(lufs)} LUFS, highest peak ${db(peak)} dB. Streaming services play songs at about −14 LUFS: ${lufs > -13 ? 'they turn this one down' : lufs < -16 ? 'this one is quieter' : 'this one is right there'}.${peak > 0 ? ' Its loudest moments go past what a file can hold and are cut off: turn the whole mix down a little.' : ''}` : 'There is nothing to hear in it.';

export function sheet(kind, p, { title, base, give, finish }) {
  if (kind === 'mp3') return make(kind, p, { title, base, give, finish }); if (kind === 'stems' && !STOPS) return dialog(title, para('This browser can only make files of the whole song. Chrome, Edge and Safari can take the instruments apart.'), [{ label: 'Close', main: true }], { light: true });
  const go = bits => () => { make(kind, p, { title, base, give, finish, bits }); return false; }, about = kind === 'stems' ? 'One WAV file per instrument, with its effects and its fades, plus one of the whole song. All begin at the same moment, so any music program can put them side by side. Effects of the whole mix are only in the file of the whole song. A shared reverb is a file of its own.' + (groupsOf(p).some(banded) ? ' The effects of a group are in the file of each of its instruments; a compressor or limiter there hears one alone instead of all together, so the files do not add up exactly.' : '') + (p.times?.some(e => !e.track) ? ' So are the time effects on the whole song: the instruments play on through its stutters, stops and silences.' : '') : 'The song without any loss, in a zip file.';
  dialog(title, para(about, '24 bit is best for mixing and mastering. 16 bit is a third smaller and plays everywhere.'), [{ label: '16 bit', run: go(16) }, { label: '24 bit', main: true, run: go(24) }], { light: true });
}

async function make(kind, p, { title, base, give, finish, bits }) {
  const stop = new AbortController(), box = document.createElement('div'), now = document.createElement('p'), bar = document.createElement('progress'); bar.max = 1; bar.value = 0; now.id = 'mp3-now'; bar.setAttribute('aria-label', 'Progress'); now.textContent = STOPS ? kind === 'stems' ? 'Playing the song through at high speed, a few instruments at a time.' : 'Playing the song through at high speed.' : 'Loading the sounds.'; box.append(now, bar);
  const d = dialog(title, box, [{ label: 'Cancel', run: () => stop.abort() }]), closed = () => stop.abort(); d.addEventListener('close', closed, { once: true });
  const how = { signal: stop.signal, onSlow: secs => { const m = Math.ceil(secs / 60); now.textContent = `This browser has to play the song through once, without sound: ${m} minute${m > 1 ? 's' : ''}. Leave this page in front until then.`; } }, part = share => x => { bar.value = x * share; };
  try {
    let name, data, about, over = 0; if (kind === 'mp3') {
      const { renderSong, encodeMp3 } = await import('../render.js'), audio = await renderSong(p, { ...how, onProgress: part(0.6) }); about = measure([audio.left, audio.right], audio.rate); now.textContent = 'Writing the MP3 file.';
      name = `${base}.mp3`; data = await encodeMp3(audio, { title: p.title, signal: stop.signal, onProgress: x => { bar.value = 0.6 + x * 0.4; } });
    } else {
      const [{ songWav, stems }, { stored, zipBlob }] = await Promise.all([import('./audio.js'), import('./zip.js')]), more = { ...how, bits, onProgress: part(0.98) }, r = kind === 'wav' ? await songWav(p, more) : await stems(p, { ...more, keep: stored, together: coarse() || (navigator.deviceMemory || 8) < 8 ? 2 : 4 });
      ({ about, over = 0 } = r); name = kind === 'wav' ? `${base} (WAV).zip` : `${base} (instruments).zip`; data = zipBlob(r.files.map(f => kind === 'wav' ? { ...f, name: `${base}.wav` } : f));
    }
    if (!d.open || stop.signal.aborted) return; const size = data.size ?? data.length;
    const ready = para(`${name}, ${mb(size)}`, loudness(about), ...over ? [`${over === 1 ? 'One instrument was' : `${over} instruments were`} too loud for a file and ${over === 1 ? 'is' : 'are'} a little quieter there than in the song.`] : []); dialog(kind === 'stems' ? 'The files are ready' : `The ${kind === 'mp3' ? 'MP3' : 'WAV'} is ready`, ready, [...finish && about.lufs < -16 ? [{ label: 'Make the song louder', run: finish }] : [], { label: 'Save the file', main: true, run: () => { give(name, data).then(saved => { if (saved && ready.isConnected) d.close(); }); return false; } }]);
  } catch (e) { if (e.name !== 'AbortError' && !stop.signal.aborted) { d.close(); say(`The file could not be made: ${e.message}`); } } finally { d.removeEventListener('close', closed); }
}
