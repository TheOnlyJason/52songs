const { own } = require('./own.cjs');
(async () => {
  const l = await own(), { page } = l; const r = await page.evaluate(() => { const out = {}; const flat = (m, d = 0) => (m || []).filter(Boolean).map(i => i === '-' ? '-' : `${'  '.repeat(d)}${i.title ? `[${i.title}]` : i.label}${i.off ? ' (off)' : ''}${i.hint ? ` (${i.hint})` : ''}${i.sub && d < 1 ? '\n' + flat(i.sub(), d + 1).join('\n') : ''}`); studio.select([studio.project.clips.find(c => c.t === 16 && studio.index.pats.get(c.p).track === studio.project.tracks.find(t => t.name === 'Melody').id).id]); out.notes = flat(studio.noteMenu(false)); out.block = flat(studio.blockMenu(false)); const s = studio.project.sections.findIndex(x => x.name === 'Hook 1'); out.section = flat(studio.views.song.sectionMenu(s)); return out; });
  for (const [k, v] of Object.entries(r)) console.log(`== ${k}\n${v.join('\n')}`); await l.close();
})().catch(e => { console.error(e); process.exit(1); });
