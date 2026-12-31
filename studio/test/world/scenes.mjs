// node --experimental-vm-modules studio/test/world/scenes.mjs   situations in which work or the way back was lost once
import assert from 'node:assert/strict';
import { World, Device, Window } from './world.mjs';

const visit = async (device, name, { tools = 30, ...more } = {}) => { const v = new Window(device, more); v.name = name; v.toolsTake = tools; await v.open(); await device.w.run(2500 + tools); return v; };
const world = (...names) => { const w = new World(7); return [w, ...names.map(n => new Device(w, n))]; };
const volume = (v, x) => v.app.edit(`volume ${x}`, p => v.M.setTrack(p, p.tracks[0].id, { vol: x })), level = v => v.app.model.project.tracks[0].vol;
const steps = v => v.app.model.past.map(s => s.label), go = async (v, week) => { v.ctx.location.hash = `#week-${week}`; v.fire('hashchange'); await v.w.run(2500); };
const propose = (v, title = 'Softer bass') => v.app.takes.propose({ tool: 'chat', title, versions: [{ project: v.M.setTrack(v.app.project, v.app.project.tracks[1].id, { vol: 0.42 }) }] });
const several = async (v, n = 6) => { for (let i = 1; i <= n; i++) { volume(v, i / 10); await v.w.run(1500); } };
const online = (w, week = '01') => { const t = w.server.docs.get(`songs/w${week}`); return t && JSON.parse(t); };

