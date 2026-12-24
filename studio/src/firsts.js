import { FIRSTS } from './firsts/list.js';
import { markOf } from './firsts/mark.js';
import { STOPS, bytesOf, warm } from './engine.js';
import { bring } from './arrive.js';

const got = new Map(), HOME = new URL('./firsts/', import.meta.url).href;
const bytes = id => { if (!got.has(id)) got.set(id, bytesOf(`${HOME}${id}.txt`).catch(() => { got.delete(id); return null; })); return got.get(id); };
/** Fetched while somebody reads the start page: those in sight all at once, since one after the other the way there and back takes longer than the sound. Only the bytes stay: decoded, all of them would take 40 MB on a phone */
export async function gather(ids) { await Promise.all(ids.filter(id => FIRSTS[id]).map(bytes)); }
/** the first bars of a style as they sound, ready to be played: {buffer, at: where the beat begins in it}. Some browsers leave the encoder's silence in front, so the first hit is looked for. An echo of the encoder in front of it can make it seem 10 ms early: half of that silence is let pass */
export async function firstBars(id) {
  const f = FIRSTS[id], b = f && await bytes(id); if (!b) return null; const buffer = await new OfflineAudioContext(2, 1, 44100).decodeAudioData(b.slice(0)), l = buffer.getChannelData(0), r = buffer.getChannelData(1), k = l.findIndex((v, i) => Math.abs(v) > 0.02 || Math.abs(r[i]) > 0.02); const at = k - f.hit; return { buffer, at: (Math.abs(at - f.lead) < f.lead / 2 ? f.lead : Math.min(Math.max(at, 0), 4000)) / 44100 };
}
/** the recording of this song's beginning, if there is one that sounds like it: {id, beats, bpm} */
export function firstOf(own, project) { const id = own && `${own.style}-${own.turn}`, f = FIRSTS[id]; return f && f.mark === markOf(project()) ? { id, beats: f.beats, bpm: f.bpm } : null; }

const SECS = 6, IDLE = 1800;   // with a limit below: in a frame of Electron the browser may never call itself idle
/** The first Play in any song: the bars from the playhead on are computed quietly while nobody does anything, and sound at once while the engine loads (Player.play). From then on the engine is there and this is over */
export function ahead(app) {
  const { player } = app; if (!STOPS) return; let timer = 0, stop = null, tries = 0;
  const go = async () => {
    const p = app.project, bar = p && p.bar, from = player.rest; if (!p || player.engine || player.sounding || tries > 12) return; const r = player.region, to = Math.min(from + Math.ceil(SECS * p.bpm / 60 / bar) * bar, r ? r[1] : app.length); if (player.pattern || to - from < bar || to - from > 128) return; tries++; const own = stop = new AbortController();
    try { const { renderParts } = await bring('render.js', { quiet: true }), { mix } = await renderParts(p, { from, to, tail: 0.05, tracks: [], signal: own.signal }); if (own.signal.aborted) return; const buffer = new AudioBuffer({ length: mix[0].length, numberOfChannels: 2, sampleRate: 44100 }); mix.forEach((x, k) => buffer.copyToChannel(x, k)); player.begun = { project: p, from, beats: to - from, buffer, at: 0 }; warm(p); } catch { /* then Play takes as long as it takes */ } finally { if (stop === own) stop = null; }
  };
  const later = () => { clearTimeout(timer); stop?.abort(); stop = null; if (!player.engine) timer = setTimeout(() => globalThis.requestIdleCallback ? requestIdleCallback(go, { timeout: 1500 }) : go(), IDLE); else player.begun = null; };
  app.on(what => { if (what.has('project') || what.has('week')) later(); }); player.on(what => { if (what === 'seek') later(); else if (what === 'status' || what === 'play') { clearTimeout(timer); stop?.abort(); stop = null; } }); later();
}
