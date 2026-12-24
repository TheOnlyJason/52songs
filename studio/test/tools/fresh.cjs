const { open } = require('../page.cjs'); let bad = 0; const ok = (c, m) => { if (!c) { console.log(`FAIL ${m}`); bad++; } };
(async () => {
  const t = await open({ width: 1366, height: 768 }), { page } = t; await page.waitForFunction(() => window.studio?.booted, null, { timeout: 9000 }); const TIMES = 12;
  const look = () => page.evaluate(() => { const p = studio.project, q = id => p.patterns.find(x => x.id === p.clips.find(c => p.patterns.find(y => y.id === c.p).track === id).p); return { title: p.title, bpm: p.bpm, key: p.key, tune: q('lead').notes.slice(0, 14).map(n => `${n.t} ${n.n}`).join(), beat: q('drums').notes.map(n => `${n.t} ${n.x || 0}`).join(), lead: p.tracks.find(k => k.role === 'lead').sound || p.tracks.find(k => k.role === 'lead').name }; });
  for (const style of ['trap', 'pop', 'house']) {
    const seen = []; for (let i = 0; i < TIMES; i++) {
      await page.evaluate(() => studio.songs.begin()); await page.click(`.styles [data-v=${style}]`); if (i % 4 === 3) await page.getByRole('button', { name: 'Another tune' }).click(); const said = await page.evaluate(() => [...document.querySelectorAll('.newsong .fields input[type=number]')][0].value), week = await page.evaluate(() => studio.state.week);
      await page.getByRole('button', { name: 'Make the song' }).click(); await page.waitForFunction(w => studio.state.week !== w && /^o/.test(studio.state.week), week); await page.waitForTimeout(150); const now = await look(); ok(String(now.bpm) === said, `${style}: the dialog says ${said} BPM, the song has ${now.bpm}`); seen.push(now);
    }
    const count = k => new Set(seen.map(s => s[k])).size; console.log(style, 'tunes', count('tune'), 'beats', count('beat'), 'keys', count('key'), 'tempos', count('bpm'), 'leads', count('lead')); ok(count('tune') === TIMES && count('beat') === TIMES && count('key') >= 3 && count('bpm') >= 3, `${style}: twelve songs are not twelve`);
  }
  ok(await page.evaluate(() => JSON.parse(localStorage.getItem('52songs-studio/had')).length) === 3 * TIMES, 'not every song is remembered');
  const s = await open({ width: 1366, height: 768, fresh: true }), q = '.tile[data-style=trap]'; await s.page.waitForSelector(q); const shown = await s.page.evaluate(q => ({ text: document.querySelector(q + ' small').textContent, first: [...document.querySelectorAll(q + ' .beat i')].filter(i => i.style.gridRowStart === '1').map(i => +i.style.gridColumnStart - 1) }), q);
  await s.page.click(q); await s.page.waitForFunction(() => /^o/.test(studio.state.week)); await s.page.waitForTimeout(500); const made = await s.page.evaluate(() => { const p = studio.project, l = p.patterns.find(x => x.track === 'drums'); return { text: `${p.bpm} BPM`, first: [...new Set(l.notes.filter(n => !(n.x || 0) && n.t < 4).map(n => Math.round(n.t * 4)))].sort((a, b) => a - b) }; });
  ok(made.text === shown.text && made.first.join() === shown.first.join() && shown.first.length, `the tile showed ${JSON.stringify(shown)}, the song is ${JSON.stringify(made)}`); ok(!s.errors.length, `errors at the start ${s.errors.slice(0, 3)}`); await s.close();
  ok(!t.errors.length, `errors ${t.errors.slice(0, 3)}`); await t.close(); console.log(bad ? `${bad} failed` : 'all passed'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log(`FAIL ${e.stack}`); process.exit(1); });
