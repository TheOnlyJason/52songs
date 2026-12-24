const { start } = require('./kit.cjs');
(async () => {
  const P = await start(), style = process.argv[2] || 'rnb', { page } = P;
  await P.style(style); console.log('song:', await P.ev(() => [studio.project.title, studio.project.key, studio.project.bpm]), '| next:', await P.song()); console.log('sections:', await P.sections());
  await P.wordsPage(); const hook = await P.ev(() => studio.project.sections.find(s => s.hook).name);
  const typed = await P.write(hook, ['I left the light on', 'in case you came back home', 'and every single night', 'I hear the same old song']); for (const [l, told] of typed) console.log(`typed in ${hook}: "${l}" -> under the line stands: "${told}"`);
  const seen = await P.read(); for (const s of seen) if (/chorus|hook|drop|line|more/i.test(s.name) && !/pre/i.test(s.name)) console.log(`  Words shows ${s.name}:`, JSON.stringify(s.lines));
  const last = await P.ev(() => { const i = studio.project.sections.findLastIndex(s => s.hook); studio.words.show({ section: i }); return studio.project.sections[i].name; }); await P.wait(300); await P.shot(`p1-${style}-words-last`);
  await page.click('#rail [data-v=clip]'); await P.until(() => studio.clip.panel?.clips?.size, null, 30000); await P.wait(1500); console.log('Clip:', await P.ev(() => ({ section: studio.clip.panel.named, lines: studio.clip.panel.clips.get('sing').scene.lines.map(l => l.syl.map(s => s.w).join(' ')), look: studio.clip.panel.clips.get('sing').scene.look, post: document.querySelector('.clip-post')?.textContent }))); await P.shot(`p1-${style}-clip`);
  if (P.t.errors.length) console.log('errors', P.t.errors.slice(0, 3)); await P.t.close();
})().catch(e => { console.error('FAIL', e.stack); process.exit(1); });
