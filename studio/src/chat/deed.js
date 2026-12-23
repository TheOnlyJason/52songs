import * as M from '../model.js';
import { apply, places } from '../ops.js';
import { MIX, TOP, addEffect, removeEffect, setChannel, setEffect, slotsOf } from '../mixer/effects.js';
import { rowSettings, setRow } from '../rack/steps.js';

const STEP = { little: 1.5, much: 6 }, RUSH = { little: 0.03, much: 0.12 }, WET = { little: 1.3, much: 2.2 }, clamp = (x, a, b) => Math.min(Math.max(x, a), b), n = (k, one) => `${k} ${one}${k === 1 ? '' : 's'}`, dB = v => `${Math.round(Math.abs(v) * 10) / 10} dB`;
const same = said => ({ project: null, said });

function fader(before, by, name, where) {
  const after = clamp(before * 10 ** (by / 20), 0, Math.max(TOP, before)), got = 20 * Math.log10(after / before); if (Math.abs(got) < 0.05) return { said: `${name} is as loud as it goes` };
  return { after: M.round(after), text: `${name}${where}: ${dB(got)} ${by > 0 ? 'louder' : 'quieter'}${Math.abs(got) < Math.abs(by) - 0.05 ? ', as loud as it goes' : ''}` };
}
/** how much louder or quieter it really got: a level stops at its limit */
function reached(pairs, by) { const l = pairs.filter(([a]) => a > 0).map(([a, b]) => 20 * Math.log10(b / a)); if (!l.length) return ''; const lo = Math.min(...l.map(Math.abs)), hi = Math.max(...l.map(Math.abs)); if (hi < 0.05) return null; return `${lo < Math.abs(by) - 0.05 ? `${dB(lo) === dB(hi) ? dB(hi) : `${dB(lo).replace(' dB', '')} to ${dB(hi)}`} ${by > 0 ? 'louder, as loud as it goes' : 'quieter'}` : `${dB(by)} ${by > 0 ? 'louder' : 'quieter'}`}`; }
function roomier(p, t, dir, size) {
  const own = t.fx.findIndex(u => /verb/.test(u.fx) && u.a.mix !== undefined), slot = slotsOf(p, t.id).find(u => u.fx === 'studio_reverb' && !u.off), change = mix => ({ ...p, tracks: p.tracks.map(k => k.id === t.id ? { ...k, fx: k.fx.map((u, i) => i === own ? { ...u, a: { ...u.a, mix } } : u) } : k) }), now = slot ? slot.a.mix : own >= 0 ? t.fx[own].a.mix : 0;
  if (dir === 'off') { if (!now) return same(`${t.name} has no reverb`); let q = own >= 0 ? change(0) : p; if (slot) q = removeEffect(q, t.id, slot.i); return { project: q, text: `${t.name}: no reverb any more` }; }
  if (!now && dir === 'down') return same(`${t.name} has no reverb`); const f = WET[size] || 1.6, to = now ? M.round(clamp(dir === 'up' ? now * f : now / f, 0, 0.9)) : { little: 0.15, much: 0.45 }[size] || 0.28; if (Math.abs(to - now) < 0.005) return same(`${t.name} has as much reverb as it can take`);
  return { project: slot ? setEffect(p, t.id, slot.i, { mix: to }) : own >= 0 ? change(to) : addEffect(p, t.id, { id: 'reverb', fx: 'studio_reverb', a: { mix: to, size: 0.45, dark: 0.4, pre: 0.015 }, knobs: [] })[0], text: `${t.name}: ${dir === 'up' ? 'more' : 'less'} reverb, ${Math.round(now * 100)} to ${Math.round(to * 100)} %` };
}

/**
 * Carries out what understood() found. sel: {kind, section?, bars?, ids?: blocks, notes?: numbers, pattern?}.
 * Returns {project, text}, {project: null, said: why nothing changed}, or null when Claude has to do it.
 */
