const { open, SLACK } = require('../page.cjs'); let bad = 0; const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) bad++; };
(async () => {
  const t = await open({ claude: true }); await t.page.waitForFunction(() => window.studio?.booted && studio.arranger && studio.mixer !== null && studio.tune, null, { timeout: 12000 * SLACK });
  const l = await t.page.evaluate(async () => {
    const O = await import('/ops.js'), src = (await Promise.all(['/ops.js', '/mixer/op.js', '/tune/ops.js', '/arrange/op.js', '/sounds/index.js'].map(f => fetch(f).then(r => r.text())))).join('\n'), out = [];
    for (const k of Object.keys(O.HELP)) {
      const why = O.apply(studio.project, [{ op: k, zzz: 1 }]).failed[0]?.why || '', takes = new Set(/It takes (.*)$/.exec(why)?.[1].split(/, | and /) || []); let code = O.OPS[k].toString(); const inner = new RegExp(`function ${k}\\(p, o[^]*?\\n}`).exec(src); if (/=> *fn\(/.test(code)) { const reg = new RegExp(`register\\('${k}', \\(p, o[^]*?\\n?(?:\\}, |\\), )['\`]${k} `).exec(src); code = reg?.[0] || inner?.[0] || ''; }
      const reads = new Set([...code.matchAll(/\bo\.([a-z_]+)/g)].map(m => m[1])); reads.delete('op'); for (const m of code.matchAll(/(?:number|get)\((?:o, )?'([a-z_]+)'/g)) reads.add(m[1]); out.push({ k, refused: Boolean(why), missing: [...reads].filter(f => !takes.has(f)), code: code.length > 20 });
    } return out;
  });
  ok(l.length > 30 && l.every(x => x.refused), `${l.length} operations refuse a field that they do not know ${l.filter(x => !x.refused).map(x => x.k)}`); ok(l.filter(x => x.code).length > 28, `the code of ${l.filter(x => x.code).length} was read (not: ${l.filter(x => !x.code).map(x => x.k)})`); const miss = l.filter(x => !['sound', 'shape'].includes(x.k) && x.missing.length);   // these two read "bars" only to refuse it
  ok(!miss.length, `and take every field that they read ${miss.map(x => `${x.k}: ${x.missing}`).join('; ')}`);
  await t.close(); console.log(bad ? `${bad} failed` : 'all passed'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
