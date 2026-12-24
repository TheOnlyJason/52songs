// "Stretch it to the song" on a chord loop: what comes out
const { run, at, withClaude, drop, toWav } = require('./kit.cjs');
run({ init: withClaude }, async (t, page) => {
  await t.newSong('trap'); await page.waitForTimeout(300); await drop(page, __dirname + '/snd/zork chords.wav', 'zork chords.wav'); await page.waitForTimeout(3000);
  const id = await page.evaluate(() => studio.project.tracks.at(-1).id); await toWav(page, __dirname + '/snd/drop-before.wav', { track: id, from: 0, to: 24 });
  const p = await at.song(page, 2, id); await page.mouse.click(p.x, p.y); await page.locator('#rail [data-v=tune]').click(); await page.waitForTimeout(500); await page.locator('#tool button', { hasText: /^Voice$/ }).click(); await page.waitForFunction(() => /Stretch it to the song/.test(document.querySelector('#tool').innerText) && !/Finding/.test(document.querySelector('#tool').innerText), null, { timeout: 60000 }); await page.waitForTimeout(500); await t.shot('c7-voice');
  console.log(await page.evaluate(() => document.querySelector('#tool').innerText.replace(/\n+/g, ' | ').slice(0, 1500)));
  const bpm = page.locator('#tool input[type=number]').last(); console.log('sung at', await bpm.inputValue()); await bpm.fill('100'); await bpm.press('Enter'); await page.waitForTimeout(300); const from = Date.now(); await page.locator('#tool button', { hasText: 'Stretch it to the song' }).click(); await page.waitForFunction(() => !Object.values(studio.project.samples).some(s => s.of?.due), null, { timeout: 60000 }); await page.waitForTimeout(1500); console.log('stretched after', Date.now() - from, 'ms', await t.say()); await t.shot('c7-stretched');
  console.log(JSON.stringify(await page.evaluate(i => { const qs = studio.project.patterns.filter(q => q.track === i); return studio.project.clips.filter(c => qs.some(q => q.id === c.p)).map(c => [c.t, c.len, studio.index.pats.get(c.p).len]); }, id)));
  await toWav(page, __dirname + '/snd/drop-after.wav', { track: id, from: 0, to: 18 });
});
