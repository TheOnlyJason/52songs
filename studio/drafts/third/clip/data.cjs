// what a clip can be made of: the notes, words and drum kinds of the hook of each song, and how loud each stretch is
const { open } = require('/tmp/claude-0/s/704629355729/scratchpad/online/studio/test/page.cjs');
(async () => {
  const t = await open({ width: 1366, height: 768, claude: true, path: `index.html#week-${process.argv[2] || '01'}` }), { page } = t; await page.waitForFunction(() => window.studio?.booted && studio.shell.tools.size > 9 && studio.takes, null, { timeout: 30000 });
  console.log(JSON.stringify(await page.evaluate(async () => {
    const { sounding } = await import('./score.js'); const p = studio.project, s = p.sections.find(x => x.hook), out = {}; const f = studio.brain.facts;
    for (const k of p.tracks) { const l = sounding(p, k.id, s.t, s.t + Math.min(s.len, 32)); out[k.id] = { n: l.length, first: l.slice(0, 3).map(h => JSON.parse(JSON.stringify(h, (key, v) => key === 'q' || key === 'c' || key === 'voice' ? undefined : v))), rows: k.rows }; }
    return { drums: f.drums, out };
  }), null, 1).slice(0, 7000)); await t.close();
})().catch(e => { console.error(e); process.exit(1); });
