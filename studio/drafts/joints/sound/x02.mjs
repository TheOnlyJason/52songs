// a song whose lead comes in slowly (its volume drawn over bars 1 to 8) and whose tune is taken from the hook: what volume does the tune have in "My tune in 16 styles"?
const R = '/tmp/claude-0/s/704629355729/scratchpad/online/studio/src/';
const fs = await import('fs'), M = await import(R + 'model.js'), D = await import(R + 'feed/dress.js'), L = await import(R + 'mixer/lines.js'), { compile } = await import(R + 'compile.js');
const p0 = M.prepare(JSON.parse(fs.readFileSync('/tmp/claude-0/s/704629355729/scratchpad/online/studio/songs/w01.json'))), tune0 = D.tuneOf(p0), t = p0.tracks.find(t => t.id === tune0.track);
console.log('tune of', t.name, 'from bar', tune0.from / p0.bar + 1, 'for', tune0.len / p0.bar, 'bars');
const p = L.setLine(p0, t.id, [[0, 0], [32, 0], [104, 0.2], [136, 1]], 'vol'); console.log('curve drawn over the song (beat: level):', JSON.stringify(M.index(p).tracks.get(t.id).lines.vol), '-> in the hook', L.lineAt(M.index(p).tracks.get(t.id).lines.vol, 140));
const tune = D.tuneOf(p), base = D.bare(p, tune), v = D.dress(base, D.LOOKS.find(l => l.id === 'trap'), 0, tune), own = v.tracks.find(x => x.id === t.id);
console.log('in the feed the tune has the curve', JSON.stringify(own.lines?.vol), 'and plays from beat 0 to', v.length); for (const b of [0, 8, 16, 24, 31]) console.log(`  level at beat ${b}: ${own.lines?.vol ? L.lineAt(own.lines.vol, b).toFixed(2) : 1}`);
