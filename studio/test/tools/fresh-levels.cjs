// Measures how loud every instrument is that may take a part in a new song, against the one the style was mixed with, and writes src/fresh/levels.js. Run it after a change to fresh/players.js or to a sound: node test/tools/fresh-levels.cjs all, or the styles. Without a word it does nothing, for the test run starts every file here
const { open } = require('../page.cjs'), fs = require('fs'), FILE = `${__dirname}/../../src/fresh/levels.js`;
if (process.argv.length < 3) process.exit(0);
(async () => {
  const only = process.argv.slice(2).filter(a => a !== 'all'), before = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8').replace(/^[^{]*/, '').replace(/;\s*$/, '')) : {}, ids = Object.keys((await import('../../src/fresh/players.js')).PLAYERS).filter(id => !only.length || only.includes(id)), out = { ...before };
  const order = Object.keys((await import('../../src/fresh/players.js')).PLAYERS), save = () => { fs.writeFileSync(FILE, `// measured by test/tools/fresh-levels.cjs: the factor that makes an instrument as loud as the one a part was mixed with\nexport const LEVELS = ${JSON.stringify(Object.fromEntries(order.filter(id => out[id]).map(id => [id, out[id]])), null, 1).replace(/\n {3,}/g, ' ').replace(/\n {2}\}/g, ' }')};\n`); };
  const work = async list => {
    for (let id; (id = list.shift());) {
      const t = await open({}); await t.page.waitForFunction(() => window.studio?.booted, null, { timeout: 20000 }); t.page.setDefaultTimeout(200000);
      out[id] = await t.page.evaluate(async id => {
        const [{ build, styleOf, gainOf }, { fresh }, { PLAYERS }, { renderParts }, { loudnessOf }, { SEEDS }] = await Promise.all(['rack/styles.js', 'fresh/index.js', 'fresh/players.js', 'render.js', 'doctor/loud.js', 'rack/seeds.js'].map(f => import(`/${f}`))), style = styleOf(id), P = PLAYERS[id], base = SEEDS[id].parts, table = {};
        for (const [i, part] of base.entries()) {
          const may = part.tune ? P.lead : part.answer ? P.echo : part.ornament ? [...P.ornament, part.voice] : { bass: P.basses, chords: P.chordsBy, keys: P.keys, pad: P.pad }[part.role], all = [...new Set([part.voice, ...(may || [])])]; if (all.length < 2) continue; const sums = all.map(() => []);
          for (const seed of [11, 222, 3333]) {
            const own = fresh(style, seed), made = own.seeds.parts[i], p = build({ style: id, own: { ...own, gain: undefined, seeds: { ...own.seeds, parts: all.map(voice => ({ ...made, voice })) } } }), tracks = p.tracks.filter(t => t.kind === 'notes').map(({ strip, duck, ...t }) => t), q = { ...p, tracks, clips: part.ornament ? tracks.map(t => { const l = p.patterns.find(x => x.track === t.id); return { id: `${l.id}@0`, p: l.id, t: 0, len: p.length }; }) : p.clips.filter(c => tracks.some(t => t.id === p.patterns.find(x => x.id === c.p).track)) };
            const r = await renderParts(q, { from: 0, to: p.length }); tracks.forEach((t, k) => { sums[k].push(loudnessOf(r.tracks[t.id], r.rate)); });
          }
          const mean = l => l.reduce((a, b) => a + b, 0) / l.length, ref = mean(sums[0]) + 20 * Math.log10(gainOf(id, 0)?.[i + 1] ?? 1); table[part.name] = Object.fromEntries(all.map((v, k) => [v, +(10 ** ((ref - mean(sums[k])) / 20)).toFixed(2)]));
        } return table;
      }, id); console.log(id, JSON.stringify(out[id])); await t.close(); save();   // a page keeps what it has rendered: a new one for every style, or memory runs out
    }
  };
  const list = [...ids]; await Promise.all(Array.from({ length: Math.min(2, ids.length) }, () => work(list))); process.exit(0);
})().catch(e => { console.log(`FAIL ${e.stack}`); process.exit(1); });
