// the same ready settings, once as Claude sets them (operation effect named) and once as the Mixer's own menu sets them (fitted): level of the instrument, bars 33-40 of the own song
const { own } = require('./own.cjs');
(async () => {
  const l = await own(), { page } = l;
  const r = await page.evaluate(async () => {
    const { renderParts } = await import('/render.js'), { apply } = await import('/ops.js'), { fitted, nameOf } = await import('/mixer/names.js'), p = studio.project, id = n => p.tracks.find(t => t.name === n).id, from = 32 * 4, to = 40 * 4, out = [];
    const rms = ch => { let s = 0, n = 0; for (const c of ch) { for (const x of c) s += x * x; n += c.length; } return 10 * Math.log10(s / n); }, one = async (name, q) => +rms((await renderParts(q, { from, to, tracks: [id(name)] })).tracks[id(name)]).toFixed(1);
    for (const [name, s] of [['Drums', 'punchy drums'], ['Drums', 'big room drums'], ['808', 'growling bass'], ['808', 'round bass'], ['Melody', 'up front'], ['Melody', 'clear vocal']]) { const was = await one(name, p), byOp = await one(name, apply(p, [{ op: 'effect', tracks: name, named: s }]).project), t0 = performance.now(), fit = await fitted(p, id(name), nameOf(s), renderParts, new AbortController().signal), took = Math.round(performance.now() - t0), byMenu = await one(name, fit.put(p)); out.push([name, s, 'was', was, 'Claude', byOp, 'difference', +(byOp - was).toFixed(1), 'menu', byMenu, 'difference', +(byMenu - was).toFixed(1), `${took} ms`]); }
    return out;
  }); for (const x of r) console.log(x.join(' ')); console.log('errors', l.errors); await l.close();
})().catch(e => { console.error(e); process.exit(1); });
