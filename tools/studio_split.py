#!/usr/bin/env python3
"""The networks of the studio's Stem separation, made from Deezer's published ones (Spleeter, four stems; code and pretrained models MIT licence).

    python3 tools/studio_split.py [folder]     # writes vocals.bin drums.bin bass.bin other.bin (default studio/vendor/split); tools/studio_build.py calls it

Downloads the release of Spleeter (checked against its published sha256), reads the TensorFlow checkpoint without TensorFlow, folds the batch
normalisation behind each convolution into it, stores the kernels in 7 bits with one scale per output channel, and writes each network as an ONNX
file, packed (raw deflate; the page unpacks it with DecompressionStream). Measured against the original weights: studio/src/split/README.md.
"""
import hashlib, io, os, re, struct, sys, tarfile, urllib.request, zlib
import numpy as np

URL = "https://github.com/deezer/spleeter/releases/download/v1.4.0/4stems.tar.gz"
SHA = "3adb4a50ad4eb18c7c4d65fcf4cf2367a07d48408a5eb7d03cd20067429dfaa8"
STEMS = ["vocals", "drums", "bass", "other"]   # their order in the checkpoint
TOP = 63                                       # 7 bits: as good as 8 and as the original, and packs better
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LICENCE = """The networks in this folder (vocals.bin, drums.bin, bass.bin, other.bin) are the four-stem model of Spleeter
(https://github.com/deezer/spleeter, release v1.4.0), converted: batch normalisation folded in, kernels stored in 7 bits.

MIT License

Copyright (c) 2019-present, Deezer SA.

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
"""


# ---------------------------------------------------------------- reading the checkpoint: an index (a LevelDB table of protocol buffers) and the plain numbers
def varint(b, i):
    n = s = 0
    while True:
        c = b[i]; i += 1; n |= (c & 127) << s; s += 7
        if c < 128: return n, i


def block(b, at, size):
    if b[at + size]: sys.exit("the checkpoint's index is compressed: not expected")
    d = b[at:at + size]; end = len(d) - 4 - 4 * struct.unpack("<I", d[-4:])[0]; i = 0; key = b""
    while i < end:
        same, i = varint(d, i); more, i = varint(d, i); n, i = varint(d, i); key = key[:same] + d[i:i + more]; i += more; yield key, d[i:i + n]; i += n


def fields(b):
    i = 0
    while i < len(b):
        k, i = varint(b, i)
        if k & 7 == 0: v, i = varint(b, i)
        elif k & 7 == 2: n, i = varint(b, i); v = b[i:i + n]; i += n
        else: v = b[i:i + 4]; i += 4
        yield k >> 3, v


