import * as M from '../model.js';
import { bring, kindOf, pieceOf } from './bag.js';
import { fromSongs, get, keepSongs, library } from './library.js';
import { listen, now } from './now.js';

const KEY = '52songs-studio/mine', MOST = 3000, LARGE = 240000, slow = p => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(new Error('no answer')), 15000); })]).finally(() => clearTimeout(t)); };
const usual = kind => { const l = library().filter(s => s.kind === (kind === 'kit' ? 'kick' : kind) && !s.own).sort((a, b) => a.f.bright - b.f.bright); return l[l.length >> 1]?.f || library()[0].f; };
const words = s => s.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
/** a piece from the database or from this browser may be damaged: only one that makes a song the page can open is offered */
export function asSound(id, piece, { name, f, sure } = {}) {
  if (!sure) M.checked(JSON.parse(JSON.stringify(M.pack(bring(M.emptySong({ bpm: piece.bpm }), piece)[0])))); const kind = kindOf(piece), { track } = piece, called = name || track.name;
  return { id, piece, name: called, kind, song: piece.song, tags: [...new Set([...words(called), ...words(track.name), ...words(piece.song), ...(kind === 'kit' ? [...words(track.rows.join(' ')), 'kit', 'drums'] : [])])], bpm: piece.bpm, scale: piece.scale, samples: piece.samples, voice: track.voices[piece.main], f: f || get(track.sound)?.f || usual(kind), guess: !f && !get(track.sound) };
}
/** what an instrument is made of, whatever its song is called */
const made = piece => JSON.stringify([piece.track.voices, piece.track.rows, piece.track.strip, piece.track.rack, piece.track.send]);
const bare = ({ track: t }) => t.kind === 'notes' && t.sound && !t.sound.startsWith('own') && !t.long && !t.rack && !t.strip && !t.send;

export class Shelf {
  constructor(app, tell) { Object.assign(this, { app, tell, stars: new Map(), songs: new Map(), sounds: new Map(), far: null, base: null, writing: Promise.resolve() }); this.read(); this.put(); addEventListener('storage', e => { if (e.key === KEY) { this.read(); this.put(); this.tell(); } }); this.ready = this.reach().catch(() => {}); }
  read() { let l = {}; try { l = JSON.parse(localStorage.getItem(KEY))?.items || {}; } catch { /* storage is closed, or was never written */ } this.merge(l); }
  merge(items) { let news = false; if (!items || typeof items !== 'object') return news; for (const [id, s] of Object.entries(items)) if (s && s.at > (this.stars.get(id)?.at || 0)) { this.stars.set(id, { ...s, ...(s.on && !s.piece && this.stars.get(id)?.piece ? { piece: this.stars.get(id).piece } : {}) }); news = true; } return news; }
  store() { this.kept = true; try { localStorage.setItem(KEY, JSON.stringify({ v: 1, items: Object.fromEntries([...this.stars].map(([id, { piece, ...x }]) => [id, x.on && piece ? { ...x, piece } : x])) })); } catch { this.kept = false; } }
  async reach() {
    const c = window.claude; if (!c?.use) return; const [db, user] = await Promise.all([c.use('db').catch(() => null), c.use('user').catch(() => null)]), id = await user?.id?.(); if (!db || !id) return; this.base = { db, path: what => `data/users/${id}/${what}` }; await this.sync();
  }
  /** the list of favourites is one document, each instrument in it one of its own: together they could be larger than a document may be */
  sync() { return this.writing = this.writing.then(async () => {
    if (!this.base) return; const { db, path } = this.base, doc = db.doc(path('mine')), s = await slow(doc.get()); if (s.metadata?.fromCache) return; const there = (s.exists && s.data().items) || {}; let news = this.merge(there);
    for (const [id, x] of this.stars) if (x.on && x.own && !x.piece) { const d = await slow(db.doc(path(`mine-${id}`)).get()).catch(() => null); if (d?.exists) try { x.piece = JSON.parse(d.data().piece); news = true; } catch { /* damaged: it is not offered */ } }
    let late = false; for (const [id, x] of this.stars) if (x.at > (there[id]?.at || 0)) { late = true; if (x.on && x.piece) await slow(db.doc(path(`mine-${id}`)).set({ v: 1, piece: JSON.stringify(x.piece) })); }
    if (late) await slow(doc.set({ v: 1, items: Object.fromEntries([...this.stars].map(([id, { piece, ...x }]) => [id, x])) })); if (news) { this.store(); this.put(); this.tell(); }
  }).catch(() => { this.late = setTimeout(() => this.sync(), 60000); }); }

