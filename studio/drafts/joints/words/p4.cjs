const { start } = require('./kit.cjs');
// the title stands in the first line of the hook; the clip shows other lines than the ones that were written
(async () => {
  const P = await start(), style = process.argv[2] || 'rnb', { page } = P;
  await page.click('#pick'); await P.press(/^New song/, '#menu'); await page.click(`.styles [data-v=${style}]`); await page.fill('.newsong input[type=text]', 'Roof'); await page.getByRole('button', { name: 'Make the song' }).click(); await P.until(() => /^o/.test(studio.state.week) && studio.state.desk === 'rack'); await P.wait(500); await P.ev(() => studio.do.song.stop());
  await P.song(); await P.wordsPage(); const hook = await P.ev(() => studio.project.sections.find(s => s.hook).name);
  const typed = await P.write(hook, ['Monday morning on the roof', 'nobody knows my name', 'you said you would be here by eight', 'and I believed it again']); console.log('typed', typed.length, 'lines'); for (const s of await P.read()) if (s.name === hook) console.log('Words,', s.name, JSON.stringify(s.lines));
  await P.sectionMenu(hook, 'Make a clip'); await P.until(() => studio.clip.panel?.clips?.size, null, 30000); await P.wait(1500); const c = await P.ev(() => ({ section: studio.clip.panel.named, lines: studio.clip.panel.clips.get('sing').scene.lines.map(l => l.syl.map(s => s.w + (s.join ? '' : ' ')).join('').trim()), at: studio.clip.panel.clips.get('sing').scene.lines.map(l => [l.from, l.to]), post: document.querySelector('.clip-post')?.textContent })); console.log('Clip,', c.section, JSON.stringify(c.lines)); console.log('post:', c.post);
  await P.until(() => studio.player.playing); for (const [k, i] of [[1, 0], [2, 1], [3, 2]]) { const [a, b] = c.at[i]; await P.until(([a, b]) => { const t = studio.player.position; return t > (a + b) / 2 && t < b; }, [a, b], 40000); await P.shot(`p4-${style}-${k}`); }
  if (P.t.errors.length) console.log('errors', P.t.errors.slice(0, 3)); await P.t.close();
})().catch(e => { console.error('FAIL', e.stack); process.exit(1); });
