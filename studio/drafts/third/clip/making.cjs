// could the page tell the story of how a song was made? a small session by hand, then what is remembered of it
const { open } = require('/tmp/claude-0/s/704629355729/scratchpad/online/studio/test/page.cjs'), serve = require('./serve.cjs');
(async () => {
  const t = await open({ width: 1366, height: 768, claude: true, fresh: true }), { page } = t; await serve(page); page.setDefaultTimeout(20000); await page.waitForSelector('#desk-start .tile'); await page.waitForFunction(() => window.studio?.booted && studio.shell.tools.size > 9 && studio.takes, null, { timeout: 30000 });
  await page.click('#desk-start [data-style=trap]'); await page.waitForFunction(() => /^o/.test(studio.state.week)); await page.waitForTimeout(1500); await page.keyboard.press('Space');
  // what a person does: next steps with Tab, a sound, a tempo, a mute
  for (let i = 0; i < 8; i++) { await page.waitForFunction(() => studio.ghost.idea || (studio.ghost.next.step && !studio.ghost.next.step.wait && !studio.ghost.next.box.hidden), null, { timeout: 5000 }).catch(() => {}); await page.keyboard.press('Tab'); await page.waitForTimeout(900); }
  await page.evaluate(() => studio.do.song.tempo(146)); await page.waitForTimeout(200);
  const r = await page.evaluate(async () => { const { heard } = await import('/takes/diff.js'), m = studio.model, l = [...m.past.map(s => [s.label, s.project]), ['now', m.project]]; return l.map(([label, p], i) => ({ i, label, tracks: p.tracks.length, clips: p.clips.length, secs: +(p.length * 60 / p.bpm).toFixed(0), next: l[i + 1] ? (() => { const h = heard(l[i + 1][1], p); return { new: h.clips.size, gone: h.lost.length, tracks: [...(h.tracks || [])].length, whole: h.whole }; })() : null })); });
  console.log(JSON.stringify(r, null, 0).replace(/\},\{/g, '},\n{')); console.log('errors', t.errors); await t.close();
})().catch(e => { console.error(e); process.exit(1); });