  starred(id) { return Boolean(this.stars.get(id)?.on); }
  /** true: at the top from now on; null: it is too large to be kept */
  star(id, on, { piece, name } = {}) {
    const was = this.stars.get(id), at = Math.max(Date.now(), (was?.at || 0) + 1); const s = get(id); piece ||= on && !s?.whole && (s?.piece || was?.piece); if (piece && JSON.stringify(piece).length > LARGE) return null;
    this.stars.set(id, { at, on: on ? 1 : 0, ...(name || was?.name ? { name: name || was.name } : {}), ...(piece || was?.piece ? { piece: piece || was.piece, own: 1 } : was?.own ? { own: 1 } : {}) }); this.store(); this.put(); this.sync(); return on;
  }
  /** an instrument of the open song, as it is now, under a name */
  hold(track, name) { const piece = pieceOf(this.app.project, track); return piece && this.star(`kept-${Date.now().toString(36)}`, true, { piece, name }); }

  /** what was found so far, favourites first; look() finds it */
  list(kind) { return fromSongs().filter(s => !kind || s.kind === kind).map(s => ({ id: s.id, name: s.name, song: s.song, piece: s.piece, starred: this.starred(s.id) })).sort((a, b) => b.starred - a.starred); }
  look() { return this.looking ||= this.ready.then(() => this.gather()).finally(() => { this.looking = null; }); }

  /** the instruments of all songs but the open one. What was looked at before is not made again */
  async gather() {
    const l = await this.app.store.everything(this.far); this.far = l.far; for (const { week, at, project } of l.songs) { const had = this.songs.get(week); if (had?.at === at) continue; try { const p = M.checked(project), pieces = p.tracks.map(t => pieceOf(p, t.id)).filter(x => x?.loops.length); this.songs.set(week, { at, p, pieces }); } catch { /* a song that cannot be opened offers nothing */ } await new Promise(ok => setTimeout(ok)); }
    for (const w of this.songs.keys()) if (!l.songs.some(s => s.week === w)) this.songs.delete(w); this.put(); this.tell();
  }
  put() {
    const out = [], seen = new Set(), add = (id, piece, more) => { const key = `${id} ${more.at}`; let s = this.sounds.get(key); if (s === undefined) { try { s = asSound(id, piece, more); } catch (e) { s = null; } this.sounds.set(key, s); } if (s) out.push(s); }; if (!library().length) return;
    for (const [id, x] of this.stars) if (x.on && x.piece) { add(id, x.piece, { name: x.name, at: x.at }); if (out.at(-1)?.id === id) seen.add(made(x.piece)); }
    for (const [week, { at, pieces }] of [...this.songs].sort((a, b) => b[1].at - a[1].at)) { if (week === this.app.state.week) continue; for (const piece of pieces) { const id = `song-${week}-${piece.track.id}`, key = made(piece); if (out.length >= MOST || seen.has(key) || bare(piece) || this.starred(id)) continue; seen.add(key); add(id, piece, { at, sure: true, f: this.heard?.get(`${id} ${at}`) }); } }
    keepSongs(out);
  }
  /** what they are like, one song after the other while nothing plays; until then the search takes them for a usual sound of their kind */
  async measure() {
    if (this.busy) return; this.busy = true; await new Promise(ok => setTimeout(ok, 2500)); this.heard ||= new Map(); try {
      for (const [week, { at, p, pieces }] of [...this.songs]) { const l = pieces.filter(x => x.track.kind === 'notes' && !bare(x) && !this.heard.has(`song-${week}-${x.track.id} ${at}`)); if (!l.length || week === this.app.state.week) continue; while (this.app.player.playing) await new Promise(ok => setTimeout(ok, 1000)); await listen(p, l.map(x => [x.track.id])); for (const x of l) { const n = now(p, x.track.id), id = `song-${week}-${x.track.id}`; this.heard.set(`${id} ${at}`, n && !n.guess && !n.f?.silent ? n.f : undefined); this.sounds.delete(`${id} ${at}`); } this.put(); this.tell(); }
    } finally { this.busy = false; }
  }
}
