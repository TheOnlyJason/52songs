// ready settings put in by Claude (operation "effect" with "named"): how loud before and after
const { start } = require('./lib.cjs');
(async () => {
  const t = await start(), { page } = t; await page.evaluate(() => studio.songs.make({ style: 'pop', title: 'My pop' })); await page.waitForFunction(() => studio.project.title === 'My pop');
  const loud = (tracks, named) => page.evaluate(async ([tracks, named]) => { const { renderSong } = await import('/render.js'), { measure } = await import('/export/loudness.js'), { apply } = await import('/ops.js'), base = studio.model.project, solo = p => tracks === 'mix' ? p : apply(p, [{ op: 'solo', tracks }]).project; const one = async p => { const r = await renderSong(solo(p)); return measure([r.left, r.right], r.rate).lufs; }; window.was ||= {}; const a = was[tracks] ??= await one(base), r = apply(base, [{ op: 'effect', tracks, named }]); if (r.failed.length) return r.failed[0].why; const b = await one(r.project); return `${a.toFixed(1)} -> ${b.toFixed(1)} LUFS (${(b - a) > 0 ? '+' : ''}${(b - a).toFixed(1)} dB)`; }, [tracks, named]);
  for (const [tr, l] of [['mix', ['glue', 'warm tape', 'open and bright']], ['Melody', ['warm vocal', 'up front']], ['Drums', ['punchy drums']], ['Bass', ['round bass']], ['Piano', ['wide and soft']]]) for (const n of l) console.log(`${tr.padEnd(8)} ${n.padEnd(18)} ${await loud(tr, n)}`);
  console.log('errors', t.errors); await t.close();
})().catch(e => { console.error(String(e).slice(0, 400)); process.exit(1); });
