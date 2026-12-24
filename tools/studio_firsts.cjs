// The first bars of every style as small sound files (studio/src/firsts): they sound at the press, while the engine still loads. They have to be made again whenever a style sounds different; test firsts.cjs says so.
//   node tools/studio_firsts.cjs [style ...]
const { open } = require('../studio/test/page.cjs'), fs = require('fs'), path = require('path'), OUT = path.join(__dirname, '../studio/src/firsts');
(async () => {
  const t = await open({ width: 900, height: 700 }), { page } = t; page.setDefaultTimeout(0); await page.waitForFunction(() => window.studio?.booted); const file = path.join(OUT, 'list.js'), list = JSON.parse(/= (\{.*\});/s.exec(fs.readFileSync(file, 'utf8'))[1]), all = await page.evaluate(async () => (await import('./rack/styles.js')).STYLES.map(s => s.id).filter(s => s !== 'empty')); for (const id in list) if (!all.includes(id)) { delete list[id]; fs.rmSync(path.join(OUT, `${id}.txt`), { force: true }); }
  for (const id of process.argv.length > 2 ? process.argv.slice(2) : all) {
    const x = await page.evaluate(async id => {
      const { build } = await import('./rack/styles.js'), { prepare } = await import('./model.js'), { renderParts, encodeMp3 } = await import('./render.js'), { markOf } = await import('./firsts/mark.js'), p = prepare(build({ style: id })), bar = p.bar * 60 / p.bpm, bars = [1, 2, 4].find(n => n * bar >= 5) || 4, { mix: [left, right] } = await renderParts(p, { from: 0, to: bars * p.bar, tail: 0.1, tracks: [] }), hit = left.findIndex((v, i) => Math.abs(v) > 0.02 || Math.abs(right[i]) > 0.02);
      const power = (l, r) => { const o = []; for (let i = 0; i + 22050 < l.length; i += 22050) { let e = 1e-6; for (let k = i; k < i + 22050; k++) e += l[k] ** 2 + r[k] ** 2; o.push(10 * Math.log10(e)); } return o; }, was = power(left, right), begun = left.slice(0, 40000);
      const mp3 = await encodeMp3({ left, right, rate: 44100 }, { kbps: 128 }), back = await new OfflineAudioContext(2, 1, 44100).decodeAudioData(mp3.slice().buffer), now = power(back.getChannelData(0).subarray(1105), back.getChannelData(1).subarray(1105)); if (was.some((v, i) => now[i] !== undefined && Math.abs(v - now[i]) > 1.5)) throw new Error(`${id}: the file does not sound like the style`); const x = back.getChannelData(0); let lead = 0, best = -Infinity; for (let d = 0; d < 2400; d++) { let s = 0; for (let k = 0; k < 40000; k += 3) s += begun[k] * x[k + d]; if (s > best) { best = s; lead = d; } }   // the encoder leaves nearly everything out at 96 kbit/s
      let s = ''; for (let i = 0; i < mp3.length; i += 8192) s += String.fromCharCode(...mp3.subarray(i, i + 8192)); return { beats: bars * p.bar, bpm: p.bpm, hit, lead, mark: await markOf(id), data: btoa(s) };
    }, id);
    fs.writeFileSync(path.join(OUT, `${id}.txt`), x.data); console.log(id.padEnd(10), `${x.beats} beats, ${Math.round(x.data.length / 1024)} KB, first hit ${x.hit}`); delete x.data; list[id] = x;
  }
  fs.writeFileSync(file, `export const FIRSTS = {\n${Object.keys(list).sort().map(k => `  ${JSON.stringify(k)}: ${JSON.stringify(list[k])}`).join(',\n')}\n};\n`); await t.close(); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
