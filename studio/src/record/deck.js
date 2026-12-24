import * as M from '../model.js';
import { barBeat } from '../theory.js';
import { dialog, icon } from '../ui.js';
import { el, kept, secs } from './dom.js';

const db = v => 20 * Math.log10(Math.max(v, 1e-5)), rest = v => `inset(0 ${100 - Math.min(Math.max((db(v) + 60) / 60, 0), 1) * 100}% 0 0)`;
const pick = (name, list, now, go) => el('label', { className: 'line' }, el('span', { textContent: name }), el('select', { onchange: e => go(e.target.value) }, ...list.map(([v, t]) => el('option', { value: v, textContent: t, selected: String(v) === String(now) }))));
const flip = (name, on, go, title = '', disabled = false) => el('button', { disabled, className: 'flip', textContent: name, title, ariaPressed: String(Boolean(on)), onclick: go });

export function deck(host, app, { mic, rec, go }) {
  const box = el('div', { className: 'deck' }), bars = [0, 1].map(() => el('i')), meter = el('div', { className: 'meter', role: 'img', ariaLabel: 'Level of the microphone' }, ...bars.map(b => el('span', {}, b))), words = el('p', { className: 'quiet hint' }), clock = el('output', { className: 'clock' }); let raf = 0, peak = 0, since = 0, open = false, was = '';
  const voice = el('button', { className: 'main', textContent: 'Sing', data: { k: 'voice' }, title: 'The words and the tune run along', onclick: () => app.sing.start() }); voice.insertAdjacentHTML('afterbegin', icon('record')); app.tools.then(() => { voice.disabled = !app.sing; });
  host.append(el('section', { className: 'voice' }, el('h3', { textContent: 'Your voice' }), voice, el('p', { className: 'quiet', textContent: 'The words and the tune run along on the whole screen. Where nothing is there to sing yet, hum one.' })), el('section', {}, el('h3', { textContent: 'An instrument, or without the words' }), box));
  const on = () => mic.open({ device: rec.opts.device, echo: rec.opts.echo }), again = patch => { rec.set(patch); on(); }, busy = () => rec.phase !== 'idle';
  const where = () => { const r = app.player.region, p = app.project; if (!p) return ''; if (r && app.state.mode === 'song') { const [a, b] = [barBeat(r[0], p), barBeat(r[1], p)], even = /\.1$/.test(a) && /\.1$/.test(b), m = parseInt(a, 10), n = parseInt(b, 10) - 1; return `${even ? m === n ? `Bar ${m} repeats` : `Bars ${m} to ${n} repeat` : `${a} to ${b} repeats`}: every round is a take, and you choose the best`; } return `Starts at bar ${barBeat(Math.round(app.player.rest * 4) / 4, p)}. For several takes, repeat a part of the song first`; };
  const target = () => app.index.tracks.get(rec.opts.row)?.name;
  /** rows whose recordings would sound together with the next one */
  const beside = () => { const p = app.project, r = app.state.mode === 'song' && app.player.region, a = r ? r[0] : app.player.rest, b = r ? r[1] : a + 4 * p.bar, sung = t => ['vocal', 'backing', 'lead'].includes(t.role); return p.tracks.filter(t => t.kind === 'audio' && !t.mute && app.index.lanes.get(t.id)?.some(c => !c.mute && c.t < b - 0.01 && c.t + c.len > a + 0.01)).sort((x, y) => sung(y) - sung(x)); };
  const last = () => rec.last && app.index.clips.has(rec.last) && !busy() && app.arranger?.inEvery(...(M.takesOf(app.project, rec.last)?.ids || [rec.last]));
  const rows = () => app.project.tracks.filter(t => t.kind === 'audio').map(t => [t.id, `${t.name}, in place of what is there`]);
  const timing = () => { const d = rec.delay, ms = Math.round(d.s * 1000); return { guess: `Sound needs about ${ms} ms to the loudspeaker and back. That is only what the browser says: test it once.`, clicks: `Sound needs ${ms} ms to the loudspeaker and back. Measured, and taken out.`, claps: `You and the sound need ${ms} ms. Measured with claps, and taken out.`, song: `Sound needs ${ms} ms to the loudspeaker and back. Heard in your last recording, and taken out.`, hand: `${ms} ms are taken out, as you set it.` }[d.how]; };
  const test = () => dialog('Test the timing', el('div', {}, el('p', { textContent: 'Eight clicks play in five seconds, and the page listens how late they come back. Afterwards everything you record lands on its beat.' }), el('p', { textContent: 'With loudspeakers: just be quiet. With headphones: hold them to the microphone, or clap along with the clicks.' })), [{ label: 'Start', main: true, run: async () => {
    const r = await rec.measure(); if (!r) return; if (r.kind === 'clicks') return app.say(`Measured: ${Math.round(r.ms)} ms. Recordings land on the beat now.`, null, 6000);
    if (r.kind === 'claps') return dialog('Measured with your claps', el('p', { textContent: `Your claps came ${Math.round(r.ms)} ms after the clicks, give or take ${Math.max(Math.round(r.spread), 1)}. Nobody claps quite on the beat, so the test with the clicks is more exact.` }), [{ label: 'Use it', main: true, run: () => rec.know(r.ms / 1000, 'claps') }, { label: 'Leave it' }]);
    app.say(r.kind === 'nothing' ? 'The microphone heard nothing. Is it the right one, and is the sound loud enough?' : 'The clicks did not come through clearly. Try it louder, or closer to the microphone.', { label: 'Try again', run: test }, 9000);
  } }, { label: 'Not now' }]);
  const nudge = d => rec.know(Math.max(rec.delay.s + d / 1000, 0), 'hand');

  function draw() {
    if (host.hidden || !app.project) return; const s = mic.state, { phase, opts } = rec, run = /count|on/.test(phase), every = last(), back = kept(box);
    if (s !== 'on') box.replaceChildren(el('p', { className: 'quiet', textContent: mic.words || 'Plug in a guitar or a keyboard, or play in front of the microphone. The page listens only while the microphone is switched on here.' }), el('button', { className: 'main', data: { k: 'on' }, disabled: s === 'asking', textContent: s === 'asking' ? 'Waiting for the microphone' : s === 'failed' ? 'Try again' : 'Switch the microphone on', onclick: on }));
    else {
      const more = el('details', { open }, el('summary', { onclick: e => { open = !e.target.closest('details').open; }, textContent: 'More' }), pick('Record onto', [['', 'A new row'], ...rows()], opts.row || '', v => rec.set({ row: v })),
        mic.stereo && pick('Input', [['auto', 'Whatever has sound'], ['left', 'Left only'], ['right', 'Right only'], ['both', 'Left and right']], opts.side, v => rec.set({ side: v })),
        flip('Remove echo', opts.echo, () => again({ echo: !opts.echo }), 'For singing without headphones. It harms the sound of instruments', busy()), el('p', { className: 'quiet', textContent: 'Remove echo is for singing without headphones. For instruments leave it off.' }),
        el('h4', { textContent: 'Timing' }), el('p', { className: 'quiet', textContent: timing() }), el('div', { className: 'row' }, el('button', { textContent: 'Test the timing', disabled: busy(), data: { k: 'test' }, onclick: test }), el('button', { className: 'ic', textContent: '−', ariaLabel: 'Take out 5 ms less', title: '5 ms less: recordings land later', onclick: () => nudge(-5) }), el('button', { className: 'ic', textContent: '+', ariaLabel: 'Take out 5 ms more', title: '5 ms more: recordings land earlier', onclick: () => nudge(5) })),
        el('button', { textContent: 'Switch the microphone off', disabled: busy(), onclick: () => mic.close() }));
      box.replaceChildren(mic.devices.length > 1 || mic.label ? pick('Microphone', mic.devices.length ? mic.devices.map(d => [d.id, d.name]) : [[mic.device, mic.label]], mic.device, v => again({ device: v })) : '', meter, words,
        el('div', { className: 'row go' }, el('button', { className: run ? 'main stop' : 'main', data: { k: 'go' }, disabled: /wait|saving|test/.test(phase), title: 'R', onclick: go }, run ? 'Stop' : { wait: 'One moment', saving: 'Saving', test: 'Listening' }[phase] || 'Record'), run && el('button', { className: 'apart', textContent: 'Throw away', data: { k: 'drop' }, onclick: () => rec.cancel() }), clock),
        run ? '' : el('p', { className: 'quiet', textContent: `${where()}.${target() ? ` Goes onto "${target()}", in place of what is there.` : ''}` }),
        run || busy() ? '' : target() ? el('button', { textContent: 'Record onto a new row instead', data: { k: 'new' }, onclick: () => rec.set({ row: '' }) }) : '',
        ...(run || busy() || target() ? [] : beside().slice(0, 2)).map(t => el('button', { textContent: `Replace "${t.name}"`, title: 'It is quiet while you record, and what you record takes its place here', onclick: () => rec.set({ row: t.id }) })),
        every ? el('button', { textContent: every.label.replace(/^Put it/, 'Put the last recording'), disabled: every.off, data: { k: 'every' }, onclick: () => { every.run(); draw(); } }) : '',
        el('div', { className: 'row' }, pick('Count-in', [[0, 'None'], [1, '1 bar'], [2, '2 bars']], opts.count, v => rec.set({ count: +v })), flip('Metronome', opts.click, () => rec.set({ click: !opts.click })), flip('Hear yourself', mic.hearing, () => { mic.hear(!mic.hearing); draw(); }, 'Your own sound in the headphones. With loudspeakers it can howl')), more);
      for (const [k, sel] of box.querySelectorAll('select').entries()) if (busy()) sel.disabled = true;
      const b = box.querySelector('[data-k=go]'); b.insertAdjacentHTML('afterbegin', icon(run ? 'stop' : 'record'));
    }
    back(); if (!raf) watch();
  }
  function watch() {
    raf = 0; if (host.hidden || !host.isConnected || mic.state !== 'on' || !app.state.tool) return; const l = mic.level(), now = Date.now(), top = Math.max(...l); bars.forEach((b, i) => { b.style.clipPath = rest(l[i]); b.parentNode.hidden = i > 0 && !mic.stereo; b.classList.toggle('hot', l[i] > 0.9); });
    if (top >= peak || now - since > 3000) { peak = top; since = now; } const text = peak > 0.97 ? 'Too loud: turn it down, or step back' : peak < 0.004 ? 'Nothing to hear yet' : peak < 0.05 ? 'Rather quiet: come closer, or turn it up' : 'The level is good'; if (words.textContent !== text) words.textContent = text; words.classList.toggle('bad', peak > 0.97);
    const t = rec.phase === 'on' ? rec.time : 0, r = rec.region, show = rec.phase === 'count' ? `${Math.min(Math.max(Math.ceil(-rec.time / rec.spb), 1), rec.count)}` : rec.phase === 'on' ? r ? `Take ${Math.floor(t / rec.spb / (r[1] - r[0])) + 1}` : secs(Math.max(t, 0)) : ''; if (show !== was) clock.textContent = was = show;
    raf = requestAnimationFrame(watch);
  }
  mic.on(() => draw()); rec.on(() => draw()); app.on(w => { if (['loop', 'looping', 'mode', 'week', 'side', 'tool', 'project'].some(k => w.has(k))) draw(); }); app.player.on(w => { if (w === 'seek' || w === 'stop') draw(); });
  return { draw };
}
