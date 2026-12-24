// node events.mjs proj.json ...   what the engine is told to play, bar by bar: how many bars are the same, how even repeated hits are, how far notes lie from the grid
import { readFileSync } from 'fs';
const S = '/tmp/claude-0/s/704629355729/scratchpad/online/studio/src/';
const { compile } = await import(S + 'compile.js'), M = await import(S + 'model.js'), { facts } = await import(S + 'brain/facts.js');
const out = [];
for (const f of process.argv.slice(2)) {
  const p = M.prepare(JSON.parse(readFileSync(f, 'utf8'))), c = compile(p), bar = p.bar, bars = Math.ceil(p.length / bar - 0.01), ms = 60000 / p.bpm, tr = new Map(p.tracks.map(t => [t.id, t])), F = facts(p), part = Object.fromEntries(F.tracks.map(t => [t.id, t.part]));
  const sig = (l, from) => l.map(n => `${(n.t - from).toFixed(3)}|${n.track}|${n.note.x || 0}|${n.n}|${n.note.l.toFixed(3)}|${n.layers.map(la => la.a.amp.toFixed(3)).join()}`).sort().join(';');
  const same = who => { const by = new Map(); let full = 0; const seq = []; for (let b = 0; b < bars; b++) { const l = c.notes.filter(n => n.t >= b * bar - 1e-3 && n.t < (b + 1) * bar - 1e-3 && who(n)); if (!l.length) { seq.push('.'); continue; } full++; const s = sig(l, b * bar); by.set(s, (by.get(s) || 0) + 1); seq.push([...by.keys()].indexOf(s)); } return { bars: full, different: by.size, repeated: full - by.size, most: Math.max(0, ...by.values()), seq }; };
  const all = same(() => true), drums = same(n => tr.get(n.track).kind === 'drums'), rest = same(n => tr.get(n.track).kind !== 'drums');
  // every drum row: consecutive hits
  const rows = []; for (const t of p.tracks.filter(t => t.kind === 'drums')) for (const [r, name] of t.rows.entries()) {
    const h = c.notes.filter(n => n.track === t.id && (t.voices[n.note.x || 0].row ?? 0) === r); if (h.length < 4) continue; const v = h.map(n => (n.note.v ?? 1) * (n.layers[0] ? 1 : 1)), full = h.map(n => `${n.note.x || 0}|${n.n}|${(n.layers[0]?.a.amp ?? 0).toFixed(4)}`), counts = {}; for (const x of full) counts[x] = (counts[x] || 0) + 1; let run = 1, best = 1; for (let i = 1; i < h.length; i++) { run = full[i] === full[i - 1] ? run + 1 : 1; best = Math.max(best, run); } const twin = full.filter((x, i) => i && x === full[i - 1]).length / (h.length - 1);
    const db = v.map(x => 20 * Math.log10(Math.max(x, 1e-3))), mean = db.reduce((a, b) => a + b, 0) / db.length, sd = Math.sqrt(db.reduce((a, b) => a + (b - mean) ** 2, 0) / db.length); const kinds = Object.keys(counts).length, top3 = Object.values(counts).sort((a, b) => b - a).slice(0, 3).reduce((a, b) => a + b, 0) / h.length;
    rows.push({ name, hits: h.length, levels: kinds, top3: +top3.toFixed(2), sd: +sd.toFixed(1), twin: +twin.toFixed(2), run: best });
  }
  // distance from the 24th/32nd grid of the song in ms, swing taken as grid where most notes share it
  const off = [], sw = p.swing || 0; for (const n of c.notes) { const g = 0.25, k = n.t / g, d = (k - Math.round(k)) * g * ms, k3 = n.t * 3, d3 = (k3 - Math.round(k3)) / 3 * ms, k8 = n.t * 8, d8 = (k8 - Math.round(k8)) / 8 * ms; off.push([d, d3, d8].sort((a, b) => Math.abs(a) - Math.abs(b))[0]); }
  const inst = {}; for (const t of p.tracks) { const l = c.notes.map((n, i) => [n, off[i]]).filter(([n]) => n.track === t.id); if (!l.length) continue; const vs = l.map(([n]) => 20 * Math.log10(Math.max(n.note.v ?? 1, 1e-3))), m = vs.reduce((a, b) => a + b, 0) / vs.length; inst[`${t.id}:${t.name}`] = { part: part[t.id], notes: l.length, levels: new Set(l.map(([n]) => (n.note.v ?? 1).toFixed(2))).size, sdv: +Math.sqrt(vs.reduce((a, b) => a + (b - m) ** 2, 0) / vs.length).toFixed(1), off: +(l.filter(([, d]) => Math.abs(d) > 1).length / l.length).toFixed(2), offs: [...new Set(l.map(([, d]) => Math.round(d)))].length }; }
  const times = [...new Set(c.notes.map(n => n.t.toFixed(3)))].length, secs = p.length * 60 / p.bpm;
  const secsOf = s => s.len * 60 / p.bpm, dens = {}; for (const s of p.sections) { const kind = F.sections.find(x => Math.abs(x.from - s.t) < 0.01)?.kind || s.name, l = c.notes.filter(n => n.t >= s.t - 1e-3 && n.t < s.t + s.len - 1e-3); (dens[s.hook ? 'hook' : kind] ||= []).push([new Set(l.map(n => n.t.toFixed(3))).size / secsOf(s), l.length / secsOf(s)]); }
  const avg = l => l.map(x => x).reduce((a, b) => [a[0] + b[0], a[1] + b[1]], [0, 0]).map(x => +(x / l.length).toFixed(1));
  const r = { file: f.split('/').pop(), title: p.title, bpm: p.bpm, swing: sw, bars, secs: Math.round(secs), all: { ...all, seq: undefined }, drums: { ...drums, seq: undefined }, rest: { ...rest, seq: undefined }, seqDrums: drums.seq.join(' '), rows, inst, onsets: +(times / secs).toFixed(1), density: Object.fromEntries(Object.entries(dens).map(([k, l]) => [k, avg(l)])), fx: p.tracks.map(t => [t.id, t.name, t.vol, t.pan, t.fx.map(u => `${u.fx} ${JSON.stringify(u.a)}`), t.rack, t.strip, t.duck, t.send]), mix: p.mix, master: p.master };
  out.push(r);
}
console.log(JSON.stringify(out, null, 1));
