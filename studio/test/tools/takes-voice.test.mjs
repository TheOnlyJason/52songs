// node --test studio/test/tools/takes-voice.test.mjs     a change that touches a voice: what was made of the voice goes along with every part that is switched, and is no part itself
import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../../src/model.js';
import { apply } from '../../src/ops.js';
import { IDS, YOURS, alongside, derived, face, facing, gathered, leadOf, rowsOf, stale, stampOf, volumeOf, withParts } from '../../src/sing/one.js';

const SRC = 'own:abc', BPM = 120, dice = seed => { let a = seed * 48271 % 2147483647 || 1; return () => (a = a * 16807 % 2147483647) / 2147483647; };
const voice = y => ({ len: 1, layers: [{ y: `*${y}`, m: 's', amp: 1, a: {}, p: 'mono_player' }] }), track = (id, more) => ({ id, name: id, kind: 'audio', role: 'vocal', color: '#888888', voices: [voice(id === 'v' ? 'abc' : `abc_${id.slice(6)}`)], fx: [], ...more });
/** the hook is sung from second 2 to 6 and 20 to 24 of the recording; the left double comes from another take, which lies 3 s later in itself */
const AS = { [IDS.left]: { spans: [[2, 6], [20, 24]], at: 3 }, [IDS.high]: { spans: [[20, 24]], at: 0, last: 1 }, [IDS.echo]: { spans: [[5, 6], [12, 13]], at: 0 } };
const base = () => {
  const ids = ['v', ...Object.keys(AS)], samples = { abc: { dur: 40, src: SRC, players: ['mono_player'] }, ...Object.fromEntries(Object.entries(AS).map(([id, as]) => [`abc_${id.slice(6)}`, { dur: 40, src: `own:${id}`, players: ['mono_player'], of: { src: SRC, dur: 40, notes: [[0, 1, 60]], as: { src: SRC, by: 'raw', vol: 1, ...as } } }])) };
  const p = { week: '01', title: 'T', bpm: BPM, key: 'C major', meter: '4/4 (bar = 4 beats)', bar: 4, length: 160, src: '01', master: [], samples, scale: { mono_player: [], bd: [] }, sections: [{ name: 'Verse', t: 0, len: 32, i: 0 }, { name: 'Chorus', t: 32, len: 32, i: 1, hook: 1 }, { name: 'End', t: 64, len: 96, i: 2 }],
    tracks: [track('drums', { kind: 'drums', role: 'drums', rows: ['Kick'], voices: [{ len: 1, layers: [{ y: 'bd', amp: 1, a: {} }] }] }), track('v', { name: 'My voice' }), ...Object.keys(AS).map(id => track(id, { role: 'backing' }))], patterns: [{ id: 'd', name: 'Beat', track: 'drums', len: 4, notes: [{ t: 0, n: 60, l: 1, i: 0 }] }, ...ids.map(id => ({ id: `p-${id}`, name: id, track: id, len: 80, notes: [{ t: 0, n: 60, l: 80, i: 0 }] }))], clips: [{ id: 'k', p: 'd', t: 0, len: 160 }, { id: 'c', p: 'p-v', t: 8, len: 60 }] };
  return derived(M.prepare(gathered(p, ['v'])));
};
const lane = (p, id) => (M.index(p).lanes.get(id) || []), rows = p => Object.keys(AS).filter(id => M.index(p).tracks.has(id)), near = (a, b, e = 0.004) => Math.abs(a - b) < e;
/** what sounds of a row at a beat: which second of the sung sound, how loud, at which speed */
const sounds = (p, id, b) => { const T = M.index(p).tracks.get(id); if (!T || T.mute || T.vol === 0) return []; const at = AS[id]?.at || 0; return lane(p, id).filter(c => !c.mute && b >= c.t && b < c.t + c.len).map(c => { const up = (c.tr || 0) + (T.tr || 0); return { sec: ((c.off || 0) + b - c.t) * 60 / p.bpm * 2 ** (up / 12) - at, g: (c.g ?? 1) * (id === 'v' ? T.vol ?? 1 : 1) * M.fadeAt(c, b - c.t), up }; }); };
const leads = p => p.tracks.filter(t => t.kind === 'audio' && t.role === 'vocal').map(t => t.id);
function whole(p, what) {
  M.checked(M.pack(p)); for (let b = 0.13; b < 150; b += 0.37) {
    const own = leads(p).flatMap(id => { const s = sounds(p, id, b); return s.map(x => ({ ...x, g: x.g * (id === 'v' ? 1 : (M.index(p).tracks.get(id).vol ?? 1)) })); });
    for (const id of rows(p)) { const as = p.samples[`abc_${id.slice(6)}`]?.of.as; for (const s of sounds(p, id, b)) assert.ok(own.some(o => near(o.sec, s.sec) && near(o.g, s.g, 0.02) && o.up === s.up), `${what}: ${id} sounds alone at beat ${b.toFixed(2)}, second ${s.sec.toFixed(2)} of the voice; the voice: ${JSON.stringify(own)}`); if (!as || as.off || as.last) continue; for (const o of own) if (AS[id].spans.some(([x, y]) => o.sec > x + 0.05 && o.sec < y - 0.05) && o.g > 0) assert.ok(sounds(p, id, b).some(s => near(o.sec, s.sec)), `${what}: ${id} is missing at beat ${b.toFixed(2)}, second ${o.sec.toFixed(2)}`); }
  } assert.equal(derived(p), p, `${what}: worked out twice it stays as it is`);
}
const model = p => { const m = new M.Model({ rule: alongside }); m.load(p); return m; };
import { graft, grafted, hunks, mixed } from '../../src/takes/pieces.js';
import { gathered as told } from '../../src/takes/together.js';

