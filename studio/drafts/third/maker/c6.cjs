// the same loop: heard first, then used; and dropped on the timeline; then rendered apart and written as wav, to measure pitch and time
const { run, at, withClaude } = require('./kit.cjs'); const fs = require('fs');
const toWav = async (page, file, opt) => { const b64 = await page.evaluate(async o => { const { renderParts } = await import('./render.js'), { wav } = await import('./dsp.js'); const r = await renderParts(studio.project, { from: o.from, to: o.to, tracks: [o.track], tail: 0.2 }); const [l, rr] = r.tracks[o.track], w = wav([l, rr], r.rate, 16); let s = ''; const u = new Uint8Array(w.buffer || w); for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); }, opt); fs.writeFileSync(file, Buffer.from(b64, 'base64')); };
run({ init: withClaude }, async (t, page) => {
  await t.newSong('trap'); await page.waitForTimeout(300);
  await page.locator('#rail [data-v=sounds]').click(); await page.waitForTimeout(500);
  const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: 'Add sounds from my device' }).click()]); await fc.setFiles([__dirname + '/snd/zork chords.wav']); await page.waitForTimeout(3500);
  const li = page.locator('.sounds li', { hasText: 'Zork chords' }); await li.locator('.hear').click(); await page.waitForTimeout(2500); await t.shot('c6-heard'); await li.locator('.use').click(); await page.waitForTimeout(1200); await t.shot('c6-used'); console.log('say', await t.say());
  console.log(await page.evaluate(() => [...document.querySelectorAll('#say button, .sounds button')].filter(b => b.offsetParent).map(b => b.textContent.trim()).slice(-6)));
  const add = page.getByRole('button', { name: /Add the notes you heard/ }); if (await add.count()) { await add.first().click(); await page.waitForTimeout(600); console.log('added notes'); }
  const a = await page.evaluate(() => { const k = studio.project.tracks.at(-1), qs = studio.project.patterns.filter(q => q.track === k.id); return { id: k.id, name: k.name, v: k.voices, notes: qs.map(q => [q.len, q.notes]), clips: studio.project.clips.filter(c => qs.some(q => q.id === c.p)) }; }); console.log(JSON.stringify(a));
  if (a.clips.length) await toWav(page, __dirname + '/snd/out-instrument.wav', { track: a.id, from: 0, to: 32 });
  // way 2: the file on the timeline
  await page.evaluate(() => studio.shell.hide?.()); const b = fs.readFileSync(__dirname + '/snd/zork chords.wav').toString('base64');
  await page.evaluate(async b64 => { const u = Uint8Array.from(atob(b64), c => c.charCodeAt(0)), f = new File([u], 'zork chords.wav', { type: 'audio/wav' }), d = new DataTransfer(); d.items.add(f); const v = studio.views.song, r = v.over.getBoundingClientRect(), x = r.left + v.x(0) + 5, y = r.top + v.top + 60; for (const e of ['dragenter', 'dragover', 'drop']) (document.elementFromPoint(x, y) || v.over).dispatchEvent(new DragEvent(e, { bubbles: true, cancelable: true, clientX: x, clientY: y, dataTransfer: d })); }, b);
  await page.waitForTimeout(3500); await t.shot('c6-dropped'); console.log('dropped:', await t.say());
  const r = await page.evaluate(() => { const k = studio.project.tracks.at(-1), qs = studio.project.patterns.filter(q => q.track === k.id); return { id: k.id, name: k.name, kind: k.kind, v: k.voices, notes: qs.map(q => [q.len, q.notes]), clips: studio.project.clips.filter(c => qs.some(q => q.id === c.p)) }; }); console.log(JSON.stringify(r));
  // the menu of this block
  const p = await at.song(page, 2, r.id); await page.mouse.click(p.x, p.y); await page.waitForTimeout(300); await page.mouse.click(p.x, p.y, { button: 'right' }); await page.waitForTimeout(300); console.log('menu of a recording', JSON.stringify(await t.menu())); await t.shot('c6-menu'); await page.keyboard.press('Escape');
  await page.locator('#rail [data-v=tune]').click(); await page.waitForTimeout(1500); await t.shot('c6-tune'); console.log(await page.evaluate(() => document.querySelector('#tool').innerText.replace(/\n+/g, ' | ').slice(0, 1800)));
});
