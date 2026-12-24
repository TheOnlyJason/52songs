// a melody loop from a pack (100 BPM, A minor, 16 beats): dropped into the trap song (142, F minor), then into an empty song; what the page says and offers
const { run, at, withClaude, drop } = require('../maker/kit.cjs'); const P = __dirname + '/pics/';
run({ init: withClaude, width: 1366, height: 768 }, async (t, page) => {
  const shot = n => page.screenshot({ path: P + n + '.png' });
  await t.newSong('trap'); await page.keyboard.press('Space'); await page.waitForTimeout(300);
  await drop(page, __dirname + '/../maker/snd/zork chords.wav', 'chords Am 100bpm.wav', 0, 220); await page.waitForTimeout(3500); console.log('SAID', await t.say()); await shot('06-dropped');
  console.log(await page.evaluate(() => { const p = studio.project, k = p.tracks.find(x => x.kind === 'audio'), c = p.clips.filter(c => studio.index.pats.get(c.p).track === k?.id); return JSON.stringify({ bpm: p.bpm, key: p.key, track: k?.name, block: c.map(x => [x.t, x.len]) }); }));
  const pos = await page.evaluate(() => { const v = studio.views.song, p = studio.project, k = p.tracks.findIndex(x => x.kind === 'audio'), r = v.over.getBoundingClientRect(); return { x: r.left + v.x(4), y: r.top + v.y(k) + v.rowH / 2 }; });
  await page.mouse.click(pos.x, pos.y, { button: 'right' }); await page.waitForTimeout(400); console.log('MENU', JSON.stringify(await t.menu())); await shot('06-menu'); await page.keyboard.press('Escape');
  // empty song
  await t.newSong('empty'); await page.keyboard.press('Space'); await page.waitForTimeout(300);
  await drop(page, __dirname + '/../maker/snd/zork chords.wav', 'chords Am 100bpm.wav', 0, 90); await page.waitForTimeout(3500); console.log('EMPTY SAID', await t.say()); await shot('06-empty');
  const st = () => page.evaluate(() => JSON.stringify({ bpm: studio.project.bpm, key: studio.project.key, tracks: studio.project.tracks.map(k => k.name), next: document.querySelector('#next')?.innerText.replace(/\n+/g, ' | ') })); console.log(await st());
  for (let k = 0; k < 3; k++) { await page.evaluate(() => studio.views.song.scroll.focus()); await page.keyboard.press('Tab'); await page.waitForTimeout(1300); console.log('Tab', await st()); }
  console.log(await page.evaluate(() => { const am = new Set([9, 11, 0, 2, 4, 5, 7]); return JSON.stringify(studio.project.tracks.filter(k => k.kind === 'notes').map(k => { let a = 0, b = 0; for (const c of studio.index.lanes.get(k.id)) for (const n of studio.index.pats.get(c.p).notes) { b++; if (am.has(((Math.round(n.n + (c.tr || 0) + (k.tr || 0)) % 12) + 12) % 12)) a++; } return [k.name, 'in A minor', a, 'of', b]; })); })); await shot('06-empty-after');
});
