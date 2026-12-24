// the entry a person would press for a loop that does not fit: "Make it sit in the song"
const { run, at, withClaude, drop, toWav } = require('./kit.cjs');
run({ init: withClaude }, async (t, page) => {
  await t.newSong('trap'); await page.waitForTimeout(300); await drop(page, __dirname + '/snd/zork chords.wav', 'zork chords.wav'); await page.waitForTimeout(3000); const id = await page.evaluate(() => studio.project.tracks.at(-1).id), p = await at.song(page, 2, id);
  await page.mouse.click(p.x, p.y); await page.waitForTimeout(150); await page.mouse.click(p.x, p.y, { button: 'right' }); await page.waitForTimeout(250); await t.item(/Make it sit in the song/); const from = Date.now(); let said = ''; for (let k = 0; k < 60; k++) { await page.waitForTimeout(500); const s = await t.say(); if (s !== said) { said = s; console.log(`${((Date.now() - from) / 1000).toFixed(1)} s: ${s}`); } if (await page.locator('dialog[open]').count()) { console.log('asks:', await page.evaluate(() => document.querySelector('dialog[open]').innerText.replace(/\n+/g, ' | '))); break; } }
  await t.shot('c9-sits'); console.log(JSON.stringify(await page.evaluate(i => { const qs = studio.project.patterns.filter(q => q.track === i); return { clips: studio.project.clips.filter(c => qs.some(q => q.id === c.p)).map(c => [c.t, +c.len.toFixed(2)]), key: studio.project.key, bpm: studio.project.bpm }; }, id)));
  await toWav(page, __dirname + '/snd/sits.wav', { track: id, from: 0, to: 23 });
});
