// node render.cjs JOBS.json   jobs: [{proj: file, out: name, parts?: true, from?, to?, bars?}] -> wav/NAME.f32 (stereo, interleaved, 44.1 kHz); parts: every instrument apart as NAME~track.f32
const { open } = require('/tmp/claude-0/s/704629355729/scratchpad/online/studio/test/page.cjs'), fs = require('fs'), http = require('http');
const R = '/tmp/claude-0/s/704629355729/scratchpad/third/record';
(async () => {
  const jobs = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
  const srv = http.createServer((q, r) => { if (q.method === 'OPTIONS') { r.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' }); return r.end(); } const f = fs.createWriteStream(`${R}/wav/${decodeURIComponent(q.url.slice(1))}`); q.pipe(f); f.on('finish', () => { r.writeHead(200, { 'Access-Control-Allow-Origin': '*' }); r.end('ok'); }); }); await new Promise(ok => srv.listen(0, '127.0.0.1', ok)); const port = srv.address().port;
  const t = await open({ width: 900, height: 700 }), { page } = t; await page.waitForFunction(() => window.studio?.booted, null, { timeout: 30000 });
  for (const j of jobs) {
    const t0 = Date.now(), p = typeof j.proj === 'string' ? JSON.parse(fs.readFileSync(j.proj.includes('/') ? j.proj : `${R}/proj/${j.proj}`, 'utf8')) : j.proj;
    const r = await page.evaluate(async ([p, j, port]) => {
      const [{ renderSong, renderParts }, { prepare }] = await Promise.all([import('/render.js'), import('/model.js')]), q = prepare(p), put = async (name, l, r) => { const x = new Float32Array(l.length * 2); for (let i = 0; i < l.length; i++) { x[2 * i] = l[i]; x[2 * i + 1] = r[i]; } const a = await fetch(`http://127.0.0.1:${port}/${encodeURIComponent(name)}.f32`, { method: 'POST', body: new Blob([x]) }); if (!a.ok) throw new Error('not stored'); };
      if (j.parts || j.from !== undefined) { const a = await renderParts(q, { from: j.from ?? 0, to: j.to ?? q.length, tail: j.tail ?? 1, ...(j.parts ? {} : { tracks: [] }), ...(Array.isArray(j.parts) ? { tracks: j.parts } : {}), whole: Boolean(j.whole) }); await put(j.out, ...a.mix); if (a.whole) await put(`${j.out}~~whole`, ...a.whole); if (j.parts) for (const [k, [l, r]] of Object.entries(a.tracks)) await put(`${j.out}~${k}`, l, r); return { secs: a.mix[0].length / a.rate, tracks: Object.keys(a.tracks) }; }
      const a = await renderSong(q); await put(j.out, a.left, a.right); return { secs: a.left.length / a.rate };
    }, [p, j, port]);
    console.log(j.out, JSON.stringify(r), `${((Date.now() - t0) / 1000).toFixed(1)} s`);
  }
  if (t.errors.length) console.log('errors', t.errors.slice(0, 4)); await t.close(); srv.close();
})().catch(e => { console.log(`BROKE ${e.stack}`); process.exit(1); });