const scenes = {
  async 'closed right after a change: Undo still leads back to the start'() {
    for (const gap of [100, 400, 850]) for (const lands of [0.2, 0.9]) {
      const [w, d] = world('laptop'), a = await visit(d, 'A'); await several(a); volume(a, 0.9); await w.run(gap); w.random = () => lands; a.close(); await w.run(400); const b = await visit(d, 'B');
      assert.equal(level(b), 0.9); assert.ok(steps(b).length >= 7, `${gap} ms: ${steps(b)}`); b.app.undo(); assert.equal(level(b), 0.6); while (b.app.model.canUndo) b.app.undo(); assert.equal(level(b), b.app.model.original.tracks[0].vol);
    }
  },
  async 'another song opened right after a change: the steps are there on the way back'() {
    const [, d] = world('laptop'), a = await visit(d, 'A'); await several(a); volume(a, 0.9); await go(a, '12'); await go(a, '01'); assert.equal(level(a), 0.9); assert.equal(steps(a).length, 7);
  },
  async 'a change of a tool was left open: the steps before it stay, also at the visit after'() {
    const [w, d] = world('laptop'); let v = await visit(d, 'A'); await several(v); propose(v); await w.run(3000);
    for (const name of ['B', 'C']) { v.close(); await w.run(500); v = await visit(d, name); assert.ok(v.app.takes.open); assert.equal(steps(v).length, 7, name); }
    v.app.undo(); v.app.undo(); assert.equal(level(v), 0.5);
  },
  async 'edits in a change that was left open are single steps again'() {
    const [w, d] = world('laptop'), a = await visit(d, 'A'); volume(a, 0.3); await w.run(1500); propose(a); await w.run(1500); volume(a, 0.4); await w.run(1500); volume(a, 0.5); await w.run(3000); a.close(); await w.run(500); const b = await visit(d, 'B');
    assert.equal(level(b), 0.5); b.app.undo(); assert.equal(level(b), 0.4); b.app.undo(); assert.equal(level(b), 0.3); assert.ok(b.app.takes.open, 'the change itself is still there');
  },
  async 'a second window nobody touched does not write over the steps'() {
    const [w, d] = world('laptop'), a = await visit(d, 'A'), b = await visit(d, 'B'); await several(a); await w.run(3000); a.close(); b.close(); await w.run(500); const c = await visit(d, 'C'); assert.equal(level(c), 0.6); assert.equal(steps(c).length, 6);
  },
  async 'something changed before the tools were in: the steps go before it'() {
    const [w, d] = world('laptop'), a = await visit(d, 'A'); await several(a); a.close(); await w.run(500); const b = new Window(d); b.name = 'B'; b.toolsTake = 3000; await b.open(); await w.run(1500); volume(b, 0.95); await w.run(5000); assert.equal(steps(b).length, 7); assert.equal(level(b), 0.95);
  },
  async 'a change left open does not take the place of what was done since'() {
    const [w, d] = world('laptop'), a = await visit(d, 'A'); propose(a); await w.run(3000); a.close(); await w.run(500); const b = new Window(d); b.name = 'B'; b.toolsTake = 900; await b.open(); await w.run(600); b.app.do.song.tempo(151); await w.run(6000); assert.equal(b.app.model.project.bpm, 151);
  },
  async 'undoing what came from another device keeps it'() {
    const [w, laptop, phone] = world('laptop', 'phone'), a = await visit(laptop, 'laptop'); volume(a, 0.2); await w.run(3000); const p = await visit(phone, 'phone'); await several(p, 4); await w.run(3000); assert.equal(level(a), 0.4); a.app.undo(); assert.equal(level(a), 0.2); assert.match(a.said.at(-1), /kept: Export, Earlier versions/);
    volume(a, 0.25); await w.run(4000); const kept = (await Promise.all([a.main.versions(), w.run(1000)]))[0].map(v => JSON.parse(v.project).tracks[0].vol); assert.ok(kept.includes(0.4), `kept: ${kept}`);
  },
  async 'two devices save in the same moment: nobody loses a version'() {
    const [w, laptop, phone] = world('laptop', 'phone'), a = await visit(laptop, 'laptop'), b = await visit(phone, 'phone'); volume(a, 0.21); volume(b, 0.77); await w.run(9000); for (const v of [a, b]) if (v.dialog.open) v.dialog.press(1); await w.run(9000);
    const left = [online(w), ...(await Promise.all([a.main.versions(), w.run(1000)]))[0], ...(await Promise.all([b.main.versions(), w.run(1000)]))[0]].map(v => JSON.parse(v.project).tracks[0].vol); assert.ok(left.includes(0.21) && left.includes(0.77), `${left}`);
  },
  async 'one window on a slow line: nobody is asked which version'() {
    const [w, d] = world('laptop'); d.lat = () => 700; const a = await visit(d, 'A'); await w.run(2000); volume(a, 0.3); await w.run(1300); volume(a, 0.4); await w.run(200); a.close(); await w.run(900); const b = await visit(d, 'B'); await w.run(6000); assert.deepEqual(b.asked, []); assert.equal(level(b), 0.4); assert.equal(JSON.parse(online(w).project).tracks[0].vol, 0.4);
  },
  async 'an older file of a deleted song brings the song back and keeps its last state'() {
    const [w, d] = world('laptop'), a = await visit(d, 'A'); a.app.songs.make({ style: 'house', bpm: 100, key: 'C minor', meter: '4/4', title: 'Mine' }); await w.run(3000); const { week } = a.app.state, file = JSON.stringify(a.M.pack(a.app.project)); a.app.do.song.tempo(111); await w.run(3000); a.app.songs.remove(); await w.run(3000);
    a.main.file(file); await w.run(4000); assert.equal(a.app.state.week, week); assert.equal(a.app.project.bpm, 100); const kept = (await Promise.all([a.main.versions(), w.run(1000)]))[0].map(v => JSON.parse(v.project).bpm); assert.ok(kept.includes(111), `kept: ${kept}`); a.app.undo(); assert.equal(a.app.project.bpm, 111);
  },
  async 'the project file of a song that has grown since opens at the next visit'() {
    const [w, d] = world('laptop'), a = await visit(d, 'A'); a.app.songs.make({ style: 'empty', bpm: 100, key: 'C minor', meter: '4/4', title: 'Mine' }); await w.run(3000); const file = JSON.stringify(a.M.pack(a.app.project)); for (let i = 0; i < 5; i++) a.app.edit('add', p => a.M.addTrack(p, { ...p.tracks[0], id: undefined, name: `More ${i}` })[0]);
    const grown = a.app.project.tracks.length; await w.run(3000); a.close(); await w.run(500); const b = await visit(d, 'B'); assert.equal(b.app.project.tracks.length, grown); b.main.file(file); await w.run(1000); assert.ok(b.app.project.tracks.length < grown, b.said.at(-1));
  },
  async 'with full storage and no connection today\'s work goes before older versions of other songs'() {
    const [w, d] = world('laptop'), a = await visit(d, 'A'); for (let i = 0; i < 6; i++) d.store.set(`52songs-studio/woold${i}abc/before`, JSON.stringify([{ at: 1e12 + i, project: 'x'.repeat(20000) }])); d.room = [...d.store].reduce((n, [k, v]) => n + k.length + v.length, 0) + 3000; d.setLine('silent');
    volume(a, 0.33); await w.run(3000); assert.doesNotMatch(a.app.state.save, /^Not saved/); a.close(); await w.run(500); const b = await visit(d, 'B'); assert.equal(level(b), 0.33); assert.ok(d.store.has('52songs-studio/woold5abc/before'), 'no more than needed goes');
  },
  async 'no room for the version that goes: the page does not say that it is kept'() {
    const [w, d] = world('laptop'); d.setLine('silent'); const a = await visit(d, 'A'); volume(a, 0.33); await w.run(3000); d.room = [...d.store].reduce((n, [k, v]) => n + k.length + v.length, 0) + 200; a.app.do.song.reset(); assert.match(a.said.at(-1), /Undo brings your version back/); d.room = Infinity; a.app.undo(); a.app.do.song.reset(); assert.match(a.said.at(-1), /Your version is kept/);
  },
  async 'the listener of the database reports an error: the next change still goes online'() {
    const [w, d] = world('laptop'), a = await visit(d, 'A'); for (const s of [...w.server.subs]) s.fail(); await w.run(500); volume(a, 0.37); await w.run(12000); assert.equal(JSON.parse(online(w).project).tracks[0].vol, 0.37); assert.equal(a.app.state.save, 'Saved');
  },
  async 'every window makes the same recording anew: nobody is asked which version'() {
    const [w, laptop, phone] = world('laptop', 'phone'), a = await visit(laptop, 'laptop'), b = await visit(phone, 'phone'), anew = v => { const m = v.app.model; m.swap({ ...m.line, project: { ...m.project, samples: { ...m.project.samples } } }); };
    for (const bpm of [150, 160, 171]) { a.app.do.song.tempo(bpm); await w.run(2400); anew(b); anew(a); await w.run(9000); } assert.deepEqual([a.asked.length, b.asked.length], [0, 0]); assert.deepEqual([a.app.project.bpm, b.app.project.bpm], [171, 171]); assert.equal(b.app.state.save, 'Saved');
    volume(b, 0.31); await w.run(9000); assert.equal(level(a), 0.31);
  },
  async 'a song that a newer page has saved is not written over'() {
    const [w, d] = world('laptop'), text = JSON.stringify({ v: 1, f: 99, week: '01', title: 'x', src: '01', at: 1.8e12 + 5, changes: [], project: '{"another":"kind"}' }); w.server.put('songs/w01', text); const a = await visit(d, 'A'); assert.match(a.said.at(-1), /newer version of the studio/);
    volume(a, 0.3); await w.run(9000); a.close(); await w.run(2000); assert.equal(w.server.docs.get('songs/w01'), text); assert.equal(a.app.state.save, 'Load the page again');
  },
  async 'the database has no more room, or is closed: the page says so and does not try for ever'() {
    for (const [line, words] of [['full', /no more room online/], ['shut', /may not save online any more/]]) { const [w, d] = world('laptop'), a = await visit(d, 'A'); d.setLine(line); volume(a, 0.3); await w.run(60000); assert.ok(a.said.some(s => words.test(s)), `${a.said}`); assert.ok(d.tried <= 2, `${d.tried} tries`); assert.equal(a.app.state.save, 'Saved in this browser'); d.setLine('ok'); volume(a, 0.4); await w.run(9000); assert.equal(a.app.state.save, 'Saved'); }
  },
  async 'somebody from outside tries things out: nothing is said about saving online'() {
    const [w, d] = world('laptop'), a = await visit(d, 'A', { outside: true }); volume(a, 0.3); await w.run(9000); assert.equal(w.server.writes, 0); assert.match(a.said.at(-1), /You can try things out here/);
  },
  async 'a browser full of songs that are safe online takes tonight\'s song, and opens it tomorrow'() {
    const [w, d] = world('laptop'), a = await visit(d, 'A'), make = async title => { a.app.songs.make({ style: 'house', bpm: 100, key: 'C minor', meter: '4/4', title }); await w.run(4000); }; for (let i = 0; i < 4; i++) await make(`Song ${i}`);
    d.room = [...d.store].reduce((n, [k, v]) => n + k.length + v.length, 0) + 400; await make('Tonight'); a.app.do.song.tempo(111); await w.run(6000); assert.ok(!a.said.some(s => /not being kept/.test(s)), a.said.at(-1)); assert.equal(a.app.state.save, 'Saved'); const { week } = a.app.state; a.close(); await w.run(500);
    const b = await visit(d, 'B'); assert.equal(b.app.state.week, week); assert.equal(b.app.project.bpm, 111); const l = (await Promise.all([b.main.versions(), w.run(1000)])); assert.ok(l); assert.equal([...w.server.docs.keys()].filter(k => /^songs\/wo[a-z0-9]+$/.test(k)).length, 5);
  },
  async 'a song for an orchestra goes online whole, with its earlier versions, and is there on the other device'() {
    const [w, laptop, phone] = world('laptop', 'phone'), a = await visit(laptop, 'laptop'), often = (p, times) => ({ ...p, patterns: Array.from({ length: times }, (_, k) => p.patterns.map(q => ({ ...q, id: `${q.id}-${k}` }))).flat(), clips: p.clips.map(c => ({ ...c, p: `${c.p}-0` })) });
    a.app.songs.make({ style: 'house', bpm: 100, key: 'C minor', meter: '4/4', title: 'Forty rows' }); await w.run(3000); const { week } = a.app.state, times = Math.ceil(300000 / JSON.stringify(a.M.pack(a.app.project).patterns).length); a.app.edit('an orchestra', p => often(p, times)); await w.run(3000);
    const { patterns } = a.app.project; assert.ok(JSON.stringify(a.M.pack(a.app.project)).length > 262144); assert.equal(a.app.state.save, 'Saved'); const d = online(w, week); assert.equal(d.f, 6); assert.match(d.project, /^lzw:/);
    a.main.file(JSON.stringify(a.M.pack({ ...a.app.project, bpm: 90 }))); await w.run(4000); assert.equal(a.app.state.save, 'Saved'); const b = await visit(phone, 'phone'); await Promise.all([b.main.open(week), w.run(4000)]); assert.equal(b.app.project.bpm, 90); assert.equal(JSON.stringify(b.app.project.patterns), JSON.stringify(patterns));
    const kept = (await Promise.all([b.main.versions(), w.run(1000)]))[0].map(v => JSON.parse(v.project).bpm); assert.ok(kept.includes(100), `kept: ${kept}`); assert.deepEqual(b.said.filter(s => /could not be read|too large|newer version/.test(s)), []);
    a.app.do.song.tempo(77); const hot = a.main.snapshot(); assert.ok(JSON.stringify(hot).length < 262144, 'the page takes it over'); a.close(false); const c = new Window(laptop); c.name = 'the next version'; c.toolsTake = 30; await c.open('', JSON.parse(JSON.stringify(hot))); await w.run(3000); assert.equal(c.app.project.bpm, 77); assert.equal(JSON.stringify(c.app.project.patterns), JSON.stringify(patterns));
  },
  async 'after a hundred cuts the song still opens'() {
    const [w, d] = world('laptop'), a = await visit(d, 'A'); a.app.edit('one long block', p => { const c = p.clips[0]; return { ...p, clips: [{ ...c, id: `${c.id}${'~c1'.repeat(30)}` }, ...p.clips.slice(1)] }; }); await w.run(3000); a.close(); await w.run(500); const b = await visit(d, 'B'); assert.ok(b.app.model.changed); assert.ok(b.app.project.clips.every(c => c.id.length <= 60));
  },
};

let failed = 0; const only = process.argv[2];
for (const [name, scene] of Object.entries(scenes)) { if (only && !name.includes(only)) continue; try { await scene(); console.log(`ok   ${name}`); } catch (e) { failed++; console.log(`FAIL ${name}: ${e.message.split('\n').slice(0, 6).join(' | ')} ${e.stack.split('\n').find(l => l.includes('scenes.mjs')) || ''}`); } }
process.exit(failed ? 1 : 0);
