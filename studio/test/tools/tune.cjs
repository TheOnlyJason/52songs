// node studio/test/tools/tune.cjs     slides in the browser: drawn with the mouse, a finger and the keyboard, the panel, and the pitch that is really heard. SHOTS=dir: pictures of the panel
const { open } = require('../page.cjs'), fs = require('fs'), path = require('path'), shots = process.env.SHOTS; let bad = 0;
const ok = (is, text) => { if (!is) { bad++; console.log(`FAIL ${text}`); } else if (process.env.ALL) console.log(`ok   ${text}`); }, near = (a, b, d) => Math.abs(a - b) <= d;
const start = async (o = {}) => { const t = await open({ claude: true, ...o }); await t.page.waitForFunction(() => window.studio?.project && window.studio.shell?.tools.has('tune')); await t.page.evaluate(() => { window.app = window.studio; }); return t; };
/** the loop of the bass opened, with four long notes in it */
const bass = page => page.evaluate(async () => {
  const M = await import('/model.js'), p = app.project, c = p.clips.filter(k => M.patternOf(p, k.id).track === 'bass')[0]; app.edit('test', q => M.setNotes(q, c.p, [[0, 40], [1, 47], [2, 45], [3, 40]].map(([t, n], i) => ({ ...M.patternOf(p, c.id).notes[0], t, n, l: 1, i })))); app.select([c.id]); app.set({ panel: 'notes', desk: 'notes' }); await new Promise(r => setTimeout(r, 500));
});
/** where beat t of the loop and this pitch (as written) are in the window */
const spot = (page, t, n) => page.evaluate(([t, n]) => { const v = app.views.notes, o = v.open, r = v.stick.getBoundingClientRect(); return [r.left + v.x(t), r.top + v.y(108 - n - o.shift + 0.5)]; }, [t, n]);
const notes = page => page.evaluate(() => app.views.notes.open.q.notes.map(n => ({ i: n.i, t: n.t, n: n.n, l: n.l, s: n.s }))), end = n => n.s?.p?.at(-1);
const drag = async (page, a, b) => { await page.mouse.move(...a); await page.mouse.down(); await page.mouse.move((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, { steps: 4 }); await page.mouse.move(...b, { steps: 4 }); await page.mouse.up(); };

async function desktop() {
  const t = await start({ width: 1366, height: 1100 }), { page } = t; await bass(page); await page.click('#slide'); ok(await page.getAttribute('#slide', 'aria-pressed') === 'true', 'the button switches Slide on');
  await drag(page, await spot(page, 0.98, 40), await spot(page, 0.98, 47)); let l = await notes(page); ok(end(l[0])?.[1] === 7 && near(end(l[0])[0], 1, 0.01), `the end pulled up a fifth: ${JSON.stringify(l[0].s)}`); ok(l[0].n === 40, 'the note itself stays');
  await drag(page, await spot(page, 1.02, 47), await spot(page, 1.02, 45)); l = await notes(page); ok(l[1].s?.p[0][1] === -2 && end(l[1])[1] === 0, `the beginning pulled down: ${JSON.stringify(l[1].s)}`);
  await drag(page, await spot(page, 2.25, 45), await spot(page, 2.75, 50)); l = await notes(page); ok(JSON.stringify(l[2].s?.p) === '[[0,0],[0.25,0],[0.75,5]]', `drawn from beat .25 to .75: ${JSON.stringify(l[2].s)}`);
  await drag(page, await spot(page, 2.75, 50), await spot(page, 2.5, 52)); l = await notes(page); ok(JSON.stringify(l[2].s?.p) === '[[0,0],[0.25,0],[0.5,7]]', `a point moved: ${JSON.stringify(l[2].s)}`);
  await page.keyboard.down('Control'); { const a = await spot(page, 2.5, 52); await drag(page, a, [a[0] + 7, a[1] + 5]); } await page.keyboard.up('Control'); l = await notes(page); ok(end(l[2])[1] % 1 !== 0 && end(l[2])[1] > 6, `free with Ctrl: ${JSON.stringify(l[2].s)}`);
  { const n = l[2], p = n.s.p, m = await page.evaluate(async ([i]) => { const v = app.views.notes, h = v.layers[0].handles(v, v.open, v.open.q.notes.find(k => k.i === i), v.open.q.notes.find(k => k.i === i).s).find(k => k.kind === 'way'), r = v.stick.getBoundingClientRect(); return h && [r.left + h.x, r.top + h.y]; }, [n.i]); ok(m, 'a diamond between two points'); if (m) { await drag(page, m, [m[0], m[1] + 40]); l = await notes(page); ok(end(l[2])[2] > 1, `the way bent: ${JSON.stringify(l[2].s)}`); } }
  if (shots) await page.screenshot({ path: path.join(shots, 'tune-draw.png') });
  { const a = await spot(page, 2, 45); await page.waitForTimeout(450); await page.mouse.dblclick(a[0] + 1, a[1]); l = await notes(page); ok(l[2].s.p.length === 2, `twice on a point deletes it: ${JSON.stringify(l[2].s)}`); }
  const before = JSON.stringify(await notes(page)); await page.evaluate(() => app.undo()); ok(JSON.stringify(await notes(page)) !== before, 'undo'); await page.evaluate(() => app.redo()); ok(JSON.stringify(await notes(page)) === before, 'redo');
  // the panel, with the keyboard alone
  await page.evaluate(() => { app.set({ slide: false }); app.act?.notes?.none?.(); app.set({ notes: new Set() }); app.shell.show('tune'); }); ok(await page.isDisabled('.tn-ready [data-v=next]'), 'nothing to do while no note is selected');
  await page.evaluate(() => app.set({ notes: new Set([3]) })); await page.focus('.tn-ready [data-v=scoop]'); await page.keyboard.press('Enter'); l = await notes(page); ok(l[3].s?.p[0][1] === -2, `scoop: ${JSON.stringify(l[3].s)}`);
  await page.focus('.tn-nums input'); await page.keyboard.press('Control+A'); await page.keyboard.type('-5'); await page.keyboard.press('Enter'); l = await notes(page); ok(l[3].s?.p[0][1] === -5, `how far, by number: ${JSON.stringify(l[3].s)}`); ok(await page.evaluate(() => document.activeElement?.type === 'number'), 'the field keeps the keyboard');
  await page.click('.tn-ready [data-v=shake]'); l = await notes(page); ok(l[3].s?.v && l[3].s.p, 'vibrato comes on top'); ok(await page.locator('.tn-point input').count() >= 4, 'every point in numbers'); if (shots) { await page.setViewportSize({ width: 1366, height: 800 }); await page.waitForTimeout(300); await page.screenshot({ path: path.join(shots, 'tune-1366.png') }); }
  await page.evaluate(() => app.set({ notes: new Set([0, 1, 2, 3]) })); await page.click('.tn-ready [data-v=none]'); l = await notes(page); ok(l.every(n => !n.s), 'straight again, all four'); await page.click('.tn-ready [data-v=next]'); l = await notes(page); ok(end(l[0])?.[1] === 7 && end(l[1])?.[1] === -2 && !l[3].s, 'into the next, for many at once');
  await page.click('.tn-ready [data-v=none]'); await page.click('.tn-ready [data-v=join]'); l = await notes(page); ok(l.length === 1 && near(l[0].l, 4, 0.01) && l[0].s.p.some(q => q[1] === 7), `one gliding note: ${JSON.stringify(l)}`);
  await page.fill('.tn-nums input', '0.5'); await page.keyboard.press('Enter'); l = await notes(page); ok(l.length === 1 && l[0].s.p.some(q => near(q[0], 0.5, 0.01)), `slides twice as long: ${JSON.stringify(l[0]?.s)}`);
  // what cannot slide says so
  await page.evaluate(async () => { const M = await import('/model.js'), p = M.setTrack(app.project, 'bass', {}); app.edit('test', q => ({ ...q, tracks: q.tracks.map(k => k.id === 'bass' ? { ...k, voices: k.voices.map(v => ({ ...v, layers: [{ ...v.layers[0], y: 'piano', a: {}, c: undefined }] })) } : k) })); }); ok(/piano string/.test(await page.textContent('.tn-info')), 'a piano says that it cannot slide'); ok(await page.isDisabled('.tn-ready [data-v=scoop]'), 'and offers nothing');
  if (t.errors.length) ok(false, t.errors.join(' | ')); await t.close();
}
/** the pitch in a rendered file against the line, in cents */
async function sound() {
  const t = await open({ path: 'test/sound.html' }), { page } = t; await page.waitForFunction(() => window.ready); const r = await page.evaluate(async () => {
    const { renderParts } = await import('/render.js'), M = await import('/model.js'), B = await import('/bend.js'), song = M.prepare(await (await fetch('/songs/w12.json')).json()), id = 'sub', c = song.clips.find(k => M.patternOf(song, k.id).track === id), q = M.patternOf(song, c.id), s = { p: [[0, 0], [1, 0], [1.5, 7], [2, 7], [3, -5, 0]] };
    const note = { t: 0, n: 57, l: 4, i: 0 }, p0 = { ...song, bpm: 120, sections: [{ name: 'A', t: 0, len: 8 }], tracks: song.tracks.filter(k => k.id === id).map(k => ({ ...k, fx: [], strip: undefined, duck: undefined, tr: 0, voices: [{ ...k.voices[0], len: 1, layers: [{ y: 'beep', m: 's', amp: 0.3, a: { attack: 0.02, sustain: 0.8, release: 0.1 } }] }] })), master: [], clips: [{ id: 'a', p: q.id, t: 0, len: 8 }], patterns: [{ ...q, len: 8, notes: [{ ...note, s }] }] };
    const { tracks, rate } = await renderParts(p0, { from: 0, to: 6 }), x = tracks[id][0], out = []; const zero = (a, b) => { const z = []; for (let i = Math.round(a * rate); i < b * rate; i++) if (x[i] <= 0 && x[i + 1] > 0) z.push((i - x[i] / (x[i + 1] - x[i])) / rate); return z; }, z = zero(0.1, 1.9);
    for (let i = 4; i < z.length; i += 2) { const mid = (z[i] + z[i - 4]) / 2, hz = 4 / (z[i] - z[i - 4]); out.push(1200 * Math.log2(hz / (220 * 2 ** (B.at(s, mid * 2, 0.5) / 12)))); } let jump = 0; for (let i = Math.round(0.1 * rate); i < 1.9 * rate; i++) jump = Math.max(jump, Math.abs(x[i + 1] - x[i])); let top = 0; for (const v of x) top = Math.max(top, Math.abs(v)); const abs = out.map(Math.abs).sort((a, b) => a - b); return { n: abs.length, mid: abs[abs.length >> 1], most: abs[Math.floor(abs.length * 0.98)], jump: jump / top };
  });
  ok(r.n > 100 && r.mid < 5 && r.most < 25, `heard against drawn: ${JSON.stringify(r)}`); ok(r.jump < 2 * Math.PI * 330 / 44100 * 1.4, `no clicks: ${JSON.stringify(r)}`); if (process.env.ALL) console.log(JSON.stringify(r)); if (t.errors.length) ok(false, t.errors.join(' | ')); await t.close();
}
async function phone() {
  for (const [width, height, touch] of [[390, 780, true], [800, 390, true], [900, 700, false]]) {
    const t = await start({ width, height, touch }), { page } = t, size = `${width}×${height}`; await bass(page);
    if (touch) {
      await page.evaluate(() => { const e = document.querySelector('#slide'); e.scrollIntoView({ inline: 'center', block: 'nearest' }); }); await page.tap('#slide'); ok(await page.evaluate(() => app.state.slide), `${size}: Slide on`); const cdp = await page.context().newCDPSession(page), touchAt = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p[0], y: p[1] }] : [] });
      await page.waitForTimeout(300); const a = await spot(page, 0.5, 40), b = await spot(page, 0.5, 43); await touchAt('touchStart', a); await page.waitForTimeout(200); for (let i = 1; i <= 6; i++) { await touchAt('touchMove', [a[0], a[1] + (b[1] - a[1]) * i / 6]); await page.waitForTimeout(20); } await touchAt('touchEnd'); const l = await notes(page); ok(l[0].s?.p.some(q => q[1] === 3), `${size}: a finger pulls a slide: ${JSON.stringify(l[0].s)}`);
      if (shots) await page.screenshot({ path: path.join(shots, `tune-draw-${width}.png`) });
    } else await page.evaluate(() => app.set({ notes: new Set([1]) }));
    await page.evaluate(() => app.shell.show('tune')); await page.waitForTimeout(200); const wide = await page.evaluate(() => [document.documentElement.scrollWidth - innerWidth, document.querySelector('.tune').scrollWidth - document.querySelector('.tune').clientWidth, Math.min(...[...document.querySelectorAll('.tune button, .tune input[type=number], .tune select')].filter(e => e.offsetParent).map(e => e.offsetHeight))]);
    ok(wide[0] <= 0 && wide[1] <= 0, `${size}: nothing wider than the panel (${wide})`); if (touch) ok(wide[2] >= 40, `${size}: big enough for a thumb (${wide[2]})`); if (shots) await page.screenshot({ path: path.join(shots, `tune-${width}.png`) }); if (t.errors.length) ok(false, `${size}: ${t.errors.join(' | ')}`); await t.close();
  }
}
Promise.all([desktop(), sound(), phone()].map(p => p.catch(e => ok(false, String(e.stack || e).slice(0, 700))))).then(() => { console.log(bad ? `${bad} wrong` : 'all right'); process.exit(bad ? 1 : 0); });