export function carried(p, it, sel = {}) {
  const x = M.index(p), who = it.tracks === 'all' || !it.tracks ? p.tracks : it.tracks.map(id => x.tracks.get(id)), every = it.tracks === 'all', name = every ? 'Everything' : who.map(t => t.name).join(', '), up = it.dir === 'up' ? 1 : -1;
  const spot = it.where === 'selection' || it.what === 'selection', blocks = spot && sel.kind === 'blocks', notes = spot && sel.kind === 'notes', bars = it.where?.bars || (Array.isArray(it.where) ? it.where.join(', ') : spot && !blocks && !notes ? sel.section || sel.bars : it.where === 'song' ? 'all' : null);
  const chosen = (sel.ids || []).filter(id => every || it.tracks?.includes(x.pats.get(x.clips.get(id)?.p)?.track)), ops = (...l) => { const r = apply(p, l); return r.failed.length || r.project === p ? r.failed.length ? null : same('That is how it is already') : { project: r.project, text: r.done.map(d => d.text).join('; '), spans: r.spans }; };
  const done = (project, text) => project === p ? same('That is how it is already') : { project, text }, uses = notes ? x.uses.get(sel.pattern)?.length || 0 : 0, shared = uses > 1 ? `, in all ${uses} places where this loop plays` : '';
  if (blocks && !chosen.length && it.act !== 'repeat' && it.act !== 'remove') return null; if (!bars && !blocks && !notes && ['level', 'mute', 'unmute', 'pitch'].includes(it.act)) return null;

  if (Array.isArray(it.where) && it.where.some(w => p.sections.filter(s => s.name === w).length > 1)) return null;
  if (bars && bars !== 'all' && !every && ['level', 'mute', 'unmute', 'pitch'].includes(it.act)) { const spans = places(p, bars); if (!who.some(t => (x.lanes.get(t.id) || []).some(c => spans.some(k => c.t < k.to - 1e-3 && c.t + c.len > k.from + 1e-3)))) return same(`${name}: silent there anyway`); }
  if (it.row !== undefined) {
    const [t] = who, row = t.rows.indexOf(it.row), s = rowSettings(t, row); if (it.act === 'level') { const f = fader(s.vol, up * (it.db || STEP[it.size] || 3), it.row, ''); return f.said ? same(f.said) : done(setRow(p, t.id, row, { vol: f.after }), f.text); }
    if (it.act === 'mute' || it.act === 'unmute') return s.mute === (it.act === 'mute') ? same(`${it.row} ${s.mute ? 'is muted already' : 'is not muted'}`) : done(setRow(p, t.id, row, { mute: !s.mute }), `${it.row}: ${s.mute ? 'no longer muted' : 'muted'}`);
  }
  switch (it.act) {
    case 'level': {
      const by = up * (it.db || STEP[it.size] || 3), f = 10 ** (by / 20); if (notes) { const q = M.velocity(p, sel.pattern, sel.notes, v => v * f), v = (r, i) => M.index(r).pats.get(sel.pattern).notes.find(k => k.i === i).v ?? 1, got = reached(sel.notes.map(i => [v(p, i), v(q, i)]), by), what = n(sel.notes.length, who[0].kind === 'drums' ? 'hit' : 'note'); return got === null ? same(`${what}: as loud as it goes`) : done(q, `${what}: ${got}${shared}`); }
      if (blocks) { const q = M.setClips(p, chosen, c => ({ ...c, g: M.round(clamp((c.g ?? 1) * f, 0, Math.max(TOP, c.g ?? 1))) })), g = (r, id) => M.index(r).clips.get(id).g ?? 1, got = reached(chosen.map(id => [g(p, id), g(q, id)]), by), what = `${n(chosen.length, 'block')}${every ? '' : ` of ${name}`}`; return got === null ? same(`${what}: as loud as it goes`) : done(q, `${what}: ${got}`); }
      if (every && bars === 'all') { const g = fader(p.mix?.vol ?? 1, by, 'The whole song', ''); return g.said ? same(g.said) : done(setChannel(p, MIX, { vol: g.after }), g.text); } if (who.length === 1 && bars === 'all') { const [t] = who, g = fader(t.vol ?? 1, by, t.name, ''); return g.said ? same(g.said) : done(M.setTrack(p, t.id, { vol: g.after }), g.text); }
      const r = ops({ op: 'level', tracks: every ? 'all' : who.map(t => `#${t.id}`), bars, db: by }); return r?.said ? same(`${name}: ${by > 0 ? 'as loud as it goes there' : 'silent there already'}`) : r;
    }
    case 'tempo': { const f = 1 + (RUSH[it.size] || 0.06), to = it.bpm || (it.by ? p.bpm + (it.dir === 'faster' ? it.by : -it.by) : Math.round(it.dir === 'faster' ? Math.max(p.bpm * f, p.bpm + 1) : Math.min(p.bpm / f, p.bpm - 1))); return to < 40 || to > 260 ? same('The tempo can be 40 to 260 beats per minute') : to === p.bpm ? same(`The tempo is ${to} BPM already`) : done(M.setSong(p, { bpm: to }), `Tempo: ${p.bpm} to ${to} BPM`); }
    case 'mute': case 'unmute': {
      const on = it.act === 'mute'; if (notes || (!on && bars !== 'all' && who.some(t => t.mute))) return null; if (blocks) return done(M.setClips(p, chosen, { mute: on }), `${n(chosen.length, 'block')}${every ? '' : ` of ${name}`}: ${on ? 'muted' : 'no longer muted'}`);
      if (!on && bars === 'all') return heardAgain(p, who, every ? 'Nothing is muted' : `${name}: not muted`); return ops({ op: 'mute', tracks: who.map(t => `#${t.id}`), bars, on });
    }
    case 'solo': { if (it.where !== 'song') { const others = p.tracks.filter(t => !who.includes(t)).map(t => `#${t.id}`); return !bars || !others.length || who.some(t => t.mute) ? null : alone(p, others, who.map(t => `#${t.id}`), bars, name, Array.isArray(it.where) ? it.where : [bars]); } return done(p.tracks.reduce((q, t) => Boolean(t.solo) === who.includes(t) && !(t.mute && who.includes(t)) ? q : M.setTrack(q, t.id, { solo: who.includes(t), ...(who.includes(t) ? { mute: false } : {}) }), p), `Only ${name} can be heard now`); }
    case 'unsolo': if (!every && p.tracks.some(t => t.solo && !who.includes(t))) return who.some(t => t.solo) ? done(who.reduce((q, t) => M.setTrack(q, t.id, { solo: false }), p), `${name}: no longer on solo`) : same(`${name}: not on solo`); return p.tracks.some(t => t.solo) ? done(p.tracks.reduce((q, t) => t.solo ? M.setTrack(q, t.id, { solo: false }) : q, p), 'All instruments can be heard again') : same('Nothing is on solo');
    case 'pitch': {
      const by = it.semitones; if ((notes || blocks) && who.some(t => t.kind !== 'notes') && !(every && who.some(t => t.kind === 'notes'))) return null; if (notes) { const q = M.pitchNotes(p, sel.pattern, sel.notes, v => v + by), at = (r, i) => M.index(r).pats.get(sel.pattern).notes.find(k => k.i === i).n, short = sel.notes.filter(i => at(q, i) - at(p, i) !== by).length, what = n(sel.notes.length, 'note'); return q === p ? same(`${what}: as far as they go`) : done(q, `${what}: ${M.step(by)}${short ? `, ${short} of them only as far as they go` : ''}${shared}`); } if (blocks) return done(M.transposeClips(p, chosen, by), `${n(chosen.length, 'block')}${every ? '' : ` of ${name}`}: ${M.step(by)}`);
      if (every && bars === 'all') { if (Math.abs(by) > 12) return null; const r = ops({ op: 'key', by }); return r?.project && r.project.tracks.every((t, i) => (t.tr || 0) === (p.tracks[i].tr || 0)) ? same('The song is as far as it goes') : r; } const l = who.filter(t => t.kind === 'notes'); return !l.length || (!every && l.length < who.length) ? null : ops({ op: 'transpose', tracks: l.map(t => `#${t.id}`), bars, by });
    }
    case 'repeat': { if (it.what !== 'selection') return ops({ op: 'repeat_section', section: it.what }); if (sel.kind === 'section') return ops({ op: 'repeat_section', section: sel.section }); if (!blocks) return null; const [q, made] = M.duplicateClips(p, sel.ids, M.spanOf(p, sel.ids)), under = M.beneath(q, made).length; return done(under ? M.clearBeneath(q, made) : q, `${n(sel.ids.length, 'block')} repeated right behind${under ? ', in place of what was there' : ''}`); }
    case 'remove': {
      if (it.what === 'instrument' && who.length >= p.tracks.length) return same('It is the only instrument'); if (it.what !== 'instrument' && !blocks && !notes && p.sections.length < 2) return same('It is the only section');
      if (it.what === 'instrument') return ops(...who.map(t => ({ op: 'remove_track', track: `#${t.id}` }))); if (it.what !== 'selection') return ops({ op: 'remove_section', section: it.what }); if (sel.kind === 'section') return ops({ op: 'remove_section', section: sel.section });
      return blocks ? done(M.removeClips(p, sel.ids), `${n(sel.ids.length, 'block')} removed`) : notes ? done(M.removeNotes(p, sel.pattern, sel.notes), `${n(sel.notes.length, 'note')} removed${shared}`) : null;
    }
    case 'reverb': { let q = p; const l = []; for (const t of who) { const r = roomier(q, M.index(q).tracks.get(t.id), it.dir, it.size); if (r.project) { q = r.project; l.push(r.text); } else if (who.length === 1) return r; } return done(q, `${l.join('; ')}${sel.kind && sel.kind !== 'track' ? ', in the whole song' : ''}`); }
    case 'sound': { const r = ops({ op: 'sound', track: `#${who[0].id}`, ...(it.row ? { row: it.row } : {}), sound: it.sound }); return r?.project && sel.kind && sel.kind !== 'track' ? { ...r, text: `${r.text}, in the whole song` } : r; }
    default: return null;
  }
}
/** an instrument can be silent as a whole, in some of its blocks, or in one drum of a kit */
function heardAgain(p, who, already) {
  let q = p; const names = []; for (const t of who) {
    const was = q; if (t.mute) q = M.setTrack(q, t.id, { mute: false }); const muted = (M.index(q).lanes.get(t.id) || []).filter(c => c.mute).map(c => c.id); if (muted.length) q = M.setClips(q, muted, { mute: false });
    if (t.kind === 'drums') t.rows.forEach((_, row) => { if (rowSettings(M.index(q).tracks.get(t.id), row).mute) q = setRow(q, t.id, row, { mute: false }); }); if (q !== was) names.push(t.name);
  }
  if (p.tracks.some(t => t.solo)) { const all = who.length === p.tracks.length, silent = who.filter(t => !t.solo); if (silent.length) { q = q.tracks.reduce((r, t) => all ? t.solo ? M.setTrack(r, t.id, { solo: false }) : r : silent.some(k => k.id === t.id) ? M.setTrack(r, t.id, { solo: true }) : r, q); return { project: q, text: all ? 'All instruments can be heard again' : `${silent.map(t => t.name).join(', ')}: can be heard again` }; } }
  return names.length ? { project: q, text: `${names.join(', ')}: no longer muted` } : same(already);
}
/** "Only the drums in the bridge": the others are silent there, whether or not each of them plays there */
function alone(p, others, own, bars, name, where) {
  let q = p; for (const t of own) { const r = apply(q, [{ op: 'mute', tracks: t, bars, on: false }]); q = r.project; } for (const t of others) { const r = apply(q, [{ op: 'mute', tracks: t, bars }]); q = r.project; } return q === p ? same(`${name}: alone there already`) : { project: q, text: `Only ${name} in ${where.join(' and ')}` };
}
