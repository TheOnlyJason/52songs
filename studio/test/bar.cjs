// node studio/test/bar.cjs [phone] [JOB ...]   the jobs of PLAN.md, part 8, with a stopwatch
const { open } = require('./page.cjs'), fs = require('fs'), path = require('path');
const args = process.argv.slice(2), phone = args.includes('phone'), wanted = args.filter(a => a !== 'phone');
const SIZE = phone ? { width: 390, height: 780, touch: true } : { width: 1366, height: 768 }, SLOWER = 4;   // a phone's processor is about four times slower than this one
const rows = [], sec = ms => ms === null ? '-' : ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(1)} s`;
const put = (job, limit, measured, met, note = '') => rows.push({ job, limit, measured, met: met === null ? 'not known' : met === undefined ? 'missing' : met ? 'yes' : 'NO', note });

function inPage() {
  // counted from the press itself, so that the time this script needs to find and press a button is not in it
  const w = window.watch = { at: 0, presses: 0 }; for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, e => { if (e.isTrusted) { w.at = performance.now(); if (ev === 'pointerdown') w.presses++; } }, true);
  w.until = (fn, most = 30000) => new Promise(ok => { const from = performance.now(), look = () => { let r = false; try { r = fn(); } catch { /* not there yet */ } if (r) ok(performance.now() - w.at); else if (performance.now() - from > most) ok(null); else setTimeout(look, 4); }; look(); });
  w.sounds = () => studio.player.playing && studio.player.peak > 0.01;
}
async function begin(more = {}, before) {
  const t = await open({ ...SIZE, claude: true, path: 'songs/none', ...more }), { page } = t; page.setDefaultTimeout(8000); await page.addInitScript(inPage); if (before) await page.addInitScript(before);
  if (phone) { const c = await page.context().newCDPSession(page); t.slow = rate => c.send('Emulation.setCPUThrottlingRate', { rate }); await t.slow(SLOWER); }
  await page.goto(`${t.url}index.html`); await page.waitForFunction(() => window.studio?.booted, null, { timeout: 40000 }); await page.evaluate(() => studio.tools); t.errors.length = 0; t.press = s => phone ? page.tap(s) : page.click(s); return t;
}
const clock = (page, fn, most) => page.evaluate(([f, m]) => watch.until(eval(`(${f})`), m), [String(fn), most]);
const timed = async (page, act, fn, most) => { await act(); return clock(page, fn, most); };
const tool = async (t, id) => { if (await t.page.evaluate(i => studio.state.tool !== i, id)) await t.press(`#rail [data-v=${id}]`); await t.page.waitForSelector(`.tool.${id}`); };
const words = (page, re) => page.evaluate(s => [...document.querySelectorAll('#tool button, #tool label, #tool input')].filter(e => e.offsetParent).some(e => new RegExp(s, 'i').test(`${e.textContent} ${e.getAttribute('aria-label') || ''} ${e.placeholder || ''}`)), re);
async function song(t, style) {
  const { page } = t; if (await page.locator('#new-song').isVisible()) await t.press('#new-song'); else { await t.press('#pick'); await page.locator('[role^=menuitem]', { hasText: /^New song$/ }).first()[phone ? 'tap' : 'click'](); }
  if (style) await t.press(`.styles [data-v=${style}]`); const b = page.getByRole('button', { name: 'Make the song' }); await (phone ? b.tap() : b.click()); await page.waitForFunction(() => /^o/.test(studio.state.week));
}

/** a made-up voice in the place of the microphone. Called during the count-in, singer(notes) comes in on the first beat, as late as the page believes a person hears it; returns the seconds until it is through */
const singer = () => { navigator.mediaDevices.getUserMedia = async () => { await studio.player.wake(); const { ctx } = studio.player, out = ctx.createMediaStreamDestination(), calm = ctx.createConstantSource(); calm.offset.value = 1e-5; calm.connect(out); calm.start(); window.singer = async notes => { const { sing } = await import('/test/tools/singer.js'), v = sing(notes), b = ctx.createBuffer(1, v.x.length, v.rate), s = ctx.createBufferSource(); b.copyToChannel(v.x, 0); s.buffer = b; s.connect(out); const R = studio.record.rec, heard = R.delay?.s || 0, beat = R.phase === 'count' || R.phase === 'on' ? ctx.currentTime + R.t0 - studio.player.engine.now() + heard : 0; s.start(Math.max(beat, 0)); return Math.max(beat - ctx.currentTime, 0) + v.x.length / v.rate; }; return out.stream; }; };

