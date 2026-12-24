const { start } = require('./kit.cjs');
// week 12: one note of a sung line goes up, Tab repeats it in the place it names
(async () => {
  const P = await start(), { page } = P; await page.click('#pick'); await P.press(/^Week 12/, '#menu'); await P.until(() => studio.state.week === '12'); await P.wait(800);
  await P.wordsPage(); const all = async () => (await P.read()).flatMap(s => s.lines.map(l => `${s.name}: ${l}`)); const before = await all();
  await P.ev(() => { studio.select(['vocal@8'], 'vocal@8'); studio.shell.go('notes'); }); await P.wait(500);
  const at = await P.ev(() => { const v = studio.views.notes, n = v.open.q.notes.find(m => /^all/.test(m.w)), b = v.over.getBoundingClientRect(); return { x: b.left + v.x(n.t) + 5, y: b.top + v.y(v.rowOf(v.open, n)) + v.rowH / 2, w: n.w }; }); await page.mouse.click(at.x, at.y); await P.wait(300); await page.keyboard.press('ArrowUp'); await P.wait(300); console.log('the note of', at.w, 'one step up; selected', await P.ev(() => studio.state.notes.size));
  await P.until(() => /^ripple/.test(studio.ghost.next.step?.id || ''), null, 15000); await P.wait(700); console.log('the line below says:', await P.ev(() => document.querySelector('#next').innerText.replace(/\s+/g, ' '))); await P.shot('p7-1'); await page.keyboard.press('Tab'); await P.wait(600); console.log('after Tab it says:', await P.ev(() => document.querySelector('#next').hidden ? '' : document.querySelector('#next').innerText.replace(/\s+/g, ' ')), '|', await P.say());
  await P.wordsPage(); const after = await all(); console.log('lines that changed in Words:'); before.forEach((l, i) => { if (after[i] !== l) console.log('   ', l, '->', after[i]); }); console.log('   lines', before.length, '->', after.length); await P.ev(() => studio.words.show({ line: { track: 'vocal', from: 17 } })); await P.wait(300); await P.shot('p7-2');
  if (P.t.errors.length) console.log('errors', P.t.errors.slice(0, 3)); await P.t.close();
})().catch(e => { console.error('FAIL', e.stack); process.exit(1); });
