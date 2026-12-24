(async () => { const t = await require('./page.cjs')(), { play, ask, idle, card, ev } = t;
  for (const words of ['The hook line lies higher now, so the chorus lifts.', 'The hook line lies higher now, so the chorus has more tension and lifts.', 'The hook line lies higher now. Chorus 1 is the lift you meant.']) {
    await ev(() => { if (studio.takes.open) studio.takes.takeBack(); studio.player.stop(); }); await ev(w => { window.answer = w; }, words);
    await play(async T => { await T.change({ title: 'A higher hook', ops: [{ op: 'transpose', tracks: 'Lead vocal', bars: 'Chorus 1', by: 7 }], answer: window.answer }); return window.answer; });
    await ask('the first hook should really lift off somehow'); await idle(); await t.page.waitForTimeout(400);
    console.log(`\n(${t.which}) Claude answers: "${words}"\n   the tool had told Claude: ${(await ev(() => window.gave.at(-1))).split('\n').filter(l => /^- /.test(l)).join(' ')}\n   the card: ${(await card()).split('\n').filter(l => /Listen closely/.test(l)).join(' ') || '(no warning)'}`);
  }
  console.log('errors', t.errors.slice(0, 3)); await t.close(); })().catch(e => { console.error(e); process.exit(1); });
