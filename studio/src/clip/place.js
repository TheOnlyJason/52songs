/** where words stand on a film, in the picture of 1080 by 1920: the middle of the block. Below lies what the apps write themselves, above the first line */
export const BLOCK = { w: 790, h: 390 }, REACH = { x: [400, 680], y: [560, 1620] }, CHEST = { x: 500, y: 1350 };
/** The first line: x and y of its middle, z its size. As it comes it stands at the top, left like everything else */
export const HEAD = { x: 509, y: 235, z: 1 }, SIZES = [0.6, 2];
export const headAt = o => ({ x: Math.round(clamp(o.x, [300, 780])), y: Math.round(clamp(o.y, [170, 1560])), z: Math.round(clamp(o.z, SIZES) * 100) / 100 });
const FREE = [560, 1370], STEP = 30, clamp = (x, [a, b]) => Math.min(Math.max(x, a), b);
export const within = ({ x, y }) => ({ x: Math.round(clamp(x, REACH.x)), y: Math.round(clamp(y, REACH.y)) });
/** skin of every shade lies in one small field of the two colour channels; brightness says nothing about it */
const skinny = (r, g, b) => { const cb = 128 - 0.169 * r - 0.331 * g + 0.5 * b, cr = 128 + 0.5 * r - 0.419 * g - 0.081 * b; return cb > 77 && cb < 127 && cr > 135 && cr < 175 && r > 40; };
const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), NEAR = 26;
/** Many walls have the colour of skin. What stands at two of the three outer edges is the room; a face can only touch one */
function roomOf({ w, h, data }) {
  const px = (x, y) => { const i = (y * w + x) * 4; return [data[i], data[i + 1], data[i + 2]]; }, sides = [[], [], []]; for (let x = 0; x < w; x++) for (const y of [0, 2]) sides[0].push(px(x, y)); for (let y = 0; y < h; y++) for (const x of [0, 2]) { sides[1].push(px(x, y)); sides[2].push(px(w - 1 - x, y)); }
  const found = []; sides.forEach((l, k) => { for (const c of l) { let f = found.find(q => far(q.c, c) < NEAR); if (!f) found.push(f = { c, n: [0, 0, 0] }); f.n[k] += 1 / l.length; } }); return found.filter(f => f.n.filter(v => v > 0.12).length > 1).map(f => f.c);
}
/** connected pieces of skin, the largest first; a pair of dark glasses cuts a face in two, so pieces above each other are joined */
function pieces(on, w, h) {
  const seen = new Uint8Array(w * h), out = []; for (let i = 0; i < w * h; i++) if (on[i] && !seen[i]) { const p = { x0: w, x1: 0, y0: h, y1: 0, n: 0 }, todo = [i]; seen[i] = 1; while (todo.length) { const j = todo.pop(), x = j % w, y = (j - x) / w; p.n++; p.x0 = Math.min(p.x0, x); p.x1 = Math.max(p.x1, x + 1); p.y0 = Math.min(p.y0, y); p.y1 = Math.max(p.y1, y + 1); for (const [a, b] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) if (a >= 0 && b >= 0 && a < w && b < h && on[b * w + a] && !seen[b * w + a]) { seen[b * w + a] = 1; todo.push(b * w + a); } } if (p.n > 6) out.push(p); }
  out.sort((a, b) => b.n - a.n); for (let i = 0; i < out.length; i++) for (let j = out.length - 1; j > i; j--) { const a = out[i], b = out[j], both = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0), gap = Math.max(a.y0, b.y0) - Math.min(a.y1, b.y1); if (both > Math.min(a.x1 - a.x0, b.x1 - b.x0) * 0.5 && gap < (a.x1 - a.x0) * 0.4) { Object.assign(a, { x0: Math.min(a.x0, b.x0), x1: Math.max(a.x1, b.x1), y0: Math.min(a.y0, b.y0), y1: Math.max(a.y1, b.y1), n: a.n + b.n }); out.splice(j, 1); } } return out;
}
/** Skin begins under the hair or a cap and ends at a beard, or goes on down a bare neck: only its width at the top says how long the face is */
function faceOf(p, on, w) {
  let wide = 0; for (let y = p.y0; y < p.y1 && y < p.y0 + Math.max(wide, 4) * 1.2; y++) { let a = w, z = 0; for (let x = p.x0; x < p.x1; x++) if (on[y * w + x]) { a = Math.min(a, x); z = x + 1; } wide = Math.max(wide, z - a); }
  return { x0: p.x0, x1: p.x1, hair: p.y0 - wide * 0.55, brow: p.y0 - wide * 0.15, chin: p.y0 + wide * 1.2, neck: p.y0 + wide * 1.45, wide };
}
/**
 * The free part of a film: pictures [{w, h, data}] (RGBA, small, already cut to the clip's picture). No browser but one tells where a face is, so it is looked for by the colour of skin that is not the colour of the room.
 * The words go where no face, hair or neck is, and there where least goes on; between two that are alike to the lower one, on the chest, where people expect them. covers: nowhere is free, they lie on a face
 */
export function freePlace(shots) {
  const n = shots.length; if (!n) return { ...CHEST, covers: false }; const { w, h } = shots[0], skin = new Float32Array(w * h), busy = new Float32Array(h), a = Math.round(w * 0.12), z = Math.round(w * 0.85);
  for (const shot of shots) { const { data } = shot, room = roomOf(shot); for (let y = 0; y < h; y++) { let e = 0; for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, l = data[i] + data[i + 1] + data[i + 2], c = [data[i], data[i + 1], data[i + 2]]; if (skinny(...c) && !room.some(q => far(q, c) < NEAR)) skin[y * w + x] += 1 / n; if (x < a || x >= z) continue; if (x + 1 < z) e += Math.abs(l - data[i + 4] - data[i + 5] - data[i + 6]) / 765; if (y + 1 < h) { const j = i + w * 4; e += Math.abs(l - data[j] - data[j + 1] - data[j + 2]) / 765; } } busy[y] += e / (z - a) / n; } }
  const on = skin.map(v => v >= 0.4 ? 1 : 0), all = pieces(on, w, h).filter(p => p.n > w * h * 0.008), faces = all.filter(p => p.n > all[0].n * 0.3).slice(0, 3).map(p => faceOf(p, on, w)), px = h / 1920, left = (CHEST.x - BLOCK.w / 2) * px, right = (CHEST.x + BLOCK.w / 2) * px;
  let best = null; for (let y = FREE[0]; y <= FREE[1]; y += STEP) {
    const from = (y - BLOCK.h / 2) * px, to = (y + BLOCK.h / 2) * px, m = to - from, lies = (p, q) => Math.max(Math.min(to, q) - Math.max(from, p), 0) / m; let e = 0, over = 0, near = 0; for (let r = Math.max(Math.round(from), 0); r < Math.min(to, h); r++) e += busy[r];
    for (const f of faces) { const side = Math.min(Math.max(Math.min(f.x1, right) - Math.max(f.x0, left), 0) / Math.max(f.wide * 0.5, 1), 1); over += side * lies(f.brow, f.chin); near += side * (lies(f.hair, f.brow) + lies(f.chin, f.neck)); }
    const bad = over * 5 + near * 1.5 + e / m + (FREE[1] - y) / (FREE[1] - FREE[0]) * 0.9; if (!best || bad < best.bad - 1e-6) best = { bad, y, over };
  }
  return { x: CHEST.x, y: best.y, covers: best.over > 0.12 };
}
