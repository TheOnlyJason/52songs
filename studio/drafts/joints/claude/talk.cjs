// says sentences in the real page and tells what became of each. node talk.cjs list.json ; list: [{setup?: 'js', sel?: 'js', say: [..]}]
const { start } = require('./lib.cjs'), fs = require('fs');
(async () => {
  const sets = JSON.parse(fs.readFileSync(process.argv[2])); const t = await start(), { page, say } = t; await t.play(async () => 'CLAUDE');
  for (const set of sets) {
    if (set.setup) { const r = await page.evaluate(s => (new Function('return (async () => {' + s + '})()'))(), set.setup).catch(e => `setup failed: ${e.message}`); await page.waitForTimeout(300); console.log(`\n### ${set.name || set.setup.slice(0, 100)} ${r === undefined ? '' : JSON.stringify(r)}`); } else console.log(`\n### ${set.name || ''}`);
    for (const s of set.say) {
      await page.evaluate(() => { window.base = studio.model.project; window.mem = { looping: studio.state.looping, week: studio.state.week, side: studio.state.side }; document.querySelector('#say')?.classList.remove('on'); });
      if (set.sel) await page.evaluate(s => (new Function('return (async () => {' + s + '})()'))(), set.sel);
      let r; try { r = await say(s); } catch (e) { r = { text: `(no answer: ${e.message.slice(0, 80)})`, pressed: [], buttons: [] }; } await page.waitForTimeout(set.wait || 60);
      const after = await page.evaluate(async () => { const M = await import('/model.js'); const p = studio.model.project, out = { changed: p === base ? '' : M.changes(base, p).slice(0, 4).join('; ') || 'other project', playing: studio.player.playing, looping: studio.state.looping && JSON.stringify(studio.state.loop), week: studio.state.week !== mem.week ? studio.state.week : '', side: studio.state.side !== mem.side ? studio.state.side : '', take: studio.takes.open?.title || '', rec: studio.record.rec.phase, tool: studio.state.tool, desk: studio.state.desk, dialog: document.querySelector('#dialog').open ? document.querySelector('#dialog h2')?.textContent : '', menu: !document.querySelector('#menu')?.hidden ? 'menu open' : '', last: studio.chat.log.at(-1).text }; return out; });
      console.log(`${s.padEnd(50)} ${r.asked ? 'CLAUDE' : `PAGE: ${after.last || r.text}${r.pressed.length ? ` | ${r.pressed.join(' | ')}` : ''}${r.buttons.length ? ` [${r.buttons.join(', ')}]` : ''}${r.trouble ? ` !! ${r.trouble}` : ''}`}${['changed', 'playing', 'looping', 'week', 'side', 'take', 'dialog', 'menu'].filter(k => after[k]).map(k => ` {${k}: ${after[k]}}`).join('')}${after.rec !== 'idle' ? ` {rec ${after.rec}}` : ''}${after.tool !== 'chat' ? ` {tool ${after.tool}}` : ''}${after.desk !== 'notes' ? ` {desk ${after.desk}}` : ''}`);
      await page.evaluate(async back => { const d = document.querySelector('#dialog'); if (d.open) d.close(); document.body.click(); if (studio.player.playing) studio.player.stop?.(); if (studio.record.rec.phase !== 'idle') studio.record.rec.stop?.(); if (studio.state.side !== mem.side) studio.set({ side: mem.side }); if (studio.state.looping !== mem.looping) studio.do.song.once?.(); if (studio.takes.open) studio.takes.takeBack(); let n = 0; while (back && studio.model.project !== base && n++ < 12 && studio.model.past.length) studio.undo(); if (studio.state.desk !== 'notes') studio.shell.go('notes'); }, set.keep !== true); await page.waitForTimeout(40);
    }
  }
  console.log('\nerrors', t.errors); await t.close();
})().catch(e => { console.error(e); process.exit(1); });
