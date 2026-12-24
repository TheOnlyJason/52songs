// my own chord loop (A minor, 100 BPM) dropped into a song at 142 BPM in F minor: does it fit the tempo, and at what pitch does it play?
const { run, at, withClaude } = require('./kit.cjs');
run({ init: withClaude }, async (t, page) => {
  await t.newSong('trap'); await page.keyboard.press('Space'); await page.waitForTimeout(300);
  // way 1: Sound Finder
  await page.locator('#rail [data-v=sounds]').click(); await page.waitForTimeout(500);
  const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: 'Add sounds from my device' }).click()]); await fc.setFiles([__dirname + '/snd/zork chords.wav', __dirname + '/snd/zork drum loop.wav']); await page.waitForTimeout(4500); await t.shot('c5-two');
  console.log(await page.evaluate(() => document.querySelector('#tool').innerText.replace(/\n+/g, ' | ')));
  for (const n of ['Zork chords', 'Zork drum loop']) { const li = page.locator('.sounds li', { hasText: n }); await li.locator('.opt').click(); await page.waitForTimeout(250); console.log(n, JSON.stringify(await t.menu())); await page.keyboard.press('Escape'); await page.waitForTimeout(150); }
  await page.locator('.sounds li', { hasText: 'Zork chords' }).locator('.use').click(); await page.waitForTimeout(1200); await t.shot('c5-used'); console.log('say', await t.say());
  console.log(JSON.stringify(await page.evaluate(() => { const k = studio.project.tracks.at(-1), q = studio.project.patterns.filter(q => q.track === k.id), c = studio.project.clips.filter(c => q.some(x => x.id === c.p)); return { name: k.name, kind: k.kind, role: k.role, voices: k.voices, q: q.map(q => [q.len, q.notes]), c, say: document.querySelector('#say').textContent, samples: Object.entries(studio.project.samples).filter(([k]) => /own/.test(JSON.stringify(studio.project.samples[k]))) }; })));
});
