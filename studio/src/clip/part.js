import { index } from '../model.js';
import { encodeMp3 } from '../render.js';
import { wav } from '../dsp.js';
import { dialog, say } from '../ui.js';
import { stored, zipBlob } from '../export/zip.js';
import { soundOf } from './sound.js';
import { lay, secondsOf } from './stretch.js';
import { voiceOf } from './scene.js';

const el = (tag, text) => { const e = document.createElement(tag); if (text) e.textContent = text; return e; }, tidy = s => s.normalize('NFD').replace(/[^\w #,()'-]+/g, '').trim();
/** only this part of the song as a sound file. about: {from, to, name, tracks?: the instruments that were chosen} */
export function partSheet(app, { from, to, name, tracks }) {
  const p = app.project, { pats, tracks: all } = index(p), here = new Set(p.clips.filter(c => !c.mute && c.t < to - 1e-6 && c.t + c.len > from + 1e-6).map(c => pats.get(c.p).track)), band = p.tracks.filter(t => here.has(t.id) && !t.mute), lead = voiceOf(p, from, to), sung = lead && band.some(t => t.role === 'vocal') && p.tracks.filter(t => ['vocal', 'backing'].includes(t.role)).map(t => t.id), halt = new AbortController();
  if (!band.length) return say('Nothing is heard in this part'); const box = el('div'), about = el('p', `${name}, ${secondsOf(p, to - from).toFixed(1)} s, ${p.key}, ${Math.round(p.bpm)} BPM. The song stays as it is.`), row = el('p'), pick = el('select'), what = el('label', 'Who plays '), tick = el('p'), closes = el('label'), check = el('input'), now = el('p'), bar = el('progress'); pick.id = 'part-who'; pick.className = 'field'; what.append(pick); row.append(what); check.type = 'checkbox'; check.checked = true; closes.append(check, ' Closes when it repeats: the echo of its end lies under its beginning'); tick.append(closes); bar.max = 1; bar.hidden = true; bar.setAttribute('aria-label', 'Progress'); now.setAttribute('aria-live', 'polite');
  const ways = [['Everything', null], ...(sung?.length && band.some(t => !sung.includes(t.id)) ? [['Without the voices', id => !sung.includes(id)]] : []), ...(tracks && tracks.length < band.length ? [['Only what is selected', id => tracks.includes(id)]] : []), ...band.map(t => [`Only ${t.name}`, id => id === t.id])]; pick.append(...ways.map(([label], i) => { const o = el('option', label); o.value = i; return o; })); const own = ways.findIndex(w => w[0] === 'Only what is selected'); if (own > 0) pick.value = own;
  box.append(about, row, tick, now, bar); let busy = false, ready = null; const again = () => { ready = null; for (const b of d.querySelectorAll('.row button')) b.textContent = b.dataset.kind; }; pick.onchange = check.onchange = again;
  const go = kind => () => {
    if (ready?.kind === kind) { app.give(ready.name, ready.data).then(ok => { if (ok && box.isConnected) d.close(); }); return false; } if (busy) return false; busy = true; bar.hidden = false; const [label, only] = ways[+pick.value]; pick.disabled = check.disabled = true; now.textContent = 'Playing it through at high speed.';
    (async () => {
      try {
        const len = to - from, q = lay(p, [{ from, len, at: 0, ...(only ? { only } : {}) }], len), r = await soundOf(q, len, { loud: false, close: check.checked, signal: halt.signal, onProgress: x => { bar.value = x * 0.8; }, onSlow: () => { now.textContent = 'This browser has to play it through once, unheard.'; } }), title = tidy([p.title, name, ...(only ? [label.toLowerCase()] : []), p.key, `${Math.round(p.bpm)} BPM`].join(', ')); let data;
        if (kind === 'MP3') data = await encodeMp3({ left: r.sound[0], right: r.sound[1], rate: r.rate }, { title, signal: halt.signal, onProgress: x => { bar.value = 0.8 + x * 0.2; } }); else data = zipBlob([{ name: `${title}.wav`, data: stored(wav(r.sound, r.rate, 24)) }]);
        if (!box.isConnected || halt.signal.aborted) return; ready = { kind, data, name: `${title}${kind === 'MP3' ? '.mp3' : ' (WAV).zip'}` }; now.textContent = `Ready: ${((data.size ?? data.length) / 1e6).toFixed(1)} MB.${kind === 'MP3' && check.checked ? ' An MP3 has a very short silence at both ends. For a loop without any gap take the WAV.' : ''}`; const b = [...d.querySelectorAll('.row button')].find(x => x.dataset.kind === kind); b.textContent = `Save the ${kind}`; b.focus();
      } catch (e) { if (e.name !== 'AbortError' && !halt.signal.aborted) { console.warn(`part: ${e.stack || e}`); now.textContent = 'The file could not be made. Try it again.'; } } finally { busy = false; bar.hidden = true; pick.disabled = check.disabled = false; }
    })(); return false;
  };
  const d = dialog('Only this part as a sound file', box, [{ label: 'WAV', run: go('WAV') }, { label: 'MP3', main: true, run: go('MP3') }], { light: true }); for (const b of d.querySelectorAll('.row button')) b.dataset.kind = b.textContent; d.addEventListener('close', () => halt.abort(), { once: true });
}
