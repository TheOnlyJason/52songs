// held sideways (844x390) and a small phone (360x640): the same screens, how much of the page is left for the music, what is cut off
const { withSong, phone, audit } = require('./lib.cjs');
(async () => {
  const [w, h, name] = [[844, 390, 'side'], [360, 640, 'small'], [390, 780, 'usual']][+process.argv[2] || 0];
  const t = await withSong('pop.json', { width: w, height: h, slow: 1, scale: 2 }), { page } = t; await t.wait(900); await t.shot(`19-${name}-song`);
  const room = async what => { const r = await t.ev(() => { const v = studio.views[studio.state.panel], host = document.querySelector(studio.state.tool ? '#tool-body' : studio.state.panel === 'song' ? '#playlist' : studio.state.panel === 'notes' ? '#roll' : `#desk-${studio.state.panel}`)?.getBoundingClientRect(); return { h: host && Math.round(Math.min(host.bottom, innerHeight) - host.top), w: host && Math.round(host.width), share: host && Math.round((Math.min(host.bottom, innerHeight) - host.top) * host.width / innerWidth / innerHeight * 100) }; }); console.log(what.padEnd(12), JSON.stringify(r)); };
  await room('song'); for (const d of ['notes', 'rack', 'mixer']) { await t.tap(`#tabs [data-v=${d}]`); await t.wait(700); await t.shot(`19-${name}-${d}`); await room(d); }
  for (const id of ['chat', 'sounds', 'jam', 'record', 'play', 'split', 'arrange', 'tune', 'doctor', 'takes', 'brain']) { await t.ev(i => studio.shell.show(i), id); await t.wait(700); await t.shot(`19-${name}-tool-${id}`); await room(id); }
  await t.ev(() => studio.shell.hide()); const a = await audit(page); console.log('off or covered', a.filter(x => x.on && x.covered).slice(0, 12).map(x => `${x.label} by ${x.covered}`).join(' | ')); console.log('errors', t.errors); await t.close();
})().catch(e => { console.log('FAIL', e.stack); process.exit(1); });
