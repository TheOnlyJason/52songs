/** where words stand on a film, in the picture of 1080 by 1920: the middle of the block. Below lies what the apps write themselves, above the first line */
export const BLOCK = { w: 790, h: 390 }, REACH = { x: [400, 680], y: [560, 1620] }, CHEST = { x: 500, y: 1350 };
const FREE = [560, 1370], STEP = 30, clamp = (x, [a, b]) => Math.min(Math.max(x, a), b);
export const within = ({ x, y }) => ({ x: Math.round(clamp(x, REACH.x)), y: Math.round(clamp(y, REACH.y)) });
/** skin of every shade lies in one small field of the two colour channels; brightness says nothing about it */
const skinny = (r, g, b) => { const cb = 128 - 0.169 * r - 0.331 * g + 0.5 * b, cr = 128 + 0.5 * r - 0.419 * g - 0.081 * b; return cb > 77 && cb < 127 && cr > 135 && cr < 175 && r > 40; };
/**
 * The free part of a film: pictures [{w, h, data}] (RGBA, small, already cut to the clip's picture). No browser but one tells where a face is, so: rows with much skin in the middle are a face and its neck, above them is hair; the words go where neither is,
 * and there where least goes on. Between two that are alike the lower one, on the chest, where people expect them.
 */
export function freePlace(shots) {
  const n = shots.length; if (!n) return { ...CHEST }; const { w, h } = shots[0], skin = new Float32Array(h), busy = new Float32Array(h), a = Math.round(w * 0.12), z = Math.round(w * 0.85);
  for (const { data } of shots) for (let y = 0; y < h; y++) { let s = 0, e = 0; for (let x = a; x < z; x++) { const i = (y * w + x) * 4, l = data[i] + data[i + 1] + data[i + 2]; if (skinny(data[i], data[i + 1], data[i + 2])) s++; if (x + 1 < z) e += Math.abs(l - data[i + 4] - data[i + 5] - data[i + 6]) / 765; if (y + 1 < h) { const j = i + w * 4; e += Math.abs(l - data[j] - data[j + 1] - data[j + 2]) / 765; } } skin[y] += s / (z - a) / n; busy[y] += e / (z - a) / n; }
  let face = null; for (let y = 0, from = -1; y <= h; y++) { const on = y < h && skin[y] > 0.22; if (on && from < 0) from = y; if (!on && from >= 0) { if (!face || y - from > face[1] - face[0]) face = [from, y]; from = -1; } } if (face && (face[1] - face[0] < h * 0.06 || face[1] - face[0] > h * 0.7)) face = null;
  const px = h / 1920, hair = face ? [face[0] - (face[1] - face[0]) * 0.4, face[1]] : null; let best = null; for (let y = FREE[0]; y <= FREE[1]; y += STEP) { const from = Math.max(Math.round((y - BLOCK.h / 2) * px), 0), to = Math.min(Math.round((y + BLOCK.h / 2) * px), h); let s = 0, e = 0, over = 0; for (let r = from; r < to; r++) { s += skin[r]; e += busy[r]; if (hair && r >= hair[0] && r < hair[1]) over++; } const m = Math.max(to - from, 1), bad = over / m * 4 + s / m * 2 + e / m + (FREE[1] - y) / (FREE[1] - FREE[0]) * 0.12; if (!best || bad < best.bad - 1e-6) best = { bad, y }; }
  return { x: CHEST.x, y: best.y };
}
