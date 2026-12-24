// compile.js of the page with one function more: a project with `hands` is played by hands. Everything else stays byte for byte.
const fs = require('fs'), SRC = '/tmp/claude-0/s/704629355729/scratchpad/online/studio/src/compile.js';
const played = `
const KINDS_ = [['crash', /crash|splash|crackle|vinyl|noise|reverse|riser/i], ['kick', /kick|\\bbd\\b|bass drum|stomp/i], ['ghost', /ghost/i], ['open', /open/i], ['ride', /ride/i], ['hat', /hat|\\btick/i], ['shaker', /shak|tamb|maraca|cabasa/i], ['tom', /tom\\b|toms/i], ['snare', /snare|clap|snap|stick|rim|wood|\\bsd\\b|\\bsn\\b/i]];
const hash_ = s => { let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } x ^= x >>> 15; x = Math.imul(x, 2246822519); x ^= x >>> 13; x = Math.imul(x, 3266489917); x ^= x >>> 16; return (x >>> 0) / 4294967296; };
const bell_ = k => (hash_(k + 'a') + hash_(k + 'b') + hash_(k + 'c') + hash_(k + 'd') - 2) * 1.732;
function played(project, notes, spb) {
  const H = project.hands, tr = new Map(project.tracks.map(t => [t.id, t]));
  for (const n of notes) {
    const t = tr.get(n.track); if (t.id === 'transitions' || t.kind === 'audio') continue; const drum = t.kind === 'drums', row = drum ? t.rows[t.voices[n.note.x || 0]?.row ?? 0] : null, kind = drum ? KINDS_.find(([, r]) => r.test(row))?.[0] || 'perc' : t.role === 'bass' ? 'bass' : ['lead', 'vocal'].includes(t.role) ? 'lead' : 'music', f = H[kind] || H.other; if (!f || kind === 'crash') continue;
    const step = Math.round(n.t * 24) / 24, at = ((step % project.bar) + project.bar) % project.bar, who = kind === 'kick' || kind === 'bass' ? 'low' : drum ? row : t.id, key = who + '|' + step.toFixed(2);
    let ms = f.late + bell_(key) * f.loose + (drum ? 0 : hash_(key + n.n) * (f.strum || 0)); const strong = bell_(key + 'v') * f.level + (f.accent ? f.accent[Math.round(at * 4) % f.accent.length] : 0), d = ms / 1000 / spb; if (n.t + d < 0) ms = 0; else { n.t += d; n.end += d; }
    for (const la of n.layers) { la.a.amp *= 10 ** (strong / 20); const other = bell_(key + 't') * (f.tune || 0);
      if (la.def === 'sonic-pi-basic_mono_player' || la.def === 'sonic-pi-basic_stereo_player') { if (other) la.a.rate = (la.a.rate ?? 1) * 2 ** (other / 12); if (f.dull && strong < 0 && la.a.lpf === undefined) la.a.lpf = Math.max(130 + strong * f.dull, 90); }
      else if (drum && la.a.note !== undefined) { la.a.note += other; if (/^studio_(metal|snap|boom)/.test(la.def) && f.dull) la.a.cutoff = Math.min((la.a.cutoff ?? 130) + (strong < 0 ? strong * f.dull : 0), 130); } }
  }
}
`;
module.exports = () => { const s = fs.readFileSync(SRC, 'utf8'), at = '  notes.sort((a, b) => a.t - b.t);\n'; if (s.split(at).length !== 2) throw new Error('compile.js has changed'); return s.replace(at, `  if (project.hands) played(project, notes, spb);\n${at}`) + played; };
if (require.main === module) { fs.writeFileSync(process.argv[2], module.exports()); console.log('written'); }