const made = p => p.clips.filter(c => c.p !== 'd' && c.p !== 'p-v').length, right = p => assert.equal(M.same(p, derived(p)), true), kick = p => M.setTrack(p, 'drums', { vol: 0.5 });
const ways = { gone: p => M.removeClips(p, ['c']), moved: p => M.moveClips(p, ['c'], 8), muted: p => ({ ...p, clips: p.clips.map(c => c.id === 'c' ? { ...c, mute: true } : c) }), softer: p => ({ ...p, clips: p.clips.map(c => c.id === 'c' ? { ...c, g: 0.5 } : c) }) };
for (const [name, fn] of Object.entries(ways)) test(`the voice ${name}, and the drums softer: two parts, each by itself`, () => {
  const a = base(), b = alongside(a, kick(fn(a))), l = hunks(a, b), voice = l.find(h => h.track === 'v'), drums = l.find(h => h.track === 'drums'); assert.ok(made(a) > 2); assert.equal(l.length, 2, l.map(h => h.text).join(' | ')); assert.equal(told(a, b).length, 2); assert.ok(voice && drums);
  const old = mixed(a, b, [voice.id]), only = mixed(a, b, [drums.id]); right(old); right(only); assert.ok(M.same(old, kick(a)), 'the voice as before, with all that was made of it'); assert.ok(M.same(only, alongside(a, fn(a))), 'only the voice'); assert.ok(M.same(mixed(a, b, l.map(h => h.id)), a));
  const later = M.setTrack(b, 'v', { pan: 0.4 }), back = grafted(later, { before: a, after: b }, l.map(h => h.id), { back: true }); right(back.project); assert.equal(back.missed, 0); assert.ok(M.same(back.project, M.setTrack(a, 'v', { pan: 0.4 })), 'taken back later'); right(graft(a, { before: a, after: b }, voice));
});
test('the level of a double is the person\'s, and a part of its own', () => { const a = base(), id = Object.keys(AS)[0], b = M.setTrack(a, id, { vol: 0.4 }); assert.equal(hunks(a, b).length, 1); assert.equal(hunks(a, b)[0].track, id); });
