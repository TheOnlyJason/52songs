import * as M from '../model.js';
import { barBeat } from '../theory.js';
import { el } from './dom.js';
import { blobs } from '../blobs.js';
import { behind } from './judge.js';
import { STEPS, onWave, waveOf } from './waves.js';

export function lanes(host, app, { sampleOf, rec }) {
  const list = el('div', { className: 'lanes', role: 'group', ariaLabel: 'Takes' }), title = el('h3', { textContent: 'Takes' }), note = el('p', { className: 'quiet', textContent: 'Click a take to hear it in the song. Pull over a stretch of a take, and only that stretch comes from it. While the part repeats, you hear the change at once. "off" marks a take that is less in tune than the others, or sings something else.' }), box = el('section', { hidden: true }, title, note, list); let g = null, id = null, views = [], raf = 0, pull = null; host.append(box);
  const clip = () => { const c = app.index?.clips.get(app.state.clip); return c?.tk?.at.length > 1 ? c : null; }, name = k => `Take ${k + 1}`;
  const use = (a, b, k) => { const whole = a <= g.from && b >= g.to; if (app.edit(whole ? `use ${name(k).toLowerCase()}` : `${name(k).toLowerCase()} from bar ${barBeat(a, app.project)}`, q => M.takeFor(q, id, a, b, k))) { const t = M.takesOf(app.project, id) || M.takesOf(app.project, app.state.clip); app.announce(`${name(k)} plays ${whole ? 'everywhere' : `from bar ${barBeat(a, app.project)} to ${barBeat(b, app.project)}`}`); if (t && !app.index.clips.has(app.state.clip)) app.select([t.ids[0]], t.ids[0]); } };
  /** a take that nobody hears cannot be compared; while the song plays or something is recorded, it goes on as it is */
  const hear = t => { if (!app.player.playing && rec.phase === 'idle' && app.index.clips.has(id)) app.do.song.to(t, true); };
  const warn = async src => { const { tunes: l, odd = [] } = await blobs.about(src) || {}; if (!g || g.src !== src || l?.length !== views.length) return; for (const k of new Set([...behind(l, odd), ...odd])) { const { b } = views[k]; if (b.childElementCount) continue; b.append(el('small', { textContent: 'off' })); b.title = b.ariaLabel = `${name(k)} everywhere. ${odd.includes(k) ? 'It sings something else than the others' : 'It is less in tune than others'}`; } };
  function fill() {
    if (host.hidden) return; const c = clip(); box.hidden = !c; if (!c) { g = null; views = []; list.replaceChildren(); return; } const next = M.takesOf(app.project, c.id), fresh = !g || next.at.length !== g.at.length || sampleOf(c.id).src !== g.src; id = c.id; g = { ...next, src: sampleOf(c.id).src }; title.textContent = `${g.at.length} takes of "${M.patternOf(app.project, id).name}"`;
    if (fresh) { views = g.at.map((_, k) => { const cv = el('canvas', { tabIndex: 0, role: 'img' }), b = el('button', { textContent: k + 1, ariaLabel: `${name(k)} everywhere`, title: `${name(k)} everywhere`, onclick: () => { use(g.from, g.to, k); hear(g.from); } }); hand(cv, k); return { cv, b, k }; }); list.replaceChildren(...views.map(v => el('div', {}, v.b, v.cv))); warn(g.src).catch(() => {}); }
    for (const v of views) { const on = g.ids.filter((_, i) => g.k[i] === v.k).map(i => app.index.clips.get(i)); v.b.setAttribute('aria-pressed', String(on.length === g.ids.length)); v.cv.setAttribute('aria-label', `${name(v.k)}. ${on.length === g.ids.length ? 'Plays everywhere' : on.length ? `Plays ${on.map(o => `from bar ${barBeat(o.t, app.project)} to ${barBeat(o.t + o.len, app.project)}`).join(', ')}` : 'Does not play'}. Enter: use it here; arrow keys go to the other pieces.`); }
    paint();
  }
  const beat = (cv, x) => { const r = cv.getBoundingClientRect(); return g.from + Math.min(Math.max((x - r.left) / r.width, 0), 1) * (g.to - g.from); }, snap = (b, free) => free ? b : Math.round(b * 2) / 2;
  const piece = b => { const cs = g.ids.map(i => app.index.clips.get(i)); return cs.find(c => b >= c.t - 1e-3 && b < c.t + c.len - 1e-3) || cs.at(-1); };
  function hand(cv, k) {
    cv.onpointerdown = e => { if (e.button) return; pull = { k, a: beat(cv, e.clientX), x: e.clientX }; pull.b = pull.a; cv.setPointerCapture(e.pointerId); };
    cv.onpointermove = e => { if (!pull || pull.k !== k) return; pull.moved ||= Math.abs(e.clientX - pull.x) > 7; pull.b = beat(cv, e.clientX); pull.free = e.ctrlKey || e.metaKey; paint(); };
    cv.onpointerup = () => { const p = pull; pull = null; if (!p || p.k !== k) return; if (!p.moved) { const c = piece(p.a); use(c.t, c.t + c.len, k); hear(c.t); } else { const [a, b] = [snap(Math.min(p.a, p.b), p.free), snap(Math.max(p.a, p.b), p.free)]; if (b - a > 0.05) use(a, b, k); } paint(); };
    cv.onpointercancel = () => { pull = null; paint(); };
    cv.onkeydown = e => { const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key], up = { ArrowUp: -1, ArrowDown: 1 }[e.key]; if (!step && !up && e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault(); e.stopPropagation(); if (up) return views[k + up]?.cv.focus(); const c = app.index.clips.get(id); if (!step) { use(c.t, c.t + c.len, k); return hear(c.t); } const n = g.ids[g.ids.indexOf(id) + step]; if (n) app.select([n], n); };
  }
  function paint() {
    if (raf || !g) return; raf = requestAnimationFrame(() => { raf = 0; if (!g || box.hidden || host.hidden) return; const w = waveOf(g.src), spb = 60 / app.project.bpm, dpr = Math.min(devicePixelRatio || 1, 3), at = app.player.playing ? app.player.position : null, now = app.index.clips.get(id);
      for (const { cv, k } of views) {
        const W = cv.clientWidth, H = cv.clientHeight; if (!W) continue; if (cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); } const c = cv.getContext('2d'), X = b => (b - g.from) / (g.to - g.from) * W; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H); c.fillStyle = '#273138'; c.fillRect(0, 0, W, H);
        for (const [i, o] of g.ids.entries()) { const p = app.index.clips.get(o); if (g.k[i] === k) { c.fillStyle = '#9db3c4'; c.fillRect(X(p.t), 0, X(p.t + p.len) - X(p.t), H); if (p === now && g.ids.length > 1) { c.strokeStyle = '#fff'; c.lineWidth = 2; c.strokeRect(X(p.t) + 1, 1, X(p.t + p.len) - X(p.t) - 2, H - 2); } } }
        c.fillStyle = '#10181d66'; for (let b = Math.ceil(g.from / app.project.bar) * app.project.bar; b < g.to; b += app.project.bar) c.fillRect(Math.round(X(b)), 0, 1, H);
        if (w.state === 'ready') { const per = (g.to - g.from) * spb * STEPS / W, a = g.at[k] * spb * STEPS; for (let x = 0; x < W; x++) { let lo = 0, hi = 0; for (let i = Math.floor(a + x * per), z = Math.max(Math.floor(a + (x + 1) * per), i + 1); i < z && i < w.n; i++) { if (w.lo[i] < lo) lo = w.lo[i]; if (w.hi[i] > hi) hi = w.hi[i]; } const b = g.from + x / W * (g.to - g.from), mine = g.k[g.ids.indexOf(piece(b).id)] === k, z = v => Math.min(Math.abs(v * w.top / 127) ** 0.7, 1) * (H / 2 - 3); c.fillStyle = mine ? '#141b20' : '#7d919d'; c.fillRect(x, H / 2 - Math.max(z(hi), 0.5), 1, Math.max(z(hi), 0.5) + Math.max(z(lo), 0.5)); } }
        if (pull?.moved && pull.k === k) { const [a, b] = [snap(Math.min(pull.a, pull.b), pull.free), snap(Math.max(pull.a, pull.b), pull.free)]; c.fillStyle = '#f59d4c73'; c.fillRect(X(a), 0, X(b) - X(a), H); } if (at !== null && at >= g.from && at <= g.to) { c.fillStyle = '#ffb066'; c.fillRect(X(at) - 1, 0, 2, H); }
      } if (app.player.playing) paint(); });
  }
  app.on(w => { if (['project', 'clip', 'week', 'side', 'tool'].some(k => w.has(k))) fill(); }); app.player.on(w => { if (w === 'play' || w === 'stop' || w === 'seek') paint(); }); addEventListener('resize', paint); onWave(paint); return { fill, show() { fill(); if (!box.hidden) box.scrollIntoView({ block: 'start' }); } };
}
