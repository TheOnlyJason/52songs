// a song made with the page: an instrument is called Answer. Words that are meant for Claude's answer
const { start, shot } = require('./lib.cjs');
(async () => {
  const t = await start(), { page, say } = t; await page.evaluate(() => studio.songs.make({ style: 'pop', title: 'My pop' })); await page.waitForFunction(() => studio.project.title === 'My pop');
  await t.play(async tools => { await tools.change({ title: 'A whole song', ops: [{ op: 'arrange', form: 'pop' }] }); return 'It is a song now, with three choruses.'; }); await say('make a real song out of it with some drama'); await page.evaluate(() => studio.takes.keep()); await t.play(async () => 'The bass and the kick share the same bars. Next: Make it emptier');
  await page.waitForTimeout(500); const row = await page.evaluate(() => { const v = studio.views.song; const r = v.stick.getBoundingClientRect(); return [r.left + r.width - 40, r.top + r.height - 12]; }); await page.mouse.click(...row); await page.waitForTimeout(300); console.log('selected:', await page.evaluate(() => studio.chat.aim().label));
  let r = await say('what do you think of the low end'); console.log('Claude answers:', r.text); const names = () => page.evaluate(() => studio.project.tracks.map(t => t.name + (t.mute ? ' (off)' : '') + (t.solo ? ' (solo)' : '')).join(', ')); console.log('instruments:', await names(), '| notes of Answer:', await page.evaluate(() => studio.project.patterns.filter(q => q.track === studio.project.tracks.find(t => t.name === 'Answer').id).reduce((n, q) => n + q.notes.length, 0)));
  for (const s of ['delete your answer', 'get rid of the answer', 'no answer', 'just answer']) { r = await say(s); console.log(`"${s}" -> ${r.asked ? 'CLAUDE' : r.text}\n   instruments: ${await names()}`); if (s === 'delete your answer') await shot(page, 'answer'); await page.evaluate(() => studio.undo()); }
  console.log('errors', t.errors); await t.close();
})().catch(e => { console.error(e); process.exit(1); });
