import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
import { M, C, J, SP, ROOT, O, G, F, ST } from './lib.mjs'; import { dice, dressed, DEEDS, base } from './everything.mjs';
const S = await import(ROOT + '/src/session.js'), PLAIN = await import(ROOT + '/src/sounds/plain.js'); const { compile, engineArgs } = C, { trackLevels } = S, { sonicPi } = SP; const info = JSON.parse(fs.readFileSync(ROOT + '/data/synthinfo.json')); const TOOLS = path.resolve(ROOT, '../tools') + '/', tmp = path.resolve('tmp/sp-' + process.pid); fs.mkdirSync(tmp, { recursive: true });
/** runs a script in a real Sonic Pi with the time fast-forwarded: {report, trace} of tools/check.rb */
function run(p, text, lyrics) {
  const dir = path.join(tmp, `week-${p.week}`), file = path.join(dir, 'song.rb'), json = path.join(dir, 'trace.json');
  fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir); fs.writeFileSync(file, text); if (lyrics) fs.copyFileSync(lyrics, path.join(dir, 'lyrics.md'));
  for (let go = 1; ; go++) {
    fs.rmSync(json, { force: true }); const { stdout, stderr } = spawnSync('ruby', [path.join(TOOLS, 'check.rb'), file], { encoding: 'utf8' }); assert.ok(fs.existsSync(json), stdout + stderr);
    const trace = JSON.parse(fs.readFileSync(json)), count = k => trace.filter(e => e.k === k).length, threads = new Set(trace.filter(e => e.k === 'th').map(e => e.th)), roots = new Set(trace.filter(e => e.k === 'th' && !threads.has(e.parent)).map(e => e.parent));
    if (count('th') === count('te') && roots.size === 1) return { report: stdout, trace }; assert.ok(go < 3, 'check.rb stopped before the end');   // left-overs of an earlier run can mislead it
  }
}

