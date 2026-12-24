import { checked, isOwn, pack, prepare, same } from '../model.js';
import { bare, newKey, pathOf, played, resounded, sealed } from '../shared.js';
import { blobs } from '../blobs.js';
import { look, pack as packed } from '../record/files.js';
import { channelsOf, decode } from '../record/waves.js';
import { flac } from '../record/flac.js';

const LIMIT = 250000, FADE = 0.01, WAIT = 15000, note = week => `songs/w${week}/sent/now`, late = p => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(new Error('no answer')), WAIT); })]).finally(() => clearTimeout(t)); };
const about = ({ parts, seconds, rate, channels }) => ({ parts, seconds, rate, channels });

/** what the last link of this song gives: {at, key, project, cuts}, null when there is none. Only whoever may edit the page can read it */
export async function lastSent(app) {
  const s = await late(app.store.db.doc(note(app.state.week)).get()); if (!s.exists) { if (s.metadata?.fromCache) throw new Error('no answer'); return null; } const d = s.data(); return { ...d, project: prepare(checked(JSON.parse(d.project))) };
}
export const changedSince = (app, sent) => sent.half || !same(sent.project, bare(app.model.project));

/** the sound with silence wherever the song does not play it: other takes, and what was said before and after */
async function silenced(src, spans, assets) {
  const bytes = await blobs.get(src); if (!bytes) throw new Error('not here'); const is = look(bytes), sound = await decode(bytes, is.rate || 44100), { sampleRate: rate, length } = sound, edge = Math.round(FADE * rate);
  const channels = channelsOf(sound).map(x => { const out = new Float32Array(length); for (const [from, to] of spans) { const a = Math.max(Math.round(from * rate), 0), b = Math.min(Math.round(to * rate), length); for (let i = a; i < b; i++) out[i] = x[i] * Math.min(a ? (i - a) / edge : 1, b < length ? (b - i) / edge : 1, 1); } return out; });
  const bits = is.bits <= 16 ? 16 : 24, small = await packed(channels, rate, bits, () => {}).catch(() => flac(channels, rate, bits).buffer), parts = await blobs.upload(small, assets); return { src: await blobs.named(small), parts, seconds: length / rate, rate, channels: channels.length };
}

/** writes the copy that the link gives. Resolves with {key, lost}: the key for the link, the same as long as the link is not taken back, and the number of sounds that could not go along; on(k, n) while sounds are made ready */
export async function send(app, on = () => {}) {
  const { store } = app, { week } = app.state, { db } = store, was = await lastSent(app), song = bare(app.model.project), sounds = [...played(song)], assets = await window.claude?.use?.('assets'), key = was?.key || newKey(), cuts = {}, now = new Map(), recordings = {}, id = src => src.replace(/^own:/, ''); let lost = 0, k = 0;
  for (const [src, { spans, cut }] of sounds) {
    on(k++, sounds.length); try {
      if (!cut) { const d = await blobs.online(src); if (!d?.parts?.length) throw new Error('not online'); recordings[id(src)] = about(d); continue; }
      const mark = JSON.stringify(spans), had = was?.cuts?.[src], c = had?.mark === mark ? had : { ...await silenced(src, spans, assets), mark }; cuts[src] = c; now.set(src, c.src); recordings[id(c.src)] = about(c);
    } catch (e) { console.warn(e); lost++; }
  }
  const sent = Date.now(), project = JSON.stringify(pack(resounded(song, now))), body = await sealed(key, { v: 1, week, title: song.title, sent, project, recordings }), mine = { v: 1, key, at: sent, project: JSON.stringify(pack(song)), cuts };
  if (JSON.stringify(body).length > LIMIT || JSON.stringify(mine).length > LIMIT) throw Object.assign(new Error('too large'), { large: true });
  // the note comes first and says that it is not finished: a copy that is out there can always be taken back, and one that did not get there is not taken for sent
  const ref = db.doc(note(week)); await late(ref.set({ ...mine, half: 1 })); await late(pathOf(key).then(path => db.doc(path).set(body))); await late(ref.set(mine)); await clean(was?.cuts, assets, cuts); return { key, lost };
}
const clean = async (cuts, assets, keep = {}) => { const stay = new Set(Object.values(keep).flatMap(c => c.parts)); if (assets) for (const p of Object.values(cuts || {}).flatMap(c => c.parts)) if (!stay.has(p)) await assets.delete(p).catch(() => {}); };

/** rejects with `out` when there was a link and it may still work */
export async function takeBack(app, week = app.state.week) {
  const { db } = app.store, ref = db.doc(note(week)), s = await late(ref.get()); if (!s.exists) return; const { key, cuts } = s.data(); try { await late(pathOf(key).then(path => db.doc(path).delete())); await clean(cuts, await window.claude?.use?.('assets')); await late(ref.delete()); } catch (e) { throw Object.assign(new Error('not taken back', { cause: e }), { out: true }); }
}
