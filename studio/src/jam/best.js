import { bring } from '../arrive.js';
import { again, moments, songOf } from './keep.js';
import { keyName } from './ear.js';
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; if (tag === 'button') e.type = 'button'; return e; }, clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const LONG = 180, plain = s => s.replace(/[^\w -]+/g, '').trim() || 'Jam';
export async function filesOf(song, { onProgress, signal, notes = song.length * 60 / song.bpm > LONG } = {}) {
  const [{ renderParts }, { peak, wav }, { midiFile }] = await Promise.all([bring('render.js'), bring('dsp.js'), bring('export/midi.js')]);   // only when a file is made: nothing of it is needed to open the page
  const base = `${plain(song.title)} ${Math.round(song.bpm)} BPM ${song.key}`, files = [{ name: `${base}.mid`, data: midiFile(song) }]; let silent = notes;
  if (!notes) try { const r = await renderParts(song, { from: 0, to: song.length, tail: 2, onProgress, signal }); const top = Math.max(...Object.values(r.tracks).concat([r.mix]).flat().map(x => peak(x))), g = top > 0.89 ? 0.89 / top : 1, low = l => l.map(x => x.map(v => v * g)); for (const [i, t] of song.tracks.entries()) files.push({ name: `${String(i + 1).padStart(2, '0')} ${plain(t.name)}.wav`, data: wav(low(r.tracks[t.id]), r.rate, 24) }); files.push({ name: 'All together.wav', data: wav(low(r.mix), r.rate, 24) }); } catch (e) { if (e?.name !== 'NotSupportedError') throw e; silent = true; }
  files.push({ name: 'Read me.txt', data: `${song.title}\r\n\r\nTempo: ${song.bpm} BPM\r\nKey: ${song.key}\r\nMeter: ${song.bar}/4\r\nLength: ${song.length / song.bar} bars\r\n\r\nIn FL Studio, set the project to this tempo first. Then drag the sound files into the Playlist, each on its own track, all at bar 1.\r\nThe .mid file has the notes of every instrument: File, Import, MIDI file.\r\n${notes ? '\r\nThis part is too long for sound files. Save one of the moments to get them.\r\n' : silent ? '\r\nThis browser could not make the sound files. Chrome, Edge and Safari can.\r\n' : ''}` }); return { files, silent, notes, name: `${base}.zip` };
}
export class Best {
  constructor(host, { stand, tell, make, back, reel }) { Object.assign(this, { host, stand, tell, make, back, reel }); this.on = null; }
  add(c, id) { if (!c || !c.you.length || !moments(c).length) return false; this.reel.add({ ...id, c }); return true; }
  get any() { return this.reel.list.length > 0; }
  show() {
    const h = this.host; h.replaceChildren(); h.hidden = false; const top = el('div', 'jam-best-top'); top.append(el('h3', '', 'The best moments')); const back = el('button', '', 'Back to the band'); back.onclick = () => this.hide(); top.append(back); h.append(top); const list = el('div', 'jam-best-list'); list.tabIndex = 0; list.setAttribute('aria-label', 'Moments'); h.append(list);
    for (const { c, name } of [...this.reel.list].reverse()) { const whole = this.whole(c), head = el('h4', '', `${name}: ${Math.round(c.bpm)} BPM, ${keyName(c.key)}, ${clock(whole.seconds)}`); list.append(head); moments(c).forEach((m, i) => list.append(this.row(c, m, `${name}, moment ${i + 1}`, `${m.why.join('. ')}`, i === 0))); if (whole.seconds > 30) list.append(this.row(c, whole, name, 'All of it, from your first note', false)); }
    back.focus({ preventScroll: true });
  }
  whole(c) { const bar = b => c.one + Math.floor((b - c.one + 0.12) / c.bar) * c.bar, a = Math.min(c.one + Math.ceil((c.came - c.one) / c.bar) * c.bar, bar(c.you[0]?.b ?? c.came)), z = c.one + Math.floor((c.end - c.one) / c.bar) * c.bar; return { from: a, to: Math.max(z, a + c.bar), seconds: (z - a) * 60 / c.bpm }; }
  row(c, m, title, why, first) {
    const r = el('div', 'jam-moment'), words = el('div', 'jam-why'), at = (m.from - c.came) * 60 / c.bpm; words.append(el('b', '', why), el('small', '', `at ${clock(Math.max(at, 0))}, ${Math.round((m.to - m.from) / c.bar)} bars, ${Math.round(m.seconds)} seconds`)); const hear = el('button', first && !this.make ? 'main' : '', 'Hear it'), song = el('button', first ? 'main' : '', 'Make it a song'), save = el('button', '', 'Save for FL Studio'), acts = el('div', 'jam-acts'); acts.append(hear, song, save); r.append(words, acts);
    hear.dataset.hear = ''; hear.onclick = () => { if (this.on === hear) this.quiet(); else this.play(c, m, hear); }; song.hidden = !this.make; song.onclick = async () => { this.quiet(); song.disabled = true; try { await this.make(songOf(c, { ...m, title })); } catch (e) { console.error(e); this.tell('That did not become a song. It is still here, try again'); song.disabled = false; } }; save.onclick = () => this.save(c, m, title, save); return r;
  }
  async play(c, m, button) {
    this.quiet(); this.on = button; button.textContent = 'Stop'; button.setAttribute('aria-pressed', 'true'); const turn = this.turn = {}; await this.stand.hushing; if (this.turn !== turn) return; const l = again(c, m.from, m.to), t0 = this.stand.now() + 0.15; let i = 0;
    const go = () => { const now = this.stand.now() - t0; while (i < l.length && l[i].t < now + (document.hidden ? 1.7 : 0.4)) { const e = l[i++]; this.stand.replay({ ...e, t: t0 + e.t + this.stand.lead, p: 60 / c.bpm }); } if (now > m.seconds + 0.6) this.quiet(); }; go(); this.timer = setInterval(go, 60);
  }
  first() { this.host.querySelector('.jam-moment [data-hear]')?.click(); }
  quiet() { this.turn = null; if (!this.on) return; clearInterval(this.timer); this.on.textContent = 'Hear it'; this.on.removeAttribute('aria-pressed'); this.on = null; this.stand.hush(0.1); }
  async save(c, m, title, button) {
    if (this.making) { this.making.abort(); return; } this.quiet(); const stop = this.making = new AbortController(), was = 'Save for FL Studio', say = x => { button.textContent = `Stop, ${Math.round(x * 100)} %`; }; say(0);
    try {
      const down = await window.claude?.use?.('downloads').catch(() => null); if (!down) { this.tell('Files can only be saved where the studio is opened from Claude'); return; }
      const made = await filesOf(songOf(c, { ...m, title }), { onProgress: say, signal: stop.signal }), { zip } = await bring('export/zip.js'), data = zip(made.files); this.making = null; button.textContent = 'Save the file'; button.classList.add('main'); this.tell(made.notes ? 'The file with the notes is ready. Sound files are only made for up to three minutes: save a moment to get them' : made.silent ? 'The file with the notes is ready. This browser cannot make the sound files, Chrome, Edge and Safari can' : `Ready: the notes and ${made.files.length - 3} instruments, each as a file of its own`);
      button.onclick = async () => { try { await down.save({ filename: made.name, data }); this.tell('Saved'); } catch (e) { if (e?.code !== 'declined' && e?.name !== 'AbortError') this.tell('The file was not saved. Try again'); } }; return;
    } catch (e) { if (e?.name !== 'AbortError') { if (e?.name !== 'Lost') console.error(e); this.tell('The files could not be made. Try again'); } } finally { if (this.making === stop) this.making = null; if (button.textContent !== 'Save the file') button.textContent = was; }
  }
  hide() { this.quiet(); this.making?.abort(); this.host.hidden = true; this.back?.(); }
}
