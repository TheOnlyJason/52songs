import { dialog, icon, say } from '../ui.js';
import { register } from '../ops.js';
import { handOf, setExact, setFeel, stopOf, without } from './feel.js';
import { STOPS } from './drummers.js';
import { likeTaps } from './like.js';

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; if (tag === 'button') e.type = 'button'; return e; };
const movable = p => p.tracks.filter(t => t.kind === 'drums' ? t.rows.some((_, r) => handOf(t, r)) : handOf(t)), told = 'The notes stay where they are written.';

class Feel {
  constructor(app) {
    this.app = app; const b = this.button = el('button'), key = document.getElementById('keyname'); b.id = 'feel'; b.setAttribute('aria-haspopup', 'dialog'); b.onclick = () => this.open(); key?.after(b); app.on(w => { if (w.has('project') || w.has('week') || w.has('side')) this.draw(); }); this.draw();
  }
  get p() { return this.app.project; }
  draw() { if (!this.p) return; const s = stopOf(this.p), text = `Feel: ${s.name}`; if (this.button.textContent !== text) this.button.textContent = text; this.button.title = `How the band plays: ${s.about}`; this.panel?.(); }
  set(by) { const { app } = this; if (app.readOnly) return void app.edit(); const s = STOPS[by]; if (app.edit(`feel ${s.name}`, p => setFeel(p, by), { quiet: true })) say(`${s.name}: ${s.about}. ${by ? told : ''}`.trim()); }
  exact(id, on) { const { app } = this, t = app.index.tracks.get(id); app.edit(on ? `${t.name} exact` : `${t.name} with the feel`, p => setExact(p, id, on)); }
  open() {
    const { app } = this, box = el('div', 'panel players-panel'), seg = el('div', 'seg players-dial'), about = el('p', 'players-about'), who = el('div', 'players-who'), own = el('div', 'players-own'), like = el('button', '', 'Play it like me'), forget = el('button', '', 'Forget how I tapped'); seg.setAttribute('role', 'radiogroup'); seg.setAttribute('aria-label', 'Feel'); about.setAttribute('role', 'status');
    seg.append(...STOPS.map((s, k) => { const b = el('button', '', s.name); b.setAttribute('role', 'radio'); b.onclick = () => this.set(k); return b; })); seg.onkeydown = e => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (!d) return; e.preventDefault(); e.stopPropagation(); const k = Math.min(Math.max((this.p.feel?.by || 0) + d, 0), 3); this.set(k); seg.children[k].focus(); };
    like.title = 'Tap two bars on the pads: the whole band takes over how you play'; like.onclick = () => { document.getElementById('dialog').close(); this.teach(); }; forget.onclick = () => app.edit('feel of the style', p => { const { own: _, ...feel } = p.feel; return feel.by ? { ...p, feel } : without(p); }); own.append(like, forget, el('p', 'dim', 'Tap two bars on the pads, and the whole band takes over how you play.'));
    box.append(el('p', '', `How tight the band plays, in the whole song. ${told}`), seg, about, el('h3', '', 'Keep these exact'), who, own);
    let names = ''; this.panel = () => {
      const p = this.p, by = p.feel?.by || 0, s = STOPS[by], off = app.readOnly, l = movable(p); [...seg.children].forEach((b, k) => { b.setAttribute('aria-checked', String(k === by)); b.tabIndex = k === by ? 0 : -1; b.disabled = off; }); about.textContent = off ? 'This is the original. Switch to My version to change its feel.' : `${s.name}: ${s.about}${by && p.feel.own ? ', the way you tapped it' : ''}.`; like.disabled = off || !p.tracks.some(t => t.kind === 'drums'); forget.hidden = !p.feel?.own; forget.disabled = off;
      const now = l.map(t => `${t.id} ${t.name}`).join('|'); if (now !== names) { names = now; who.replaceChildren(...l.map(t => { const b = el('button', '', t.name); b.dataset.id = t.id; b.onclick = () => this.exact(t.id, !this.app.index.tracks.get(t.id).exact); return b; })); } for (const b of who.children) { b.setAttribute('aria-pressed', String(Boolean(app.index.tracks.get(b.dataset.id)?.exact))); b.disabled = off || !by; }
    }; this.panel(); const d = dialog('Feel', box, [], { light: true }); d.addEventListener('close', () => { this.panel = null; }, { once: true });
  }
  teach() { const { app } = this; if (app.readOnly) return void app.edit(); app.shell.go('rack'); app.rack.pads.teach(taps => this.learn(taps)); }
  learn(taps) {
    const own = likeTaps(this.p, taps); if (!own) return void say('That was too little or too far beside the beat to learn from. Tap along with the drums for two bars', { label: 'Try again', run: () => this.teach() });
    this.app.edit('play it like me', p => { const q = setFeel(p, p.feel?.by || 2); return { ...q, feel: { ...q.feel, own } }; }, { quiet: true }); say('The whole band plays the way you tapped', { label: 'Feel', run: () => this.open() });
  }
}

register('feel', (p, o, { say, tracksNamed }) => {
  const k = o.to === undefined ? -1 : STOPS.findIndex(s => s.id === String(o.to).toLowerCase()); if (o.to !== undefined && k < 0) say(`"to" is one of ${STOPS.map(s => s.id).join(', ')}`); if (k < 0 && !o.exact && !o.free) say('Give "to", "exact" or "free"');
  let q = k < 0 ? p : setFeel(p, k); const words = k < 0 ? [] : [`${STOPS[k].name}: ${STOPS[k].about}${q === p ? ' (it was so before, nothing has changed)' : ''}`]; for (const [key, on] of [['exact', 1], ['free', 0]]) if (o[key]) { const l = tracksNamed(p, o[key]); for (const t of l) q = setExact(q, t.id, on); words.push(`${l.map(t => t.name).join(', ')} ${on ? p.feel?.by ? 'lose the feel they had and play exactly as written' : 'exactly as written' : 'with the feel'}`); }
  return { p: q, text: `Feel, ${words.join('; ')}`, spans: [{ from: 0, to: p.length }] };
}, 'feel {to?: machine | tight | live | loose, exact?: tracks, free?: tracks}: how human the whole band plays (timing, strength and tone of every hit, no hit twice the same), without changing a note. The first thing for "more human", "less stiff", "tighter". The song data says which feel it has. exact: these lose it and play as written; free: they get it back.');

export function install(app) {
  const feel = app.feel = new Feel(app), icons = 'rack';
  app.adds.track.push(id => { const t = app.index.tracks.get(id); return !app.project.feel?.by || app.readOnly || !movable(app.project).includes(t) ? [] : [{ label: 'Keep this one exact', on: Boolean(t.exact), run: () => feel.exact(id, !t.exact) }]; });
  app.adds.more.push(() => [{ label: `Feel: ${stopOf(app.project).name}`, run: () => feel.open() }]);
  app.adds.find.push(() => [{ id: 'feel', label: 'Feel: how the band plays', words: 'humanize humanise human feel swing groove timing velocity random natural live loose tight machine quantize drummer', icon: icons, run: () => feel.open() }, ...app.readOnly ? [] : STOPS.map((s, k) => ({ id: `feel-${s.id}`, label: `Feel: ${s.name}`, words: `humanize human groove ${s.about}`, icon: icons, run: () => feel.set(k) })), { id: 'feel-like', label: 'Play it like me', words: 'tap groove my feel template extract humanize', icon: icons, run: () => feel.teach() }]);
}
