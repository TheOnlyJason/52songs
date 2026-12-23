// Votes travel as presence, because viewers may not send events. Everything heard from the room is untrusted: only known words and numbers are taken from it.
export const VOTES = { build: 'Build up', break: 'Stop short', solo: 'A solo', down: 'Only the bass', drums: 'Only the drums', trade: 'Trade phrases' };
const field = p => { const j = p?.presence?.jam; return j && typeof j === 'object' ? j : {}; }, whole = x => Number.isSafeInteger(x) && x >= 0;
/** the jam that can be voted on: {peer, round}, or null. Everybody has to come to the same one when two people play */
export const stageOf = peers => peers.filter(p => p.kind === 'viewer' && !p.sameTab && field(p).plays === true && whole(field(p).round)).sort((a, b) => a.peer < b.peer ? -1 : 1).map(p => ({ peer: p.peer, round: field(p).round }))[0] || null;
/** the votes of a round, one for each person however many tabs they have open; the person who plays has none */
export function count(peers, me, round) {
  const last = new Map(); for (const p of peers) { const j = field(p); if (p.kind !== 'viewer' || p.isMe || j.of !== me || j.round !== round || !Object.hasOwn(VOTES, j.vote)) continue; const who = p.by || p.peer, was = last.get(who); if (!was || p.updatedAt > was.at) last.set(who, { vote: j.vote, at: p.updatedAt }); }
  const n = {}; for (const { vote } of last.values()) n[vote] = (n[vote] || 0) + 1; const order = Object.keys(n).sort((a, b) => n[b] - n[a] || Object.keys(VOTES).indexOf(a) - Object.keys(VOTES).indexOf(b)); return { all: last.size, n, best: order[0] || null };
}
const BARS = 8;
export class Crowd {
  /** onChange({on, here, all, best}); onMove(kind, votes, all) */
  constructor({ room, onChange, onMove }) { Object.assign(this, { room, onChange, onMove }); this.on = false; this.round = 0; }
  start() { if (this.on) return; this.on = true; this.round = Date.now() % 1e9; this.next = null; this.off = this.room.onPeers(() => this.show(), () => this.stop()); this.tell(); this.show(); }
  stop() { if (!this.on) return; this.on = false; this.off?.(); this.room.presence({ jam: null }).catch(() => {}); this.onChange({ on: false }); }
  tell() { this.room.presence({ jam: { plays: true, round: this.round } }).catch(() => this.stop()); }
  get votes() { const all = this.room.peers(), me = all.find(p => p.sameTab)?.peer; return { ...count(all, me, this.round), here: new Set(all.filter(p => p.kind === 'viewer' && !p.isMe).map(p => p.by || p.peer)).size }; }
  show() { if (this.on) this.onChange({ on: true, ...this.votes }); }
  /** call it often. What the person asked for or liked comes first: the votes then wait for the next free bar */
  tick(jam, now) {
    if (!this.on || !jam.clock || !jam.on.keys || jam.lost) return; const b = jam.beatOf(now), { boss } = jam; if (this.jam !== jam || this.next > b + BARS * jam.bar) { this.jam = jam; this.next = null; } this.next ??= b + BARS / 2 * jam.bar; const own = boss.done.findLast(d => d.by === 'you'); if (own) this.next = Math.max(this.next, own.b + BARS * jam.bar); const v = this.votes; if (v.all) boss.since = Math.max(boss.since, b);   // while people vote, the band dares nothing of its own that would make them wait
    if (b < this.next || boss.queue.length || boss.mode.kind !== 'groove' || (boss.lock ?? -1) > b) return; if (!v.best) return; const at = boss.head(b, Math.min(4, jam.bar), 1); boss.script = null; boss.move(v.best, at); boss.since = at; this.next = at + BARS * jam.bar; this.round++; this.tell(); this.onMove(v.best, v.n[v.best], v.all); this.show();
  }
}
/** a viewer's side: the buttons in the panel */
export class Ballot {
  constructor(host, room) { this.host = host; this.room = room; this.mine = null; this.off = room.onPeers(() => this.draw(), () => this.end()); this.draw(); }
  draw() {
    const s = stageOf(this.room.peers()), { host } = this; host.hidden = !s; if (!s) { if (this.mine) { this.mine = null; this.room.presence({ jam: null }).catch(() => {}); } this.seen = null; return; } const now = `${s.peer} ${s.round}`; if (now === this.seen) return; this.seen = now; if (this.mine) this.mine = null;
    if (!host.childElementCount) { const p = document.createElement('p'); p.textContent = 'Somebody is jamming here right now. What should the band do next?'; const box = document.createElement('div'); box.className = 'jam-votes'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Vote on the next move'); for (const [id, name] of Object.entries(VOTES)) { const b = document.createElement('button'); b.type = 'button'; b.dataset.vote = id; b.textContent = name; b.onclick = () => this.vote(id); box.append(b); } const small = document.createElement('p'); small.className = 'jam-small'; small.textContent = 'You do not hear them through this page. They have to share their sound in a call or a stream.'; host.append(p, box, small); } this.mark();
  }
  vote(id) { const s = stageOf(this.room.peers()); if (!s) return; this.mine = id; this.room.presence({ jam: { of: s.peer, round: s.round, vote: id } }).catch(() => { this.mine = null; this.mark(); }); this.mark(); }
  mark() { for (const b of this.host.querySelectorAll('[data-vote]')) b.setAttribute('aria-pressed', String(b.dataset.vote === this.mine)); }
  end() { this.off?.(); this.host.hidden = true; }
}
