const { start } = require('./lib.cjs');
(async () => {
  const t = await start(); 
  await t.play(async tools => { window.got = await tools.change({ title: 'A build-up', ops: [{ op: 'effect', tracks: 'Guitars', fx: 'lowpass', amount: 50 }, { op: 'move', tracks: 'Guitars', knob: 'Low-pass filter: Amount', from: 27, to: 34, start: 80, end: 0 }, { op: 'group', name: 'Voices', tracks: 'Lead vocal, Harmony' }, { op: 'effect', group: 'Voices', fx: 'delay', amount: 20 }, { op: 'move', group: 'Voices', knob: 'Delay: Amount', from: 35, to: 38, start: 0, end: 80 }] }); return 'Done.'; });
  const r = await t.say('open the guitars slowly before the first chorus, like a filter that opens'); console.log(await t.page.evaluate(() => window.got)); console.log(JSON.stringify(r.change));
  console.log('curves in the song:', JSON.stringify(await t.page.evaluate(() => studio.project.tracks.map(t => [t.name, t.lines, t.moves]).filter(x => x[1] || x[2]))));
  console.log('and the operation that moves notes in time (it had this name before):', await t.page.evaluate(async () => { const { apply, HELP } = await import('/ops.js'); return JSON.stringify([HELP.move.slice(0, 60), apply(studio.project, [{ op: 'move', tracks: 'Drums', bars: 'Chorus 1', by: 1 }]).failed]); }));
  console.log('errors', t.errors); await t.close();
})().catch(e => { console.error(e); process.exit(1); });