def checkpoint(index, data):
    foot = index[-48:]; _, i = varint(foot, 0); _, i = varint(foot, i); at, i = varint(foot, i); size, i = varint(foot, i); out = {}
    for _, handle in block(index, at, size):
        a, j = varint(handle, 0); n, j = varint(handle, j)
        for key, value in block(index, a, n):
            if not key: continue
            f = dict(fields(value)); shape = [dict(fields(d)).get(1, 1) for k, d in fields(f.get(2, b"")) if k == 2]
            if f.get(1) == 1: o = f.get(4, 0); out[key.decode()] = np.frombuffer(data, np.float32, f[5] // 4, o).reshape(shape)
    return out


# ---------------------------------------------------------------- writing ONNX: the few parts of the format that are needed
def num(n):
    out = b""; n &= (1 << 64) - 1
    while True:
        out += bytes([n & 127 | (128 if n > 127 else 0)]); n >>= 7
        if not n: return out


def field(k, v): return num(k << 3) + num(v) if isinstance(v, int) else num(k << 3 | 2) + num(len(v)) + (v.encode() if isinstance(v, str) else v)
def tensor(name, a): return b"".join(field(1, d) for d in a.shape) + field(2, {"float32": 1, "int8": 3}[str(a.dtype)]) + field(8, name) + field(9, a.tobytes())
def attribute(name, v): return field(1, name) + (field(3, v) + field(20, 2) if isinstance(v, int) else b"".join(field(8, x) for x in v) + field(20, 7))
def node(op, inputs, output, **more): return b"".join(field(1, x) for x in inputs) + field(2, output) + field(4, op) + b"".join(field(5, attribute(k, v)) for k, v in more.items())
def value(name): return field(1, name) + field(2, field(1, field(1, 1) + field(2, b"".join(field(1, field(2, d) if isinstance(d, str) else field(1, d)) for d in ("n", 2, "t", 1024)))))


def network(v, k):
    """in: x [n, 2, t, 1024], magnitudes (left and right, t frames, the lowest 1024 bands); out: mask, the same shape, 0 to 1. t: a multiple of 64"""
    nodes = []; held = []; name = lambda base, i, x: v[(base if i == 0 else f"{base}_{i}") + "/" + x]
    def const(n, a): held.append(tensor(n, np.ascontiguousarray(a, np.float32))); return n
    def kernel(n, a, axis):   # one scale per output channel; the smallest ones, next to the sound itself, stay exact
        if a.size < 5000: return const(n, a)
        rest = tuple(i for i in range(4) if i != axis); s = np.abs(a).max(rest) / TOP; s[s == 0] = 1; shape = [1] * 4; shape[axis] = -1
        held.append(tensor(n + "q", np.ascontiguousarray(np.clip(np.round(a / s.reshape(shape)), -TOP, TOP), np.int8))); nodes.append(node("DequantizeLinear", [n + "q", const(n + "s", s)], n, axis=axis)); return n
    def norm(i): g, b, m, w = (name("batch_normalization", 12 * k + i, x) for x in ("gamma", "beta", "moving_mean", "moving_variance")); s = g / np.sqrt(w + 1e-3); return s, b - m * s
    def scaled(x, s, o, out): nodes.append(node("Mul", [x, const(out + "a", s[:, None, None])], out + "m")); nodes.append(node("Add", [out + "m", const(out + "b", o[:, None, None])], out)); return out
    x = "x"; down = []
    for i in range(6):
        w = name("conv2d", 7 * k + i, "kernel").transpose(3, 2, 0, 1); nodes.append(node("Conv", [x, kernel(f"c{i}w", w, 0), const(f"c{i}b", name("conv2d", 7 * k + i, "bias"))], f"c{i}", strides=[2, 2], pads=[1, 1, 2, 2])); down.append(f"c{i}")
        if i < 5: x = f"e{i}"; nodes.append(node("Elu", [scaled(f"c{i}", *norm(i), f"n{i}")], x))
    x = "c5"
    for i in range(6):
        w = name("conv2d_transpose", 6 * k + i, "kernel").transpose(3, 2, 0, 1); nodes.append(node("ConvTranspose", [x, kernel(f"u{i}w", w, 1), const(f"u{i}b", name("conv2d_transpose", 6 * k + i, "bias"))], f"u{i}", strides=[2, 2], pads=[1, 1, 2, 2]))
        nodes.append(node("Elu", [f"u{i}"], f"v{i}")); x = scaled(f"v{i}", *norm(6 + i), f"d{i}")
        if i < 5: nodes.append(node("Concat", [down[4 - i], x], f"j{i}", axis=1)); x = f"j{i}"
    w = name("conv2d", 7 * k + 6, "kernel").transpose(3, 2, 0, 1); nodes.append(node("Conv", [x, const("lw", w), const("lb", name("conv2d", 7 * k + 6, "bias"))], "l", dilations=[2, 2], pads=[3, 3, 3, 3])); nodes.append(node("Sigmoid", ["l"], "mask"))
    graph = b"".join(field(1, n) for n in nodes) + field(2, STEMS[k]) + b"".join(field(5, t) for t in held) + field(11, value("x")) + field(12, value("mask"))
    return field(1, 8) + field(7, graph) + field(8, field(1, "") + field(2, 17))


def main(out=os.path.join(ROOT, "studio/vendor/split"), cache=os.path.join(ROOT, "studio/.cache")):
    kept = [os.path.join(cache, f"split-{TOP}-{s}.bin") for s in STEMS]; os.makedirs(cache, exist_ok=True); os.makedirs(out, exist_ok=True)
    if not all(map(os.path.exists, kept)):
        with urllib.request.urlopen(URL, timeout=600) as r: got = r.read()
        if hashlib.sha256(got).hexdigest() != SHA: sys.exit("Spleeter's networks: checksum mismatch")
        with tarfile.open(fileobj=io.BytesIO(got)) as t: files = {re.sub(r"^\./", "", m.name): t.extractfile(m).read() for m in t.getmembers() if m.isfile() and re.search(r"(^|/)model\.(index|data-00000-of-00001)$", m.name)}
        v = checkpoint(files["model.index"], files["model.data-00000-of-00001"])
        for k, f in enumerate(kept):
            z = zlib.compressobj(9, zlib.DEFLATED, -15); b = z.compress(network(v, k)) + z.flush(); open(f + ".part", "wb").write(b); os.replace(f + ".part", f)
    for s, f in zip(STEMS, kept): open(os.path.join(out, s + ".bin"), "wb").write(open(f, "rb").read())
    open(os.path.join(out, "LICENSE-spleeter.txt"), "w").write(LICENCE)


if __name__ == "__main__": main(*sys.argv[1:2])
