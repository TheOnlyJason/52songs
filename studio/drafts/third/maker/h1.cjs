// beginning a beat from a loop, as with any sample pack: empty song, drop the loop, let Next go on
const { run, at, withClaude, drop } = require('./kit.cjs');
run({ init: withClaude }, async (t, page) => {
  await t.newSong('empty'); await page.keyboard.press('Space'); await page.waitForTimeout(300);
  await drop(page, __dirname + '/snd/zork chords.wav', 'zork chords.wav', 0, 90); await page.waitForTimeout(3500); console.log(await t.say()); await t.shot('h1-dropped');
  const st = () => page.evaluate(() => JSON.stringify({ bpm: studio.project.bpm, key: studio.project.key, tracks: studio.project.tracks.map(k => k.name), len: studio.length, next: document.querySelector('.next')?.innerText.replace(/\n+/g, ' | ') })); console.log(await st());
  for (let k = 0; k < 3; k++) { await page.evaluate(() => studio.views.song.scroll.focus()); await page.keyboard.press('Tab'); await page.waitForTimeout(1200); console.log('Tab', await st()); }
  const N = 'C C# D Eb E F F# G Ab A Bb B'.split(' '); console.log(await page.evaluate(N => studio.project.tracks.filter(k => k.kind === 'notes').map(k => { const s = {}; for (const c of studio.index.lanes.get(k.id)) for (const n of studio.index.pats.get(c.p).notes) { const x = N[((Math.round(n.n + (c.tr || 0) + (k.tr || 0)) % 12) + 12) % 12]; s[x] = (s[x] || 0) + 1; } return `${k.name}: ${JSON.stringify(s)}`; }), N)); await t.shot('h1-after');
});
