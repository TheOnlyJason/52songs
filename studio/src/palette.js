// The colours of the rows of a new song. Songs from before have none of this and stay as they are. Pure
import { colorOf } from './clip/colors.js';

// Found by a search in OKLab: around one hue, with two from the other side. In each every two are at least 8.8 apart, and 6.7 for eyes that cannot tell red from green
export const PALETTES = [
  ['#e37f65', '#a87893', '#e0a5ad', '#d4d19c', '#c781cb', '#55c4fe', '#97dddc', '#ddb049'],
  ['#cd9130', '#7381d7', '#ffb7c6', '#c58c98', '#a3b2fe', '#e2d064', '#d2b285', '#cc6660'],
  ['#8cac4b', '#1db4b4', '#45e8e8', '#6a9573', '#827cd4', '#b0adfe', '#98c5a0', '#e2d064'],
  ['#37b78a', '#dcce9a', '#cfa8d0', '#97ddd8', '#c781cb', '#b5c159', '#55c4fe', '#539792'],
  ['#18b1cd', '#519d55', '#81c6c1', '#c8c8fe', '#96e498', '#f7a062', '#c68d90', '#6286d8'],
  ['#769cef', '#d4a7c9', '#69c1fc', '#5494a4', '#dad267', '#5fe2ff', '#ccb484', '#897ad2'],
  ['#b786db', '#b0adfe', '#cc6568', '#babc88', '#fdb7cb', '#b2df82', '#c48c9c', '#9ed5fd'],
  ['#df7a9b', '#ac7d63', '#44e7ef', '#ecc69c', '#d19ff5', '#dea5b5', '#fa9d68', '#a171c3']
];
const un = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }, linear = hex => [1, 3, 5].map(i => un(parseInt(hex.slice(i, i + 2), 16)));
const lab = ([r, g, b]) => { const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b); return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]; };
// Machado, Oliveira, Fernandes 2009: what is left of a colour without the green or the red cones
const BLIND = [[[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]], [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]]], seen = c => [c, ...BLIND.map(M => M.map(r => Math.max(r[0] * c[0] + r[1] * c[1] + r[2] * c[2], 0)))].map(lab), known = new Map(), views = hex => known.get(hex) || known.set(hex, seen(linear(hex))).get(hex);
/** how far two colours are apart, 0 to 100, for the eyes that see least of it */
export const apart = (a, b) => { const x = views(a), y = views(b); return 100 * Math.min(...x.map((v, k) => Math.hypot(...v.map((c, i) => c - y[k][i])) * (k ? 1.3 : 1))); };

const CLEAR = 14, hash = s => { let x = 7; for (const c of String(s)) x = (Math.imul(x, 31) + c.charCodeAt(0)) >>> 0; return x; }, hueOf = ([r, g, b]) => { const hi = Math.max(r, g, b), d = hi - Math.min(r, g, b) || 1; return ((hi === r ? (g - b) / d : hi === g ? 2 + (b - r) / d : 4 + (r - g) / d) * 60 + 360) % 360; }, turn = (a, b) => Math.abs((a - b + 540) % 360 - 180), mains = PALETTES.map(l => hueOf([1, 3, 5].map(i => parseInt(l[0].slice(i, i + 2), 16))));
/** One of the two palettes nearest to its cover: two songs in one key need not look alike */
export const tintOf = p => { const h = hueOf(colorOf(p.key, p.bpm)), near = mains.map((m, i) => [turn(m, h), i]).sort((a, b) => a[0] - b[0]); return near[hash(p.week) % 2][1]; };

/** does it have the colour its role brings (model.js, COLORS)? The tune of a style is yellow like a voice */
export const plain = (t, roles) => !t.color || t.color === (roles[t.role] || roles.keys) || t.role === 'lead' && t.color === roles.vocal;
const byPage = (p, t, roles) => plain(t, roles) || PALETTES[p.tint].includes(t.color);
/** the colour of the next row: one that is not there yet, clearly another than the one above and, where that stays, the one below */
export function nextColor(p, above, below, used, from = hash(p.week)) {
  const l = PALETTES[p.tint], turned = l.map((_, i) => l[(i + from) % l.length]), far = c => Math.min(above ? apart(c, above) : 99, below ? apart(c, below) : 99), fresh = turned.filter(c => !used.has(c)), pool = fresh.length ? fresh : turned; return pool.find(c => far(c) >= CLEAR) || [...pool].sort((a, b) => far(b) - far(a))[0];
}
/**
 * The rows of a song that is being made. What a hand has coloured stays, and so does every row that is clear of its neighbours. As long as there are enough, every row has a colour of its own:
 * the colour is how one finds an instrument again. So the choice looks ahead, else the last rows would get what is left
 */
export function painted(p, roles) {
  if (p.tint === undefined) { if (!p.tracks.every(t => plain(t, roles))) return p; p = { ...p, tint: tintOf(p) }; }
  const l = PALETTES[p.tint], from = hash(p.week), turned = l.map((_, i) => l[(i + from) % l.length]), rows = p.tracks, hand = rows.map(t => !byPage(p, t, roles)), now = rows.map(t => plain(t, roles) ? null : t.color);
  const solve = least => { let tries = 4000; const go = (i, out) => { if (i === rows.length) return out; if (hand[i]) return go(i + 1, [...out, now[i]]); if (!tries--) return null; const above = out[i - 1], below = hand[i + 1] ? now[i + 1] : null, late = out.length >= l.length ? new Set(out.slice(-3)) : new Set(out); for (const c of now[i] ? [now[i], ...turned.filter(x => x !== now[i])] : turned) { if (late.has(c) || above && apart(c, above) < least || below && apart(c, below) < least) continue; const r = go(i + 1, [...out, c]); if (r) return r; } return null; }; return go(0, []); };
  const colors = [CLEAR, 12, 10, 8, 0].reduce((r, least) => r || solve(least), null); if (!colors || colors.every((c, i) => c === rows[i].color)) return p; return { ...p, tracks: rows.map((t, i) => colors[i] === t.color ? t : { ...t, color: colors[i] }) };
}
