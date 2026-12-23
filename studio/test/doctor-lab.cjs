// node studio/test/doctor-lab.cjs DIR faults.json [part of]   listens to the hook and a verse of songs with faults as the Mix Doctor does and writes what it heard to DIR, so that its judgement can be tried in Node at once (tools/doctor.mjs reads them).
// faults.json: [{name, week, ops: [operations of ops.js], vol?: {track: dB}, row?: [track, number of the drum, dB]}]. part of: "0/3" = the first of three shares, to run three at the same time.
const { open } = require('./page.cjs'), fs = require('fs'), path = require('path'); const [, , dir, list, share = '0/1'] = process.argv, [k, of] = share.split('/').map(Number), cases = JSON.parse(fs.readFileSync(list)).filter((_, i) => i % of === k);
(async () => {
  let t = null, n = 0; for (const c of cases) {
    if (fs.existsSync(path.join(dir, `${c.name}.json`))) continue; if (n++ % 6 === 0) { await t?.close(); t = await open({}); await t.page.exposeFunction('keep', (file, b64) => { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, file), Buffer.from(b64, 'base64')); }); }
    await t.page.evaluate(async c => {
      const [{ renderParts }, { stretches, beside, heardFrom }, { apply }, { facts }, { prepare }] = await Promise.all(['./render.js', './doctor/stretch.js', './ops.js', './brain/facts.js', './model.js'].map(m => import(m)));
      const r = apply(prepare(await (await fetch(`./songs/w${c.week}.json`)).json()), c.ops || []); if (r.failed.length) throw new Error(c.name + JSON.stringify(r.failed)); let p = r.project; for (const id in c.vol || {}) p = { ...p, tracks: p.tracks.map(t => t.id === id ? { ...t, vol: 10 ** (c.vol[id] / 20) } : t) };
      if (c.row) { const [id, row, db] = c.row, t = p.tracks.find(t => t.id === id); p = { ...p, tracks: p.tracks.map(x => x === t ? { ...t, voices: t.voices.map(v => v.row === row ? { ...v, layers: v.layers.map(l => ({ ...l, amp: l.amp * 10 ** (db / 20) })) } : v) } : x) }; }
      const f = facts(p), out = [], bytes = []; let at = 0; const pack = x => JSON.parse(JSON.stringify(x, (key, v) => { if (v instanceof Float32Array) { bytes.push(v); at += v.length; return { f32: [at - v.length, v.length] }; } return v; }));
      for (const s of stretches(p, f)) { const go = () => renderParts(f.drums ? beside(p, p, f.drums.track, '~kick', f.drums.kick) : p, { from: s.from, to: s.to, tail: 0, aside: ['~kick'] }), h = await go().catch(go); out.push(pack(heardFrom(p, s, h, f))); }
      const all = new Float32Array(at); let o = 0; for (const b of bytes) { all.set(b, o); o += b.length; } const b64 = a => new Promise(ok => { const fr = new FileReader(); fr.onload = () => ok(fr.result.split(',')[1]); fr.readAsDataURL(new Blob([a])); });
      await keep(`${c.name}.f32`, await b64(all)); await keep(`${c.name}.json`, await b64(JSON.stringify({ project: p, heards: out, case: c })));
    }, c);
  } if (t) { if (t.errors.length) console.log(t.errors); await t.close(); }
})();