/** every synth and sample of a project: {t, def, buf, a, ctl, chain: its effects, inner first}, in seconds */
function wanted(p) {
  const { notes, insts, spb } = compile(p), levels = trackLevels(p), timed = new Map(insts.map(i => [i.key, i])), fx = new Map(), out = [];
  const effect = (id, u, i) => { if (!fx.has(id)) fx.set(id, { id, fx: u.fx, kd: u.kd ?? 1, a: i ? i.a : engineArgs(u.a, `fx_${u.fx}`, p, spb), t: i ? i.t0 * spb : 0, ctl: i ? i.ctl.map(c => ({ t: c.t * spb, a: c.a })) : [] }); return fx.get(id); };
  for (const n of notes) if (levels[n.track]) {
    const track = p.tracks.find(t => t.id === n.track), chain = [];
    for (let k = n.unit, i; k !== -1; k = (i ? i.up : track.fx[k].up) ?? -1) { i = timed.get(k); chain.push(effect(i ? k : `${n.track} ${k}`, track.fx[i ? i.unit : k], i)); }
    for (let k = p.master.length - 1; k >= 0; k--) chain.push(effect(`song ${k}`, p.master[k]));
    for (const la of n.layers) { const t = n.t * spb + la.dt; out.push({ t, def: la.def.slice(9), buf: la.buf, a: { ...la.a, amp: la.a.amp * levels[n.track] }, ctl: la.ctl.map(c => ({ t: t + c.dt, a: c.a })), chain, w: n.note.w, name: `${n.track}, beat ${n.t.toFixed(3)}` }); }
  }
  return out;
}
/** the same from a trace */
function heard(trace) {
  const fx = new Map(), last = new Map(), nodes = new Map(), out = [];
  for (const e of trace) {
    if (e.k === 'fx') { fx.set(e.id, { id: e.id, fx: e.fx, t: e.t, up: fx.get(e.f), ctl: [] }); last.set(e.th, e.id); }
    if (e.k === 'fn') { const x = fx.get(last.get(e.th)), { in_bus, reps, ...a } = e.a; nodes.set(e.node, Object.assign(x, { a, kd: e.kd })); }
  }
  for (const e of trace) if (e.k === 's' || e.k === 'p') {
    const chain = [], { rpitch, ...a } = e.a; for (let x = fx.get(e.f); x; x = x.up) chain.push(x);
    const x = { t: e.t, def: e.synth || e.sn, buf: e.path && path.parse(e.path).name, a, ctl: [], chain }; nodes.set(e.node, x); out.push(x);
  }
  for (const e of trace) if (e.k === 'c') nodes.get(e.node).ctl.push({ t: e.t, a: e.a });
  return { events: out, fx: [...fx.values()] };
}
const ALWAYS = { finish: 1, start: 0, rate: 1, pan: 0, amp: 1 }, close = (x, y, rel, abs = 0) => Math.abs(x - y) <= Math.max(Math.abs(x) * rel, abs);
/** arguments that differ: levels by more than 0.5 %, pitches by 0.4 cents, others by 0.2 %; what is not given has its default */
function differ(def, a, b) {
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(k => {
    const x = a[k] ?? info[def].d[k] ?? ALWAYS[k], y = b[k] ?? info[def].d[k] ?? ALWAYS[k]; if (k === 'note' && /noise$/.test(def) || typeof x !== 'number' || typeof y !== 'number') return k !== 'note' && x !== y;
    return !(k === 'amp' ? close(x, y, 0.005) : k === 'note' ? close(x, y, 0, 0.004) : k === 'rate' ? close(x, y, 5e-4) : close(x, y, 0.002, 5e-4));
  }).map(k => `${k} ${a[k]} / ${b[k]}`);
}
/** later changes: those of one moment as one, without those that change nothing */
function settle(a, ctl) {
  const now = { ...a }, out = [];
  for (const c of ctl) if (out.length && Math.abs(out.at(-1).t - c.t) < 1e-9) Object.assign(out.at(-1).a, c.a); else out.push({ t: c.t, a: { ...c.a } });
  for (const c of out) for (const k in c.a) if (now[k] === c.a[k]) delete c.a[k]; else now[k] = c.a[k];
  return out.filter(c => Object.keys(c.a).length);
}
/** all differences between a project and what was heard: events one to one, and one effect instance for each that is wanted */
function compare(p, trace) {
  const want = wanted(p), { events, fx } = heard(trace), off = 1e-3 * 60 / p.bpm, out = [], twin = new Map(), free = new Map();
  const changes = (def, a, b) => a.length === b.length && a.every((c, i) => Math.abs(c.t - b[i].t) <= off && !differ(def, c.a, b[i].a).length);
  for (const g of events) { const k = `${g.def} ${g.buf}`; if (!free.has(k)) free.set(k, []); free.get(k).push(g); }
  for (const w of want.sort((a, b) => a.t - b.t || a.a.amp - b.a.amp)) {
    let why = 'nothing there'; const near = (free.get(`${w.def} ${w.buf}`) || []).filter(g => Math.abs(g.t - w.t) <= off).sort((a, b) => Math.abs(a.a.amp - w.a.amp) - Math.abs(b.a.amp - w.a.amp)), hit = near.find(g => {
      const d = differ(w.def, w.a, g.a), names = x => x.chain.map(e => e.fx).join(' > '); why = d.length ? d.join(', ') : !changes(w.def, w.ctl, g.ctl) ? 'later changes' : names(w) !== names(g) ? `effects ${names(w)} / ${names(g)}` : w.chain.some((x, i) => (twin.get(x) ?? g.chain[i]) !== g.chain[i] || (twin.get(g.chain[i]) ?? x) !== x) ? 'another effect instance' : ''; return !why;
    });
    if (!hit) { out.push(`${w.name}, ${w.def} ${w.buf || ''}: ${why}`); continue; }
    const list = free.get(`${w.def} ${w.buf}`); list.splice(list.indexOf(hit), 1); w.chain.forEach((x, i) => { twin.set(x, hit.chain[i]); twin.set(hit.chain[i], x); });
  }
  for (const list of free.values()) for (const g of list) out.push(`too much: ${g.def} ${g.buf || ''} at beat ${(g.t * p.bpm / 60).toFixed(3)}`);
  const units = new Set(want.flatMap(w => w.chain)); if (fx.length !== units.size) out.push(`${fx.length} effect instances, not ${units.size}`);
  for (const u of units) if (twin.has(u)) { const g = twin.get(u), d = differ(`fx_${u.fx}`, u.a, g.a); if (d.length || Math.abs(u.t - g.t) > off || Math.abs(u.kd - g.kd) > 0.01 || !changes(`fx_${u.fx}`, settle(u.a, u.ctl), settle(g.a, g.ctl))) out.push(`effect ${u.id} ${u.fx}: ${d.join(', ') || 'start, tail or automation'}`); }
  return out;
}
/** a text as it was before Ruby's inspect */
const said = e => e.x.replace(/^"|"$/g, '').replace(/\\(?:u\{?([\dA-F]+)\}?|(.))/g, (_, code, c) => code ? String.fromCodePoint(parseInt(code, 16)) : c);
/** the sections as they are announced: [[second, name], ...] */
const compareSections = (p, trace) => {
  const told = trace.filter(e => e.k === 'm' && !/^"?(VOX|RAP): /.test(e.x)).map(e => [e.t, said(e)]), want = p.sections.map(s => [s.t * 60 / p.bpm, `SECTION: ${s.name.replace(/\s+/g, ' ')}${s.hook && !/hook/i.test(s.name) ? ' (TIKTOK HOOK)' : ''}`]);
  return told.length === want.length ? want.filter(([t, name], i) => told[i][1] !== name || Math.abs(told[i][0] - t) > 1e-3).map(([, name]) => name) : told.map(([, name]) => name);
};
/** sung lines: a syllable for every moment a note starts in the thread, the one the note carries */
function compareWords(p, trace) {
  const spb = 60 / p.bpm, parent = new Map(trace.filter(e => e.k === 'th').map(e => [e.th, e.parent])), lines = new Map(trace.filter(e => e.k === 'm' && /^"?(VOX|RAP): /.test(e.x)).map(m => [m.th, { m, on: new Set() }])), out = [];
  const want = wanted(p).filter(w => w.w); for (const e of trace) if (e.k === 's' || e.k === 'p') for (let t = e.th; t !== undefined; t = parent.get(t)) if (lines.has(t)) { lines.get(t).on.add(e.t.toFixed(4)); break; }
  for (const { m, on } of lines.values()) {
    const words = said(m).replace(/^\w+: /, '').match(/~|[^\s~-]+/g), times = [...on].map(Number).sort((a, b) => a - b); if (words.length !== times.length || Math.abs(times[0] - m.t) > 1e-3 * spb) out.push(`${m.x}: ${times.length} notes from ${times[0]}, announced at ${m.t}`);
    words.forEach((w, i) => { const own = want.filter(x => Math.abs(x.t - times[i]) < 2e-3 * spb); if (!own.some(x => x.w.replace(/-$/, '') === w)) out.push(`"${w}" at beat ${times[i] / spb}`); for (const x of own) x.found = true; });
  }
  return [...out, ...want.filter(w => !w.found).map(w => `"${w.w}" at ${w.name} is not sung`)];
}
const [from, to] = process.argv.slice(2).map(Number), KINDS = ['side', 'slide', 'shake', 'words', 'row', 'level', 'pitch', 'swing', 'own_channel', 'drumname', 'fades', 'volume', 'group', 'send', 'effect', 'move', 'curve', 'other_instrument', 'time', 'blocktime', 'mute'];
for (let s = from; s < to; s++) { const r = dice(s); let p = base(r); const did = []; for (let i = 0; i < 12; i++) { const n = r.any(KINDS), q = DEEDS[n](p, r); if (q !== p) did.push(n); p = q; } p = { ...M.reaching(p), week: '99' };
  let text; try { text = sonicPi(p); } catch (e) { console.log(s, 'THROWS', e.message); continue; } let got; try { got = run(p, text); } catch (e) { console.log(s, 'did not run:', String(e.message).slice(0, 600)); continue; }
  const like = PLAIN.plain(M.notesOnly(M.sided(p))), same = d => d.replace("stereo", "mono"); for (const e of got.trace) if (e.synth || e.sn) { if (e.synth) e.synth = same(e.synth); if (e.sn) e.sn = same(e.sn); } for (const t of like.tracks) for (const v of t.voices) for (const la of v.layers) if (la.p) la.p = same(la.p); for (const k of Object.keys(like.scale)) if (/stereo/.test(k) && !like.scale[same(k)]) like.scale[same(k)] = like.scale[k]; const out = compare(like, got.trace).filter(x => !/drum_cymbal_open: nothing there/.test(x)); const words = compareWords(like, got.trace), err = /ERRORS: (.*)/.exec(got.report)?.[1]; { const e = heard(got.trace).events, w = wanted(like), spb = 60 / p.bpm, bt = +process.argv[4]; const f = l => l.filter(x => Math.abs(x.t / spb - bt) < 0.02).map(x => `${(x.t / spb).toFixed(4)} ${x.def} amp ${x.a.amp?.toFixed(3)} note ${x.a.note} ctl ${JSON.stringify(x.ctl.slice(0, 6).map(c => [+(c.t / spb - bt).toFixed(3), c.a.note?.toFixed(2), c.a.note_slide?.toFixed(3)]))}`).sort().join("\n   "); console.log("WANT\n   " + f(w) + "\nGOT\n   " + f(e)); } console.log(`${s} ${p.title} [${did.join()}] ${text.length} letters | errors: ${err} | differences ${out.length} ${out.slice(0, 3).join(' ; ').slice(0, 300)} | words ${words.length} ${words.slice(0, 2).join(' ; ').slice(0, 160)}`); }
fs.rmSync(tmp, { recursive: true, force: true });
