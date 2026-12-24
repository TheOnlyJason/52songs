// the page is closed (loaded again) some moments after Stop in "Sing it". What is there afterwards?
const { world, wait, W } = require('./kit.cjs'), { init, sing } = require('./voice.cjs'); const moments = process.argv.slice(2).map(Number);
const audio = () => studio.project.clips.filter(c => studio.index.tracks.get(studio.index.pats.get(c.p).track).kind === 'audio').map(c => ({ t: c.t, len: +c.len.toFixed(2), g: c.g, due: studio.project.samples[studio.index.tracks.get(studio.index.pats.get(c.p).track).voices[studio.index.pats.get(c.p).notes[0].x || 0].layers[0].y.slice(1)].of?.due }));
(async () => {
  for (const ms of moments.length ? moments : [0, 150, 500, 1200, 2500]) {
    const w = await world({ shared: true, init }), a = await w.win(), { page, ev } = a; await sing(a, 1, 5); await page.click('.sg-main'); if (ms) await wait(ms); const before = await ev(`({ step: studio.sing.step, phase: studio.record.rec.phase, audio: (${audio})(), said: document.querySelector('.sg-note')?.textContent })`); const t0 = Date.now(); await page.close({ runBeforeUnload: false });
    const b = await w.win(); const first = await b.ev(`({ audio: (${audio})(), past: studio.model.past.map(s => s.label), save: studio.state.save })`); let offered = null; for (let i = 0; i < 50 && !offered; i++) { const s = await b.said(); if (/middle of a recording/.test(s)) offered = ((Date.now() - t0) / 1000).toFixed(1); else await wait(500); }
    console.log(`== closed ${ms} ms after Stop: before ${JSON.stringify(before)}\n   opened again: ${JSON.stringify(first)}; offered: ${offered ? `after ${offered} s` : 'nothing within 25 s'}`);
    if (offered) { await b.page.click('#say button'); await wait(6000); console.log('   "Get it back":', JSON.stringify(await b.ev(`({ audio: (${audio})(), said: document.querySelector('#say').textContent, guide: studio.project.clips.filter(c => c.mute).length })`))); } console.log('   errors', b.errors.slice(0, 3)); await w.close();
  }
})().catch(e => { console.error('FAIL', e); process.exit(1); });