const tune = async () => { const { apply } = await import('./ops.js'); let [p, id] = studio.sounds.put(studio.project, null, 'bell-pretty', { name: 'Tune' }); const r = apply(p, [{ op: 'write', track: id, notes: '1: 1 G4 1, 2 C5 .5, 2.5 Bb4 .5, 3 Ab4 2\n2: 1 G4 1, 2 F4 .5, 2.5 Eb4 .5, 3 D4 2' }]).project; studio.edit('a tune of two bars', () => r); const c = studio.project.clips.find(k => studio.project.patterns.find(q => q.id === k.p).track === id); studio.select([c.id], c.id); studio.shell.go('notes'); };

const JOBS = {
  async load() {
    const from = Date.now(), t = await begin(), { page } = t, m = await page.evaluate(() => { const l = performance.getEntriesByType('resource'); return { ms: performance.now(), mb: l.reduce((a, r) => a + r.decodedBodySize, 0) / 1e6, files: l.length }; });
    put('The page can be used', 'none set', sec(m.ms), null, `${m.files} files, ${m.mb.toFixed(1)} MB, all from this computer; ${sec(Date.now() - from)} with the start of the browser`);
    const s = await timed(page, () => t.press('#play'), () => watch.sounds()), mb = await page.evaluate(() => performance.getEntriesByType('resource').reduce((a, r) => a + r.decodedBodySize, 0) / 1e6); put('First sound of a finished song', 'none set', sec(s), null, `${mb.toFixed(1)} MB fetched by then`);
    await page.waitForTimeout(500); await t.press('#play'); await page.waitForTimeout(400); const again = await timed(page, () => t.press('#play'), () => watch.sounds()); put('Play, once it has sounded', 'none set', sec(again), null);
    // the browser slows a page down by keeping the processor busy, which would be counted here
    const cdp = await t.browser.newBrowserCDPSession(), cpu = async () => (await cdp.send('SystemInfo.getProcessInfo')).processInfo, load = async ms => { const a = await cpu(), at = Date.now(); await page.waitForTimeout(ms); const b = await cpu(), span = (Date.now() - at) / 1000; return b.reduce((x, p) => x + p.cpuTime - (a.find(q => q.id === p.id)?.cpuTime ?? p.cpuTime), 0) / span * 100; }, rss = async () => (await cpu()).filter(p => p.type === 'renderer').reduce((a, p) => { try { return a + +/VmRSS:\s+(\d+)/.exec(fs.readFileSync(`/proc/${p.id}/status`, 'utf8'))[1] / 1024; } catch { return a; } }, 0);
    await t.slow?.(1); const on = await load(5000), big = await rss(); await t.press('#stop'); await page.waitForTimeout(1500); const off = await load(4000); put('Processor while it plays', 'none set', `${Math.round(on)} %`, null, '100 % = one of the four cores; drawing is done by the processor here, a real graphics card takes that over'); put('Processor while it stands still', 'none set', `${Math.round(off)} %`, null); put('Memory of the page', 'none set', `${Math.round(big)} MB`, null); return t;
  },
  async beat() {
    const t = await begin({ fresh: true }), { page } = t; await page.waitForSelector('#desk-start .tile'); const s = await timed(page, () => t.press('#desk-start [data-style=trap]'), () => watch.sounds() && /^o/.test(studio.state.week)), m = await page.evaluate(() => ({ all: performance.now(), n: watch.presses }));
    put('From opening the page to a beat of one\'s own that plays', '20 s, 3 clicks', s === null ? 'silent' : `${sec(m.all)}, ${m.n} click${m.n === 1 ? '' : 's'}`, s !== null && m.all < 20000 && m.n <= 3, `the first visit, from the start panel; the machine's part, opening included; ${sec(s)} from the press to sound`); return t;
  },
  async hum() {
    const t = await begin({}, singer), { page } = t; await song(t, 'ballad'); await page.evaluate(() => { const l = studio.project.tracks.find(k => k.role === 'lead'); studio.edit('room for a tune', p => ({ ...p, clips: p.clips.filter(c => p.patterns.find(q => q.id === c.p).track !== l.id) })); studio.record.hands.choose(l.id); studio.player.seek(0); });
    const ready = await timed(page, () => tool(t, 'play'), () => studio.player.status === 'ready' && studio.player.hint === 'interactive', 40000), opened = Date.now(); page.setDefaultTimeout(40000); await t.press('.tool [data-k=hum]'); const stood = Date.now() - opened; await page.waitForFunction(() => studio.record.rec.phase === 'count' && studio.record.rec.t0, null, { timeout: 20000, polling: 15 });
    const line = [67, 69, 71, 74, 72, 71, 69, 67], beside = [30, -35, 25, -30, 35, -20, 30, -25], late = [0.02, 0.05, 0, 0.04, 0.03, 0.06, 0.01, 0.04]; await page.evaluate(([l, o, d]) => { const q = 60 / studio.project.bpm; window.had = new Set(studio.project.patterns); return singer(l.map((n, i) => ({ t: i * q + d[i], l: q * 0.85, n: n - 12, off: o[i], v: 'uoa'[i % 3] }))); }, [line, beside, late]);
    const r = await page.evaluate(async () => { const until = async f => { while (!f()) await new Promise(ok => setTimeout(ok, 8)); }; await until(() => studio.record.rec.phase === 'on'); await until(() => studio.record.rec.phase !== 'on'); const at = performance.now(); await until(() => !studio.record.hum.on && studio.project.patterns.some(q => !had.has(q))); return { ms: performance.now() - at, notes: studio.project.patterns.find(q => !had.has(q)).notes.map(n => [n.t, n.n]), say: document.querySelector('#say').textContent }; });
    const right = line.filter((n, i) => r.notes.some(([b, p]) => Math.abs(b - i) < 0.13 && (p - n) % 12 === 0)).length; if (process.env.STEPS) console.error(JSON.stringify(r)); put('A hummed or tapped idea is notes on the grid', '5 s', sec(r.ms), r.ms <= 5000 && right >= 7 && r.notes.length <= 9, `counted from the end of the round; ${sec(ready)} before, until the panel Play is ready, and ${sec(stood)} until it takes a press; a made-up voice, 8 notes, up to 0.35 semitones and 60 ms beside: ${right} of 8 right, ${r.notes.length} written`); return t;
  },
  async ghost() {
    const t = await begin(), { page } = t; await song(t, 'empty'); await page.evaluate(tune); await page.waitForTimeout(1000); await page.evaluate(() => { const l = studio.index.pats.get(studio.state.pattern).notes; studio.set({ notes: new Set([l.at(-1).i]) }); studio.views.notes.scroll.focus(); window.was = studio.ghost.idea; window.wasP = studio.project; });
    const s = await timed(page, () => page.keyboard.press('ArrowUp'), () => studio.project !== wasP && studio.ghost.idea && studio.ghost.idea !== was, 4000); await page.evaluate(() => studio.set({ notes: new Set() })); const show = page.locator('.ghost button', { hasText: 'how the idea' }), far = phone && await show.isVisible(); if (far) { await show.tap(); await page.waitForTimeout(600); }
    await page.evaluate(() => { window.was = studio.ghost.idea; window.wasP = studio.project; }); const k = await timed(page, () => phone ? page.locator('.ghost button', { hasText: 'Keep' }).first().tap() : page.keyboard.press('Tab'), () => studio.project !== wasP && (!studio.ghost.idea || studio.ghost.idea !== was), 4000);
    put('The next bars stand there', '0.1 s', sec(s), s !== null && s <= 100, `after a note of a tune of two bars was moved; ${sec(k)} to keep them${far ? '; out of sight until the button for the idea is tapped' : ''}`); return t;
  },
  async next() {
    const t = await begin(), { page } = t; await song(t, 'empty'); await page.evaluate(tune); const has = await page.evaluate(() => Boolean(studio.ghost.next));
    await page.waitForTimeout(800); await page.evaluate(() => studio.views.notes.scroll.focus()); const from = Date.now(), log = []; let idle = 0, slow = 0;
    while (has && idle < 4 && log.length < 40 && Date.now() - from < 45000) {
      // a Tab that comes before the next step stands there goes to the page, which moves the focus away for good
      await page.waitForFunction(() => studio.ghost.idea || (studio.ghost.next.step && !studio.ghost.next.step.wait && !studio.ghost.next.box.hidden), null, { timeout: 3000 }).catch(() => {});
      const was = await page.evaluate(() => { window.was = studio.project; return { text: studio.ghost.next.box.hidden ? '' : studio.ghost.next.words.textContent }; }); const button = page.locator('.ghost button, .next button', { hasText: /^(Keep|Take it|Do it)/ }).first(); if (phone && await button.isVisible()) await button.tap(); else await page.keyboard.press('Tab');
      const ms = await clock(page, () => studio.project !== was, 2500); if (ms === null) idle++; else { idle = 0; slow = Math.max(slow, ms); log.push(was.text || 'ghost notes'); } await page.waitForTimeout(150);
    }
    const r = await page.evaluate(() => ({ sections: studio.project.sections.length, bars: studio.project.length / studio.project.bar, tracks: studio.project.tracks.length })), ms = Date.now() - from; if (process.env.STEPS) console.error(log.join('\n'), r);
    put('From two bars to a finished song with one key', '2 min', has ? `${sec(ms)}, ${log.length} times Tab` : '-', has ? ms <= 120000 && r.sections >= 5 : undefined, has ? `${r.bars} bars, ${r.sections} sections, ${r.tracks} instruments; the longest step ${sec(slow)}; without listening in between` : ''); return t;
  },
  async sound() {
    const t = await begin(), { page } = t; await song(t, 'trap'); await t.press('#play'); await clock(page, () => watch.sounds()); await tool(t, 'sounds'); await page.waitForTimeout(500); await page.focus('#sounds-words'); await page.keyboard.insertText('a darker 808 that fits this kic'); await page.waitForTimeout(400); await page.evaluate(() => { window.first = document.querySelector('.sounds li'); });
    const l = await timed(page, () => page.keyboard.press('k'), () => document.querySelector('.sounds li') !== first && /808/.test(document.querySelector('.sounds li b').textContent), 5000), h = await timed(page, () => t.press('.sounds li .hear'), () => studio.player.project !== studio.project && watch.sounds() && studio.player.live === studio.player.project, 6000);
    put('"A darker 808 that fits this kick" is heard in the song', '1 s', l === null || h === null ? '-' : sec(l + h), l !== null && h !== null && l + h <= 1000, `${sec(l)} until the list, ${sec(h)} from the press until it plays; the file comes from this computer`); return t;
  },
  async arrange() {
    const t = await begin(), { page } = t; await song(t, 'trap'); await page.waitForTimeout(500); const s = await timed(page, () => t.press('#rail [data-v=arrange]'), () => document.querySelectorAll('.arr .row').length > 2, 8000); await page.evaluate(() => { window.was = studio.project; });
    const m = await timed(page, () => t.press('[data-k=three]'), () => studio.project !== was && studio.takes.open, 8000), n = await page.evaluate(() => studio.takes.open?.versions.length || 0); put('8 bars become a song, three shapes to compare by ear', '1 s each', `${sec(m)}, ${n} shape${n === 1 ? '' : 's'}`, m !== null && m <= 1000 && n >= 3, `all of them together; ${sec(s)} until the plan is seen`); return t;
  },
  async mix() {
    const t = await begin(), { page } = t; await page.evaluate(async () => { const { apply } = await import('./ops.js'); studio.edit('spoil it', p => apply(p, [{ op: 'level', tracks: ['Lead vocal'], db: -12 }, { op: 'eq', tracks: ['Bass'], kind: 'bell', hz: 65, db: 9, q: 1 }]).project, { quiet: true }); }); await tool(t, 'doctor'); await page.locator('.doctor button', { hasText: 'Check the mix' })[phone ? 'tap' : 'click']();
    const [f, x] = await Promise.all([clock(page, () => document.querySelector('.doctor .card'), 60000), clock(page, () => studio.doctor.result?.found.some(k => k.fix), 60000)]), n = await page.evaluate(() => studio.doctor.result?.found.map(k => k.title).slice(0, 3).join('; ')); put('What is wrong with the mix, with a fix to hear', '10 s', sec(x), x !== null && x <= 10000, `first finding after ${sec(f)}: ${n}`); return t;
  },
  async wish() {
    const t = await begin({}, () => {
      window.asked = 0; const sample = async (turns, o = {}) => { window.asked++; const c = (o.tools || []).find(x => x.name === 'change'); if (c) await c.execute({ title: 'Bass louder in the choruses', ops: [{ op: 'level', tracks: ['Bass'], at: 'choruses', db: 3 }] }); return { text: 'The bass is 3 dB louder in the choruses.' }; };
      sample.limits = async () => ({ maxPromptBytes: 262144, tools: { maxCount: 16 } }); sample.json = async () => ({}); window.mockMore = { sample };
    }), { page } = t; await page.waitForSelector('#rail [data-v=chat]'); await tool(t, 'chat'); await page.waitForTimeout(300); await page.focus('.chat textarea'); await page.keyboard.insertText('bass louder in the chorus'); await page.evaluate(() => { window.was = studio.project; });
    const s = await timed(page, () => phone ? page.tap('.chat form [type=submit]') : page.keyboard.press('Enter'), () => studio.project !== was, 6000), n = await page.evaluate(() => asked); put('A simple wish in words is done', '0.2 s, without asking Claude', sec(s), s !== null && s <= 200 && !n, n ? `Claude was asked ${n} time${n === 1 ? '' : 's'}; a stand-in answered at once` : ''); await page.evaluate(() => { window.was = studio.project; asked = 0; }); await page.waitForTimeout(500); await page.focus('.chat textarea'); await page.keyboard.insertText('the second verse feels empty, give it something dreamy'); const w = await timed(page, () => phone ? page.tap('.chat form [type=submit]') : page.keyboard.press('Enter'), () => studio.project !== was, 6000); put('Any other wish is there to hear, before and after', '30 s', w === null ? '-' : `${sec(w)} + Claude`, null, 'only the page\'s own part can be measured here'); return t;
  },
  async guide() {
    const t = await begin(), { page } = t; await tool(t, 'brain'); const file = page.locator('.brain .guide input[type=file]').first(), has = await file.count(), from = Date.now(); if (has) { await file.setInputFiles(path.resolve(__dirname, '../../week-12/preview.mp3')); await page.waitForFunction(() => studio.brain.guide, null, { timeout: 62000 }); }
    const g = await page.evaluate(() => studio.brain.guide && { bpm: studio.brain.guide.bpm, key: studio.brain.guide.key }), ms = Date.now() - from; put('A song somebody loves as a guide', '60 s', has ? sec(ms) : '-', has ? ms <= 60000 && [26, 52, 104].some(b => Math.abs(g.bpm - b) < 1) && /^(Gb|F#) major/.test(g.key) : undefined, has ? `week 12, 52 BPM in Gb major (half or double counts as right); the page says ${g.bpm} BPM, ${g.key}` : ''); return t;
  },
  async sing() {
    const t = await begin({}, singer), { page } = t;
    await song(t, 'ballad'); await tool(t, 'record'); await t.press('.record [data-k=on]'); await page.waitForFunction(() => studio.record.mic.state === 'on'); await t.press('.record [data-k=go]'); await page.waitForFunction(() => studio.record.rec.phase === 'count' && studio.record.rec.t0, null, { timeout: 15000, polling: 15 });
    const line = [67, 69, 71, 74, 72, 71, 69, 67, 66, 69, 71, 67], beside = [40, -45, 30, -50, 55, -35, 45, -40, 60, -30, 35, -45], long = await page.evaluate(([l, o]) => { const q = 60 / studio.project.bpm; return singer(l.map((n, i) => ({ t: 0.02 + i * q, l: q * 0.9, n: n - 12, off: o[i], vib: i % 4 === 3 ? 40 : 0, v: 'aeiou'[i % 5] }))); }, [line, beside]); await page.waitForTimeout(long * 1000);
    const kept = await timed(page, () => t.press('.record [data-k=go]'), () => studio.record.rec.phase === 'idle' && studio.project.tracks.some(k => k.kind === 'audio'), 20000), from = Date.now(); await page.evaluate(() => { window.sung = studio.project; }); await t.press('#say button:has-text("Make it sit in the song")'); await page.waitForFunction(() => Object.values(studio.project.samples).some(x => x.of?.notes?.length), null, { timeout: 30000 }); await page.waitForFunction(() => studio.project !== sung, null, { timeout: 20000 });
    const ms = Date.now() - from; if (process.env.STEPS) console.error(await page.evaluate(() => JSON.stringify(Object.entries(studio.project.samples).filter(([, v]) => v.sung || /own:/.test(v.src || '')).map(([k, v]) => [k, v])).slice(0, 900)), await page.evaluate(() => document.querySelector('#say').textContent));
    put('A sung verse sits in the song, best take, in tune', '1 min', sec(kept + ms), kept !== null && kept + ms <= 60000, `a made-up singer, one take of 10 s, up to 0.6 semitones beside the notes; ${sec(kept)} until it is in the song, ${sec(ms)} for "Make it sit in the song" in the message after it; the result was not listened to`); return t;
  },
  async jam() {
    const t = await begin(), { page } = t; await tool(t, 'jam').catch(() => {}); await t.press('.jam-start'); await page.waitForFunction(() => studio.jam.stage?.jam, null, { timeout: 30000 });
    const r = await page.evaluate(async () => {
      let a = 7; const dice = () => { a = (a * 16807) % 2147483647; return a / 2147483647; }, beat = 60 / 96, from = performance.now() + 100, fire = (type, code) => window.dispatchEvent(new KeyboardEvent(type, { code, key: 'x', bubbles: true, cancelable: true })), riff = [[0, 'KeyN', 1], [1, 'KeyQ', 0.5], [1.5, 'KeyW', 0.5], [2, 'KeyE', 1.5], [3.5, 'KeyW', 0.5], [4, 'KeyQ', 1], [5, 'KeyN', 0.5], [5.5, 'KeyB', 0.5], [6, 'KeyN', 2]];
      for (let k = 0; k < 4; k++) for (const [b, code, l] of riff) { const at = from + (k * 8 + b) * beat * 1000 + (dice() + dice() + dice() - 1.5) * 21; setTimeout(() => fire('keydown', code), at - performance.now()); setTimeout(() => fire('keyup', code), at + l * beat * 850 - performance.now()); }
      let drums = null; while (performance.now() - from < 19000) { if (studio.jam.stage.jam.on.drums) { drums = performance.now() - from; break; } await new Promise(ok => setTimeout(ok, 15)); } await new Promise(ok => setTimeout(ok, 1500)); return { drums, bpm: document.querySelector('[data-is=bpm]').textContent };
    }); put('The band has the beat after somebody begins to play', '5 s', sec(r.drums), r.drums !== null && r.drums <= 5000 && Math.abs(r.bpm - 96) <= 3, `a loose riff at 96 BPM on the computer's keys; the band says ${r.bpm}`); return t;
  },
  async lost() {
    const t = await begin(), { page } = t, gone = [], notes = () => page.evaluate(() => JSON.stringify(studio.project.patterns.map(q => q.notes.map(n => [n.t, n.n, n.x || 0, n.v ?? 1])))), again = async name => { const was = await notes(); await page.reload(); await page.waitForFunction(() => window.studio?.booted); await page.evaluate(() => studio.tools); if (await notes() !== was) gone.push(name); };
    await song(t, 'trap'); await again('a song just made'); await page.evaluate(() => studio.shell.go('rack')); await page.waitForFunction(() => studio.rack.rows.some(x => x.kind === 'drum')); await page.evaluate(() => { const r = studio.rack, k = r.rows.find(x => x.kind === 'drum'); r.set(k, 3, 'x', 'z'); }); await again('a step just set'); await tool(t, 'arrange'); await t.press('[data-k=make]'); await page.waitForFunction(() => studio.takes.open); await again('an open take');
    put('Lost work', 'never', gone.length ? `lost: ${gone.join(', ')}` : 'none in 3 tries', !gone.length, 'the page loaded again in the very moment after a new song, a step, a take'); return t;
  },
};
(async () => {
  const names = wanted.length ? wanted : Object.keys(JOBS); let broken = 0;
  for (const n of names) { if (!JOBS[n]) { console.error(`no job ${n}: ${Object.keys(JOBS).join(' ')}`); process.exit(2); } const t0 = Date.now(), had = rows.length; let t; const watchdog = new Promise((_, no) => setTimeout(() => no(new Error('took over 70 s')), 70000).unref()); try { t = await Promise.race([JOBS[n](), watchdog]); if (t.errors.length) rows.at(-1).note += `; errors on the page: ${t.errors.slice(0, 2).join(' | ')}`; } catch (e) { broken++; rows.splice(had); put(n, '', 'the script broke', null, e.message.split('\n')[0]); if (process.env.STEPS) console.error(e.message); } await t?.close(); console.error(`${n} ${Math.round((Date.now() - t0) / 1000)} s`); }
  console.log(`\n${phone ? `Phone, 390x780, processor slowed down ${SLOWER} times` : 'Computer, 1366x768'}\n\n| job | limit | measured | met | |\n|---|---|---|---|---|`); for (const r of rows) console.log(`| ${r.job} | ${r.limit} | ${r.measured} | ${r.met} | ${r.note} |`); process.exit(broken ? 1 : 0);
})();
