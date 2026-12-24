import * as M from '../model.js';
import { FULL } from '../mixer/effects.js';
import { now } from './now.js';

export const KNOBS = [{ k: 'bright', less: 'Darker', more: 'Brighter' }, { k: 'long', less: 'Shorter', more: 'Longer' }, { k: 'dirt', less: null, more: 'Dirtier' }, { k: 'wide', less: 'Narrower', more: 'Wider' }];
const FX = 'studio_shape', r8 = x => Math.round(x * 1e8) / 1e8, clamp = (x, a, b) => Math.min(Math.max(x, a), b);
export const knobsOf = t => { const u = t?.rack?.find(x => x.fx === FX && !x.off); return { bright: u?.a.bright ?? 0, dirt: u?.a.dirt ?? 0, wide: u?.a.wide ?? 0, long: t?.long ?? 0 }; };

const RING = { x: ['decay', 'sustain', 'release'], s: ['decay', 'release'], r: ['decay', 'release'] };
/** the times are changed in the voices themselves and not remembered as they were: other tools edit voices, too, and a copy kept beside them would undo their work */
export function lasting(voices, by) { return voices.map(v => ({ ...v, ...(v.raw ? { raw: rung(v.raw, by) } : {}), layers: rung(v.layers, by) })); }
export const rung = (layers, by) => layers.map(la => { const a = { ...la.a }; for (const k of RING[la.m] || RING.s) if (a[k] > 0) a[k] = r8(a[k] * by); return { ...la, a }; });
export const canLast = t => t.kind !== 'audio' && t.voices.some(v => v.layers.some(la => (RING[la.m] || RING.s).some(k => la.a[k] > 0)));

export function setKnob(p, id, k, value) {
  const t = M.index(p).tracks.get(id), low = k === 'dirt' ? 0 : -1, v = Math.abs(value) < 0.005 ? 0 : Math.round(clamp(value, low, 1) * 100) / 100; if (!t || t.kind === 'audio' || !KNOBS.some(x => x.k === k)) throw new Error('no such knob');
  if (k === 'long') { const { long = 0, ...rest } = t; return M.setTrack(p, id, { voices: lasting(rest.voices, 3 ** (v - long)), long: v || undefined }); }
  const at = t.rack?.findIndex(x => x.fx === FX) ?? -1, was = at < 0 ? { i: (t.rack || []).reduce((n, x) => Math.max(n, x.i + 1), 0), fx: FX, a: { bright: 0, dirt: 0, wide: 0, hz: Math.round(clamp((now(p, id)?.f?.bright || 900) * 1.4, 250, 4000)) } } : t.rack[at];
  if (at < 0 && v && t.rack?.length >= FULL) throw new Error(`${t.name} has ${FULL} effects already. Take one out in the mixer first`);
  const { off, ...slot } = was, u = { ...slot, a: { ...was.a, ...(off ? { bright: 0, dirt: 0, wide: 0 } : {}), [k]: v } }, still = !u.a.bright && !u.a.dirt && !u.a.wide, rack = still ? (t.rack || []).filter(x => x.fx !== FX) : at < 0 ? [u, ...(t.rack || [])] : t.rack.map((x, i) => i === at ? u : x);
  return M.setTrack({ ...p, scale: { ...p.scale, [`fx_${FX}`]: [] } }, id, { rack: rack.length ? rack : undefined });
}
export function plainAgain(p, id) { let q = p; for (const { k } of KNOBS) if (knobsOf(M.index(q).tracks.get(id))[k]) q = setKnob(q, id, k, 0); return q; }
