// can a word be changed or added by hand? week 1 (has words) and a song of one's own (has none)
const { start } = require('./j.cjs');
(async () => {
  const t = await start({ fresh: false }), { page } = t;
  const menu = () => page.evaluate(() => { const m = document.querySelector('#menu'); return m && !m.hidden ? [...m.querySelectorAll('button, [role=menuitem]')].map(b => b.innerText.replace(/\s+/g, ' ').trim()).filter(Boolean) : null; });
  // open the block "It's day one again" of the lead vocal
  const id = await page.evaluate(() => { const p = studio.project, tr = p.tracks[0], q = p.patterns.filter(x => x.track === tr.id && x.notes.some(n => n.w)); const c = p.clips.find(k => q.some(x => x.id === k.p) && k.t >= 34 * 4 - 1); return { clip: c.id, p: c.p, t: c.t }; });
  await page.evaluate(({ clip }) => { const c = studio.project.clips.find(x => x.id === clip); studio.set({ sel: new Set([clip]), pattern: c.p, clip }); studio.shell.go('notes'); }, id).catch(e => console.log('set', e.message)); await page.waitForTimeout(700);
  await t.shot('04-notes');
  const info = await page.evaluate(() => { const v = studio.views.notes, r = (v.canvas || v.scroll || v.host).getBoundingClientRect(); const o = v.open; const q = o?.q; return { r: [r.left, r.top, r.width, r.height], n: q?.notes.length, words: q?.notes.map(n => n.w), first: q ? q.notes.slice(0, 4).map(n => ({ t: n.t, l: n.l, n: n.n, w: n.w, x: v.x(n.t), y: v.y ? null : null })) : null, keys: Object.keys(v).slice(0, 60) }; });
  console.log(JSON.stringify(info));
  await t.close();
})();
