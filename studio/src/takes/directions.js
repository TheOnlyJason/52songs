import * as M from '../model.js';
import { freeze, opened, shelf, thaw } from './keep.js';
import { adopt, rows } from './sections.js';

const KEY = w => `52songs-directions/w${w}`, NAMES = ['Direction 1', 'Direction 2'], fresh = project => ({ project, past: [], future: [], depth: 0 });

export class Directions {
  constructor(app, takes) {
    Object.assign(this, { app, takes, two: null, line: null }); const m = app.model;
    m.on(ch => { if (ch.kind === 'load') { const { two, line } = this; if (two && line) { two.lines[two.shown] = line; this.write(two); } this.load(); } this.line = this.two && m.line; }); addEventListener('pagehide', () => { if (this.two) this.write(this.two, true); }); if (app.project) this.load();
  }
  settle() { const { takes } = this, t = takes.open; if (t) takes.settle(t.shown < 0 ? 'back' : 'kept', { quiet: true }); }
  /** the song on the screen is direction 1, `project` (or a copy of the song) direction 2 */
  start(project = null) {
    const { app } = this; if (this.two) return false; if (app.readOnly) app.set({ side: 'mine' }); this.settle(); const m = app.model; this.two = { week: app.state.week, at: Date.now(), names: [...NAMES], shown: 0, lines: [m.line, fresh(project || m.project)] }; this.line = m.line;
    this.show(1); app.say(project ? 'Both are kept as directions of their own. You hear direction 2.' : 'This is direction 2, still a copy. Change what you like: direction 1 stays as it was.', null, 6000); return true;
  }
  show(k, { play = false } = {}) {
    const { two, app, takes } = this, m = app.model, v = app.player; if (!two) return; if (app.readOnly) app.set({ side: 'mine' }); takes.compare.stop();
    if (k !== two.shown) {
      this.settle(); const was = m.project, pos = app.state.mode === 'song' && v.playing ? v.position : null; two.lines[two.shown] = m.line; two.shown = k; m.swap(two.lines[k]); this.line = m.line; this.write(two); takes.tell(); app.tell(new Set(['project'])); app.announce(two.names[k]);
      if (pos !== null) { const to = this.placeIn(was, m.project, pos); if (Math.abs(to - v.position) > 0.05 || !v.playing) v.play(to).catch(() => {}); }
    }
    if (play && !v.playing) v.play().catch(() => {});
  }
  toggle() { if (this.two) this.show(1 - this.two.shown, { play: true }); }
  // the same place of the same section, so that both can be judged against each other
  placeIn(was, now, pos) {
    const i = was.sections.findIndex(s => pos >= s.t - 1e-3 && pos < s.t + s.len - 1e-3), j = i < 0 ? null : rows(was, now).find(r => r[0] === i)[1]; if (j === null) return pos < now.length - now.bar ? pos : 0;
    const s = now.sections[j]; return s.t + Math.min(pos - was.sections[i].t, Math.max(s.len - now.bar, 0));
  }

  /** every other version of the song that a section can come from: {key, name, project} */
  get others() {
    const { two, takes, app } = this, t = takes.open, l = []; if (t) for (const k of [-1, ...t.versions.keys()]) if (k !== t.shown) l.push({ key: `t${t.id} ${k}`, name: takes.label(k), project: t.lines[k + 1].project });
    if (two) l.push({ key: 'two', name: two.names[1 - two.shown], project: two.lines[1 - two.shown].project }); return l.filter(o => o.project !== app.model.project && o.project.bar === app.model.project.bar);
  }
  get here() { const { two, takes } = this; return takes.open ? takes.label(takes.open.shown) : two ? two.names[two.shown] : 'This song'; }
  /** section j of the other one in place of section i here, or as a new one after `after` */
  take(other, i, j, after = -1) {
    const { app } = this, p = app.model.project, s = other.project.sections[j]; if (app.readOnly) app.set({ side: 'mine' }); let r; const at = i === null ? (after < 0 ? 0 : p.sections[after].t + p.sections[after].len) : undefined;
    try { r = adopt(p, i, other.project, j, at); } catch (e) { console.warn(e); app.say('This section does not fit into this song'); return false; }
    this.takes.compare.stop(); app.edit(`${s.name} from ${other.name.toLowerCase()}`, () => r.project); const { own } = r, key = other.project.key !== p.key ? ` It is in ${other.project.key}, the song in ${p.key}.` : '';
    app.say(`${s.name} is now the one from ${other.name.toLowerCase()}.${own.length ? ` ${own.join(', ')}: the other sound came along as an instrument of its own.` : ''}${key}`, { label: 'Undo', now: true, run: () => app.undo() }, own.length || key ? 8000 : 5000); return true;
  }
  /** only the one on the screen goes on; the other one can be brought back from the list of changes */
  end() {
    const { two, app, takes } = this, m = app.model; if (!two) return; this.settle(); const k = two.shown, name = two.names[1 - k], put = takes.shelve(name, m.project, two.lines[1 - k].project), was = m.project; two.lines[k] = m.line; this.two = null; this.drop(two.week); takes.tell();
    app.say(put ? `${name} is put away. It is in the list of changes.` : 'Both were the same. There is one song again.', { label: 'Bring it back', now: true, run: () => { if (this.two || app.state.week !== two.week) return; this.two = two; if (m.project !== was) two.lines[k] = m.line; this.line = m.line; if (put) takes.unlist(put); this.write(two); takes.tell(); } });
  }

  drop(week) { try { localStorage.removeItem(KEY(week)); } catch { /* no store */ } shelf.drop('directions', week); }
  write(two, quick = false) {
    const { week, at, names, shown } = two, projects = two.lines.map((l, i) => i === shown && two === this.two ? this.app.model.project : l.project), row = { ...freeze({ week, at, names, shown, came: projects, projects }), saved: Date.now(), song: opened.song(week) };
    let ok = false; try { localStorage.setItem(KEY(week), JSON.stringify(row)); ok = true; } catch { try { localStorage.removeItem(KEY(week)); } catch { /* no store */ } }
    if (!quick || !ok) shelf.put('directions', week, row).then(put => { if (!put && !ok) this.app.say('This browser has no room left to keep both directions. Save the song as a file before you close the page.', null, 9000); });
  }
  load() {
    const { app } = this, m = app.model, week = app.state.week, song = opened.song(week); this.two = null; let row = null; try { row = JSON.parse(localStorage.getItem(KEY(week))); } catch { /* not readable */ }
    const go = r => {
      let t; try { t = thaw(r); } catch (e) { console.warn(`directions could not be read: ${e.message}`); return; } const [a, b] = [t.projects[t.shown], t.projects[1 - t.shown]]; let k = t.shown;
      // the page was closed after a switch and before the song was saved: the row is the newer one
      const newer = !M.same(a, m.project) && !M.same(b, m.project) && r.song === song; if (M.same(b, m.project) && !M.same(a, m.project)) k = 1 - k;
      const lines = t.projects.map(fresh); if (!newer) lines[k] = m.line; this.two = { week, at: t.at, names: t.names, shown: k, lines }; if (newer) { m.swap(lines[k]); setTimeout(() => m.tell({ kind: 'swap', prev: m.project, quiet: true })); } this.line = m.line;
    };
    if (row) return go(row); shelf.get('directions', week).then(r => { if (r && !this.two && app.state.week === week) { go(r); this.takes.tell(); } });
  }
}
