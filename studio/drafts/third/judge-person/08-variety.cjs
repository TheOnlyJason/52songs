// the same person makes a Trap beat eight times: how many different tunes, drum patterns, chord rows, sound sets do they get? real clicks: New song, Trap, (Another tune), Make the song
const { run, withClaude } = require('../maker/kit.cjs'); const P = __dirname + '/pics/';
const style = process.argv[2] || 'trap';
run({ init: withClaude, width: 1366, height: 768 }, async (t, page) => {
  const seen = [];
  for (let i = 0; i < 8; i++) {
    await page.click('#new-song'); await page.waitForSelector('.styles'); await page.click(`.styles [data-v=${style}]`); await page.waitForTimeout(900); if (i === 0) await page.screenshot({ path: P + '08-dialog.png' });
    const more = page.getByRole('button', { name: /Another tune/ }); const has = await more.count(); if (i > 3 && has) { for (let k = 0; k < i - 3; k++) { await more.first().click(); await page.waitForTimeout(300); } }
    await page.getByRole('button', { name: 'Make the song' }).click(); await page.waitForFunction(() => /^o/.test(studio.state.week)); await page.waitForTimeout(900);
    seen.push(await page.evaluate(() => { const p = studio.project, x = studio.index, lead = p.tracks.find(k => /lead|vocal/.test(k.role)) || p.tracks[1], c = x.lanes.get(lead.id)[0], q = x.pats.get(c.p), n0 = q.notes[0].n, sig = q.notes.map(n => `${n.t}:${n.n - n0}`).join(' '); const d = p.tracks.find(k => k.role === 'drums'), dq = x.lanes.get(d.id).map(c => x.pats.get(c.p).notes.map(n => `${n.t}/${n.x || 0}`).join(' ')).join('|'); return { title: p.title, bpm: p.bpm, key: p.key, tune: sig, drums: dq, sounds: p.tracks.map(k => k.name + ':' + (k.sound || '')).join(',') }; }));
  }
  const uniq = k => new Set(seen.map(s => s[k])).size; console.log('songs', seen.length, 'different tunes', uniq('tune'), 'drum patterns', uniq('drums'), 'sound sets', uniq('sounds'), 'keys', uniq('key'), 'tempos', uniq('bpm'));
  for (const s of seen) console.log(s.title, s.bpm, s.key, s.tune.slice(0, 90));
});
