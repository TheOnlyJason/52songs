// An empty song gets a loop from a file: length, sections, blocks, what repeats, and what happens next (a longer loop, hits in the rack, Undo)
const TREE = process.argv[2] || 'tree', R = `/tmp/claude-0/s/704629355729/scratchpad/review/${TREE}/studio`, { open } = require(`${R}/test/page.cjs`);
(async () => {
  const S = await import(`${R}/test/tools/loop-sounds.mjs`), t = await open({ width: 1366, height: 900, claude: true }), { page } = t; page.setDefaultTimeout(20000); try {
    await page.waitForFunction(() => window.studio?.booted && studio.loops, null, { timeout: 60000 });
    const file = S.wavOf(S.chordLoop()).toString('base64'), state = () => page.evaluate(() => { const p = studio.project, x = studio.index; return { bars: p.length / p.bar, sections: p.sections.map(s => `${s.name} ${s.t / p.bar}+${s.len / p.bar}`).join(), loop: studio.state.loop && studio.state.loop.slice(0, 2).map(v => v / p.bar).join('-'), looping: studio.state.looping, region: studio.player.region?.map(v => v / p.bar).join('-'), blocks: p.clips.map(c => `${x.tracks.get(x.pats.get(c.p).track).name} ${c.t / p.bar}+${(c.len / p.bar).toFixed(2)} (loop of ${(x.pats.get(c.p).len / p.bar).toFixed(2)}, ${x.pats.get(c.p).notes.length} notes)`).join(', ') }; });
    const drop = (name, at) => page.evaluate(async ([n, b, at]) => { const u = Uint8Array.from(atob(b), c => c.charCodeAt(0)); await studio.takeFiles([new File([u], n, { type: 'audio/wav' })], { t: at }); }, [name, file, at]);
    await page.evaluate(() => studio.songs.make({ style: 'empty', bpm: 120, key: 'C minor', title: 'Empty' })); await page.waitForTimeout(400); console.log(TREE, 'new song      ', JSON.stringify(await state()));
    await drop('chords.wav', 0); await page.waitForTimeout(400); console.log('loop dropped  ', JSON.stringify(await state()));
    const wrap = await page.evaluate(async () => { const { player } = studio; await player.play(Math.max(studio.length - 1.5, 0)).catch(() => {}); const seen = []; for (let i = 0; i < 24; i++) { await new Promise(r => setTimeout(r, 120)); seen.push(+(studio.elsewhere?.(player.position) ?? player.position).toFixed(1)); } const on = player.playing; player.stop?.(true); return [on, seen.join(' ')]; }); console.log('played over the end', JSON.stringify(wrap));
    await page.evaluate(() => { studio.undo(); }); console.log('Undo          ', JSON.stringify(await state())); console.log('errors', t.errors);
  } finally { await t.close(); }
})().catch(e => { console.error(e); process.exit(1); });
