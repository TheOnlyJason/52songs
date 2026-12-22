#!/usr/bin/env python3
"""Turn a finished song into a studio project: named tracks, reusable loops (patterns), blocks on a timeline (clips).

    python3 tools/studio_export.py week-01 [--out FILE] [--quiet]

Input: week-XX/song.rb, the fast trace that tools/check.rb writes (re-run when stale), and the optional
week-XX/studio.json that names and groups the song's layers. Output: studio/songs/wXX.json (format: studio/README.md).
The result is expanded again and compared with the trace event by event; any difference is reported and exits 1.
"""
import collections, hashlib, json, math, os, re, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
INFO = json.load(open(os.path.join(ROOT, "studio/data/synthinfo.json")))
FORMAT = 1
NOISE = {"noise", "pnoise", "bnoise", "cnoise", "gnoise", "chipnoise"}
# effects whose sound depends on when they started; everything else can simply stay on
TIMED_FX = {"slicer", "panslicer", "wobble", "tremolo", "flanger", "ixi_techno", "ring_mod"}
# effects that distort: two parallel instances are not the same as one
NONLINEAR = {"distortion", "tanh", "krush", "bitcrusher", "compressor", "normaliser", "octaver"}
VTOL = {"drums": 0.17, "perc": 0.17}     # loops whose hits differ by less than this in level count as the same loop (humanised drums)
ENV = ("attack", "decay", "sustain", "release")

SAMPLE_NAMES = {
    "drum_heavy_kick": "Kick", "drum_bass_hard": "Kick", "drum_bass_soft": "Kick", "drum_snare_hard": "Snare", "drum_snare_soft": "Snare",
    "drum_cymbal_closed": "Closed hat", "drum_cymbal_open": "Open hat", "drum_cymbal_pedal": "Pedal hat", "drum_cymbal_hard": "Crash",
    "drum_cymbal_soft": "Ride", "drum_tom_hi_hard": "High tom", "drum_tom_mid_hard": "Mid tom", "drum_tom_lo_hard": "Low tom",
    "drum_tom_hi_soft": "High tom", "drum_tom_mid_soft": "Mid tom", "drum_tom_lo_soft": "Low tom", "drum_splash_hard": "Splash",
    "drum_splash_soft": "Splash", "drum_cowbell": "Cowbell", "elec_tick": "Tick", "vinyl_rewind": "Tape rewind", "perc_snap": "Snap",
}
COLORS = {"vocal": "#f2b134", "backing": "#ef8354", "lead": "#e86a92", "chords": "#8f7ee7", "keys": "#5aa9e6", "bass": "#3fb68b",
          "drums": "#d95d5d", "perc": "#c98bdb", "fx": "#7f8fa6", "pad": "#6c8ae4"}


def rnd(x, n=4):
    x = round(float(x), n)
    return int(x) if x == int(x) else x


def sig(x, n=6):
    """n significant digits, integers as integers"""
    if not isinstance(x, (int, float)) or isinstance(x, bool): return x
    if x == 0 or not math.isfinite(x): return 0
    x = round(x, n - 1 - int(math.floor(math.log10(abs(x)))))
    return int(x) if x == int(x) and abs(x) < 1e9 else x


# ---------------------------------------------------------------- the song and its trace
BLOCKS_RB = r'''
require 'json'
out = []; walk = nil
walk = ->(n) {
  next unless n.is_a?(RubyVM::AbstractSyntaxTree::Node)
  c = n.children
  if n.type == :ITER && c[0].is_a?(RubyVM::AbstractSyntaxTree::Node) && c[0].type == :FCALL && c[0].children[0] == :define
    s = c[0].children[1].children[0]
    out << [s.children[0].to_s, 'define', n.first_lineno, n.last_lineno]
  elsif [:LASGN, :DASGN, :DASGN_CURR].include?(n.type) && c[1].is_a?(RubyVM::AbstractSyntaxTree::Node) && c[1].type == :LAMBDA
    out << [c[0].to_s, 'lambda', n.first_lineno, n.last_lineno]
  end
  c.each { |x| walk.(x) }
}
walk.(RubyVM::AbstractSyntaxTree.parse(File.read(ARGV[0])))
puts JSON.generate(out)
'''


def load(week):
    d = os.path.join(ROOT, week)
    song = os.path.join(d, "song.rb"); trace = os.path.join(d, "trace.json")
    def read():
        ev = json.load(open(trace))
        return ev if any("ln" in e for e in ev[:400]) and any(e["k"] == "te" and "t" in e for e in ev) else None
    ev = read() if os.path.exists(trace) and os.path.getmtime(trace) >= os.path.getmtime(song) else None
    if ev is None:
        r = subprocess.run(["ruby", os.path.join(HERE, "check.rb"), song], capture_output=True, text=True)
        if not os.path.exists(trace): sys.exit("tools/check.rb failed:\n" + r.stdout[-2000:] + r.stderr[-1000:])
        ev = read() or sys.exit("the trace has no source lines: is tools/sp52_patch.rb up to date?")
    code = open(song, encoding="utf-8").read()
    head = dict(re.findall(r"^#\s*(Title|Week|Genre|BPM|Key|Meter)\s*:\s*(.+?)\s*$", code[:2000], re.M))
    blocks = json.loads(subprocess.run(["ruby", "-W0", "-e", BLOCKS_RB, song], capture_output=True, text=True, check=True).stdout)
    p = os.path.join(d, "studio.json")
    cfg = json.load(open(p)) if os.path.exists(p) else {}
    return code, head, blocks, ev, cfg


class Song:
    def __init__(self, week):
        self.week = week
        self.code, self.head, blocks, self.ev, self.cfg = load(week)
        self.src = self.code.split("\n")
        self.bpm = float(re.match(r"[\d.]+", self.head["BPM"]).group())
        self.spb = 60.0 / self.bpm
        self.bar = float(re.search(r"bar\s*=\s*([\d.]+)\s*beat", self.head["Meter"]).group(1))
        self.sectionfns = {n for n, k, a, b in blocks if k == "define" and any("SECTION:" in l for l in self.src[a - 1:b])}
        self.blocks = sorted(blocks, key=lambda x: x[3] - x[2])
        self.blk = {}
        self.th = {e["th"]: e for e in self.ev if e["k"] == "th"}
        main = [e["th"] for e in self.ev if e["k"] == "th" and e["parent"] not in self.th]
        te = {e["th"]: e.get("t") for e in self.ev if e["k"] == "te"}
        self.sections = []
        for e in sorted((e for e in self.ev if e["k"] == "m"), key=lambda e: e["t"]):
            m = re.match(r'\s*"?SECTION\s*[:|]\s*(.+?)"?\s*$', str(e.get("x", "")))
            if m: self.sections.append(dict(name=m.group(1).strip(), t=self.b(e["t"])))
        end = max([te[t] for t in main if te.get(t)] or [0])
        self.length = math.ceil(self.b(end) / self.bar - 1e-3) * self.bar
        for i, s in enumerate(self.sections):
            s["len"] = rnd((self.sections[i + 1]["t"] if i + 1 < len(self.sections) else self.length) - s["t"])
            if re.search("hook", s["name"], re.I): s["hook"] = True
            s["name"] = re.sub(r"\s*\((?:TIKTOK )?HOOK\)", "", s["name"], flags=re.I)

    def b(self, sec): return rnd(sec / self.spb, 5)

    def block(self, line):
        if line not in self.blk:
            self.blk[line] = next((n for n, k, a, b in self.blocks if a <= line <= b), None)
        return self.blk[line]

    def lines(self, e):
        out = list(e.get("ln") or []); th = e["th"]
        while th in self.th:
            out += self.th[th].get("ln") or []
            th = self.th[th]["parent"]
        return out

    def path(self, lines):
        out = []
        for l in lines:
            n = self.block(l)
            if n and (not out or out[-1] != n): out.append(n)
        return out

    def section_at(self, t):
        cur = self.sections[0]
        for s in self.sections:
            if s["t"] <= t + 1e-3: cur = s
        return cur

    def beats(self, key, a):
        """tempo-scaled arguments from seconds to beats"""
        scale = set(INFO.get(key, {}).get("scale", ()))
        out = {}
        for k, v in a.items():
            if k in ("in_bus", "out_bus", "reps", "rpitch", "buf", "kill_delay") or not isinstance(v, (int, float)): continue
            out[k] = sig(v / self.spb if k in scale else v)
        return out


# ---------------------------------------------------------------- raw events -> atoms
def atoms(song):
    fx, pend, nodes, out = {}, {}, {}, []
    for q, e in enumerate(song.ev):
        if e["k"] == "fx": pend[e["th"]] = e
        elif e["k"] == "fn":
            f = pend.pop(e["th"])
            u = dict(id=f["id"], fx=f["fx"], up=f.get("f"), t=song.b(f["t"]), a=song.beats("fx_" + f["fx"], e["a"]), kd=e.get("kd", 1), auto=[], src=f.get("ln", [0])[0])
            fx[f["id"]] = u; nodes[e["node"]] = u
        elif e["k"] in "sp":
            lines = song.lines(e)
            base = dict(q=q, t=song.b(e["t"]), th=e["th"], f=e.get("f"), line=lines[0] if lines else 0, path=song.path(lines), ctl=[], lines=lines, cold=not e.get("ln"))
            if e["k"] == "p":
                y = os.path.basename(e["path"]).rsplit(".", 1)[0]
                a = song.beats(e["sn"], e["a"]); rate = a.get("rate", 1) or 1
                span = max(a.get("finish", 1) - a.get("start", 0), 0.001)
                at = dict(base, y="*" + y, sn=e["sn"], path_=e["path"], dur=e.get("dur") or 1, note=None, a=a, len=song.b((e.get("dur") or 1) * span / abs(rate)), rp=12 * math.log2(abs(rate)))
                out.append(at); nodes[e["node"]] = [at]
            else:
                a = song.beats(e["synth"], {k: v for k, v in e["a"].items() if k != "note"})
                ns = e["a"].get("note")
                group = [n for n in ns if n is not None] if isinstance(ns, list) else [ns]
                if isinstance(ns, list): a["amp"] = sig(a.get("amp", 1) / max(len(group), 1))
                made = []
                for n in group:
                    ad = a.get("attack", 0) + a.get("decay", 0) + a.get("sustain", 0) + a.get("release", 1)
                    made.append(dict(base, y=e["synth"], note=None if e["synth"] in NOISE or n is None else sig(n), a=dict(a), len=ad, ctl=[], rp=0))
                out += made; nodes[e["node"]] = made
    stray = 0
    for e in song.ev:
        if e["k"] != "c": continue
        n = nodes.get(e["node"])
        if n is None: stray += 1; continue
        if isinstance(n, dict): n["auto"].append((rnd(song.b(e["t"]) - n["t"]), song.beats("fx_" + n["fx"], e["a"]), song.b(e["t"])))
        else:
            for at in n:
                a = song.beats(at.get("sn") or at["y"], {k: v for k, v in e["a"].items() if k != "note"})
                if isinstance(e["a"].get("note"), (int, float)): a["dn"] = sig(e["a"]["note"] - (at["note"] or 60))
                at["ctl"].append((rnd(song.b(e["t"]) - at["t"]), a))
    return out, fx, stray


def split_master(ats, fx):
    """effects that wrap the whole song become the master chain"""
    master = []
    while True:
        tops = collections.Counter()
        for a in ats:
            f = a["f"]
            if f is None: tops[None] += 1; continue
            while fx[f]["up"] is not None: f = fx[f]["up"]
            tops[f] += 1
        if len(tops) != 1 or None in tops: return master
        top = next(iter(tops)); master.append(fx[top])
        for u in fx.values():
            if u["up"] == top: u["up"] = None
        for a in ats:
            if a["f"] == top: a["f"] = None


# ---------------------------------------------------------------- tracks
def matches(rule, a, song, fx):
    p = a["path"]
    if "in" in rule and not all(n in p for n in _l(rule["in"])): return False
    if "not" in rule and any(n in p for n in _l(rule["not"])): return False
    if "sound" in rule and a["y"] not in _l(rule["sound"]): return False
    if "src" in rule and not any(re.search(rule["src"], song.src[l - 1]) for l in a["lines"][:3] if 0 < l <= len(song.src)): return False
    if "section" in rule and not re.search(rule["section"], song.section_at(a["t"])["name"], re.I): return False
    if "fx" in rule:
        names, f = set(), a["f"]
        while f is not None: names.add(fx[f]["fx"]); f = fx[f]["up"]
        if not all(n in names for n in _l(rule["fx"])): return False
    return True


def _l(x): return x if isinstance(x, list) else [x]


def auto_tracks(ats, song):
    """without a studio.json: one track per layer function"""
    by = collections.OrderedDict()
    for a in ats:
        outer = [n for n in a["path"] if n not in song.sectionfns and any(n == b[0] and b[1] == "define" for b in song.blocks)]
        key = outer[-1] if outer else (a["path"][0] if a["path"] else "other")
        a["auto"] = key; by.setdefault(key, []).append(a)
    out = []
    for k, v in by.items():
        smp = sum(x["y"][0] == "*" or x["note"] is None for x in v) / len(v)
        ns = [x["note"] for x in v if x["note"] is not None]
        role = "drums" if smp > 0.5 else "vocal" if re.search(r"vo[xc]|sing|lead|hook", k) else "bass" if ns and sorted(ns)[len(ns) // 2] < 48 else "keys"
        out.append(dict(id=re.sub(r"\W", "", k), name=k.replace("_", " ").capitalize(), role=role, match=[{"auto": k}]))
    return out


def assign(ats, song, fx):
    cfg = song.cfg.get("tracks") or auto_tracks(ats, song)
    tracks = [dict(c, atoms=[]) for c in cfg]
    left = []
    for a in ats:
        for t in tracks:
            if any((r.get("auto") == a.get("auto")) if "auto" in r else matches(r, a, song, fx) for r in _l(t["match"])):
                t["atoms"].append(a); break
        else: left.append(a)
    if left: tracks.append(dict(id="other", name="Other sounds", role="fx", atoms=left))
    return [t for t in tracks if t["atoms"]], left


# ---------------------------------------------------------------- atoms -> notes with voices
def drum_row(a, rows):
    for i, r in enumerate(rows):
        for j, m in enumerate(_l(r["match"])):
            m = {"sound": m} if isinstance(m, str) else m
            if m["sound"].lstrip("*") != a["y"].lstrip("*"): continue
            if "rp" in m and abs(a["rp"] - m["rp"]) > 0.3: continue
            if "note" in m and (a["note"] is None or abs(a["note"] - m["note"]) > 0.3): continue
            if "src" in m and not re.search(m["src"], a["srcline"]): continue
            return i, j
    return None


def group(track, song):
    """events that belong to one played note or hit become one note with several layers"""
    ats = sorted(track["atoms"], key=lambda a: (a["t"], a["q"])); notes = []
    drums = track["kind"] == "drums"
    merge = [0] + [m for m in track.get("merge", [])]
    rows = [dict(r) for r in track.get("rows", [])]
    if drums:
        for a in ats:
            a["srcline"] = song.src[a["line"] - 1] if a["line"] else ""
            if drum_row(a, rows) is None:
                y = a["y"].lstrip("*")
                rows.append(dict(name=SAMPLE_NAMES.get(y, y.replace("_", " ").capitalize()), match=[{"sound": y}]))
    track["rows_"] = rows
    i = 0
    while i < len(ats):
        j = i
        while j < len(ats) and abs(ats[j]["t"] - ats[i]["t"]) < 1e-4: j += 1
        now = ats[i:j]; i = j; made = []
        if drums:
            for a in now:
                r, m = drum_row(a, rows)
                # (the first time a sample plays, the trace has it from the thread that loads it: no source line)
                hit = next((h for h in made if h["row"] == r and (h["th"] == a["th"] or a["cold"] or h["atoms"][0]["cold"]) and (m not in h["used"] or rows[r].get("stack"))), None)
                if hit: hit["atoms"].append(a); hit["atoms"].sort(key=lambda x: drum_row(x, rows)[1]); hit["used"].add(m)
                else: made.append(dict(t=a["t"], row=r, th=a["th"], used={m}, atoms=[a]))
        else:
            loose = []
            for a in now:
                if a["note"] is None: loose.append(a); continue
                hit = next((h for h in made if h["th"] == a["th"] and any(abs(a["note"] - h["n"] - m) < 0.5 for m in merge)
                            and not any(x["line"] == a["line"] and x["y"] == a["y"] and x["note"] == a["note"] and x["a"].get("pan") == a["a"].get("pan") for x in h["atoms"])), None)
                if hit: hit["atoms"].append(a)
                else: made.append(dict(t=a["t"], n=a["note"], th=a["th"], atoms=[a]))
            for a in loose:
                same = [h for h in made if h["th"] == a["th"] and "n" in h]
                if same: min(same, key=lambda h: h["n"])["atoms"].append(a)
                else: made.append(dict(t=a["t"], n=60, th=a["th"], atoms=[a]))
        notes += made
    if drums:   # the pitch a row is written at: its most common one; hits elsewhere are transposed
        base = {}
        for r in range(len(rows)):
            c = collections.Counter(rnd(_pitch(h["atoms"][0]), 2) for h in notes if h["row"] == r)
            if c: base[r] = c.most_common(1)[0][0]
        for h in notes: h["n"] = sig(60 + rnd(_pitch(h["atoms"][0]) - base[h["row"]], 2))
    return notes


def _pitch(a): return a["note"] if a["note"] is not None else a["rp"]


def voices(track, notes):
    """factor out what notes have in common: each distinct sound is a voice, a note keeps pitch, length and level"""
    longs = {(a["line"], a["y"]) for h in notes for a in h["atoms"] if a["a"].get("sustain", 0) > 0}
    table, groups = collections.OrderedDict(), {}
    for h in notes:
        lead = h["atoms"][0]; ref = lead["a"].get("amp", 1) or 1e-6; k = []
        ms = _mode(lead, longs, track)
        for a in h["atoms"]:
            m = _mode(a, longs, track); aa = {x: v for x, v in a["a"].items() if x != "amp"}
            extra = None
            if m == "s": extra = rnd(aa.pop("sustain", 0) - (lead["a"].get("sustain", 0) if ms == "s" else 0), 3) if a is not lead else 0; aa.pop("sustain", None)
            if m == "r": extra = rnd(aa.pop("release", 1) / (lead["a"].get("release", 1) or 1), 3) if ms == "r" else aa.get("release", 1)
            pitch = None
            if a["note"] is not None: pitch = rnd(a["note"] - h["n"], 3)
            elif a["y"][0] == "*" and "rate" in aa: aa["rate"] = sig(aa["rate"] / 2 ** ((h["n"] - 60) / 12), 5)
            k.append((a["y"], a.get("sn"), m, pitch, rnd(a["a"].get("amp", 1) / ref, 3), extra, tuple(sorted(aa.items())), json.dumps(a["ctl"], sort_keys=True), rnd(a["t"] - h["t"])))
        key = (h.get("row"), tuple(k))
        if key not in groups and track["kind"] == "drums":   # humanised hits: layer balances that wander by a few percent are one sound
            bare = lambda x: (x[0], tuple(l[:4] + l[5:] for l in x[1]))
            key = next((g for g in groups if bare(g) == bare(key) and all(abs(a[4] / max(b[4], 1e-6) - 1) < 0.14 for a, b in zip(g[1], key[1]))), key)
        groups.setdefault(key, []).append(h)
    out = []
    for key, hs in sorted(groups.items(), key=lambda kv: -len(kv[1])):
        amps = collections.Counter(sig(h["atoms"][0]["a"].get("amp", 1), 4) for h in hs)
        ref = amps.most_common(1)[0][0] if amps.most_common(1)[0][1] > 1 else sorted(amps)[len(amps) // 2]
        lens = collections.Counter(rnd(h["atoms"][0]["len"]) for h in hs); std = lens.most_common(1)[0][0]
        model = next(h for h in hs if rnd(h["atoms"][0]["len"]) == std); lead = model["atoms"][0]; layers = []
        for (y, sn, m, dn, ratio, extra, aa, ctl, dt), a in zip(key[1], model["atoms"]):
            args = {x: v for x, v in a["a"].items() if x != "amp"}
            if y[0] == "*" and "rate" in args: args["rate"] = sig(args["rate"] / 2 ** ((model["n"] - 60) / 12), 5)
            if y[0] == "*" and args.get("rate") == 1: args.pop("rate")
            for x, d in (("pan", 0), ("finish", 1), ("start", 0)):
                if args.get(x) == d: args.pop(x)
            la = dict(y=y, m=m, amp=sig(ref * ratio, 5), a=args)
            if sn: la["p"] = sn
            if dn: la["dn"] = dn
            if dt: la["dt"] = dt
            if a["ctl"]: la["c"] = [dict(dt=d, a=x) for d, x in a["ctl"]]
            layers.append(la)
        v = dict(len=std, layers=layers)
        if key[0] is not None: v["row"] = key[0]
        out.append(v)
        for h in hs:
            h["x"] = len(out) - 1; h["l"] = rnd(h["atoms"][0]["len"]); h["v"] = rnd((h["atoms"][0]["a"].get("amp", 1) or 1e-6) / ref, 3)
    return out


def _mode(a, longs, track):
    """which part of the envelope a note's length changes: s sustain, r release, x nothing (one-shots)"""
    if a["y"][0] == "*" or a["note"] is None or track["kind"] == "drums": return "x"
    return "s" if (a["line"], a["y"]) in longs else "r"


# ---------------------------------------------------------------- effects
def units(track, fx, ats, song):
    """the effect instances a track plays through, equal ones shared, parents first; returns unit list and atom -> unit index"""
    used = {}
    for a in ats:
        f = a["f"]
        while f is not None:
            u = used.setdefault(f, [math.inf, -math.inf]); u[0] = min(u[0], a["t"]); u[1] = max(u[1], a["t"]); f = fx[f]["up"]
    out, index = [], {}
    for f in sorted(used):
        u = fx[f]; up = index[u["up"]] if u["up"] is not None else -1
        auto, now = [], dict(u["a"])
        for d, x, _ in sorted(u["auto"], key=lambda z: z[0]):
            x = {k: v for k, v in x.items() if now.get(k) != v}
            if x: auto.append(dict(dt=d, a=x)); now.update(x)
        if not auto: u["a"] = {k: v for k, v in u["a"].items() if not k.endswith("_slide")}   # nothing slides here
        timed = bool(auto) or u["fx"] in TIMED_FX
        s = json.dumps([u["fx"], up, u["a"], auto], sort_keys=True); span = [u["t"], used[f][1]]
        hit = None
        for i, o in enumerate(out):
            if o["s"] == s and not (u["fx"] in NONLINEAR and any(x[0] < span[1] and span[0] < x[1] for x in o["on"])): hit = i; break
        if hit is None:
            hit = len(out); out.append(dict(s=s, fx=u["fx"], up=up, a=u["a"], kd=u["kd"], auto=auto, timed=timed, on=[]))
        out[hit]["on"].append(span); index[f] = hit
    res = []
    for o in out:
        d = dict(fx=o["fx"], a=o["a"], kd=sig(o["kd"]))
        if o["up"] >= 0: d["up"] = o["up"]
        if o["auto"]: d["auto"] = o["auto"]
        if o["timed"]: d["on"] = [[rnd(x), rnd(y)] for x, y in sorted(o["on"])]
        res.append(d)
    return res, index


def unit_path(us, i):
    p = []
    while i is not None and i >= 0: p.append(us[i]["fx"]); i = us[i].get("up", -1)
    return "/".join(reversed(p))


# ---------------------------------------------------------------- lyrics
def syllables(text):
    out = []
    for w in text.split():
        parts = [p for p in w.split("-") if re.search(r"[A-Za-z0-9]", p.replace("~", ""))]
        for i, p in enumerate(parts):
            out.append((p.replace("~", ""), i + 1 < len(parts))); out += [("~", False)] * p.count("~")
    return out


def plain(text): return re.sub(r"(\w)-(?=\w)", r"\1", text.replace("~", "")).strip()


def lyrics(song, notes):
    """VOX / RAP markers -> lines with their notes; the syllable goes on the top note of each onset"""
    marks = []
    for q, e in enumerate(song.ev):
        m = e["k"] == "m" and re.match(r'\s*"?(VOX|RAP)\s*:\s*(.+?)"?\s*$', str(e.get("x", "")))
        if m: marks.append(dict(q=q, t=song.b(e["t"]), th=e["th"], text=m.group(2).replace('\\"', '"')))
    byth = collections.defaultdict(list)
    for m in marks: byth[m["th"]].append(m)
    for ms in byth.values():
        for a, b in zip(ms, ms[1:]): a["stop"] = b["t"]
    for m in marks:
        kids = {m["th"]}
        mine = [h for h in notes if h["th"] in kids and m["t"] - 1e-4 <= h["t"] < m.get("stop", math.inf) - 1e-4]
        syl = syllables(m["text"]); on = sorted({h["t"] for h in mine})
        for h in mine: h["line"] = m
        for t, s in zip(on, syl):
            top = max((h for h in mine if h["t"] == t), key=lambda h: h["n"]); top["w"] = s[0] + ("-" if s[1] else "")
    return marks


# ---------------------------------------------------------------- notes -> patterns and clips
def key_of(notes, t0):
    return tuple(sorted((rnd(h["t"] - t0, 3), h["n"], h["x"], h["l"], h["b"], h.get("w", "")) for h in notes))


def slots(notes, us):
    """effect targets of a block: note.b is an index into clip.bus"""
    idx = sorted({h["u"] for h in notes}, key=lambda i: (unit_path(us, i), i))
    for h in notes: h["b"] = idx.index(h["u"])
    return idx


def vels(notes, t0): return [h["v"] for h in sorted(notes, key=lambda h: (rnd(h["t"] - t0, 3), h["n"], h["x"], h["l"], h["b"]))]


def same_level(a, b, tol):
    """gain between two equal blocks if every note keeps its relative level, else None"""
    g = sum(a) / max(sum(b), 1e-9)
    if any(abs(x / max(g * y, 1e-9) - 1) > tol for x, y in zip(a, b)): return None
    if all(abs(x / max(y, 1e-9) - 1) <= tol for x, y in zip(a, b)) and abs(g - 1) < 0.045 and any(abs(x - y) > 1e-3 for x, y in zip(a, b)):
        if len({round(x / max(y, 1e-9), 3) for x, y in zip(a, b)}) > 1: g = 1.0
    return rnd(g, 3)


class Bank:
    """patterns of one track: equal content is stored once"""
    def __init__(self, track): self.track, self.items, self.by, self.tol = track, [], collections.defaultdict(list), VTOL.get(track.get("role"), 0.04)

    def add(self, notes, t0, ln, name=None):
        k = (rnd(ln), key_of(notes, t0)); v = vels(notes, t0)
        for p in self.by[k]:
            g = same_level(v, p["vel"], self.tol)
            if g is not None: p["uses"] += 1; return p, g
        ns = []
        for h in sorted(notes, key=lambda h: (h["t"], h["n"])):
            d = dict(t=rnd(h["t"] - t0), n=h["n"], l=h["l"])
            if h["v"] != 1: d["v"] = h["v"]
            if h["x"]: d["x"] = h["x"]
            if h["b"]: d["b"] = h["b"]
            if h.get("w"): d["w"] = h["w"]
            ns.append(d)
        p = dict(id=f"{self.track['id']}-{hashlib.sha1(json.dumps([ln, ns]).encode()).hexdigest()[:6]}", track=self.track["id"], name=name, len=rnd(ln), notes=ns, vel=v, uses=1)
        self.by[k].append(p); self.items.append(p)
        return p, 1


def bars_mode(track, notes, us, song, bank, clips):
    B = song.bar; blocks = {}; per = {}
    for s in song.sections:
        nb = int(math.ceil(s["len"] / B - 1e-6)); cells = [[] for _ in range(nb)]
        for h in notes:
            if s["t"] - 1e-3 <= h["t"] < s["t"] + s["len"] - 1e-3: cells[min(int((h["t"] - s["t"] + 1e-3) / B), nb - 1)].append(h)
        per[s["t"]] = cells
    def content(cells, t0, i, n):
        ns = [h for c in cells[i:i + n] for h in c]
        slots(ns, us); return key_of(ns, t0 + i * B), vels(ns, t0 + i * B), ns
    def primitive(cells, t0, i, n):
        k, v, ns = content(cells, t0, i, n)
        for p in (1, 2, 4):
            if p >= n or n % p: continue
            parts = [content(cells, t0, i + j, p) for j in range(0, n, p)]
            if all(q[0] == parts[0][0] and abs((same_level(q[1], parts[0][1], bank.tol) or 9) - 1) < 0.05 for q in parts): return p, parts[0][0], len(parts[0][2])
        return n, k, len(ns)
    count = collections.Counter()
    for t0, cells in per.items():
        for n in (1, 2, 4):
            for i in range(len(cells) - n + 1):
                p, k, c = primitive(cells, t0, i, n)
                if p == n and c: count[(n, k)] += 1
    for s in song.sections:
        t0, cells = s["t"], per[s["t"]]; nb = len(cells); best = [(0, None)] + [(math.inf, None)] * nb
        for i in range(nb):
            if not cells[i] and best[i][0] <= best[i + 1][0]: best[i + 1] = (best[i][0], (i, 1, 0))
            for n in (1, 2, 4):
                if i + n > nb or not cells[i]: continue
                p, k, c = primitive(cells, t0, i, n)
                w = best[i][0] + 1 + (2 + 0.15 * c) / max(count[(p, k)], 1) + (0.3 if i % n else 0) + sum(0.6 for c2 in cells[i:i + n] if not c2)
                if w < best[i + n][0] - 1e-9: best[i + n] = (w, (i, n, p))
        i = nb; found = []
        while i > 0: found.append(best[i][1]); i = best[i][1][0]
        for i, n, p in reversed(found):
            if not p: continue
            ns = [h for c in cells[i:i + p] for h in c]; st = t0 + i * B
            bus = slots(ns, us); pat, g = bank.add(ns, st, p * B)
            clips.append(clip(track, pat, st, min(n * B, s["t"] + s["len"] - st), bus, g))


def cluster_mode(track, notes, us, song, bank, clips, gap=1.4, limit=None):
    limit = limit or 4 * song.bar; ns = sorted(notes, key=lambda h: h["t"]); groups = []
    for h in ns:
        end = h["t"] + min(h["l"], 8); sec = song.section_at(h["t"])
        if groups and groups[-1]["sec"] is sec and h["t"] - groups[-1]["end"] < gap and h["t"] - groups[-1]["notes"][0]["t"] < limit:
            groups[-1]["notes"].append(h); groups[-1]["end"] = max(groups[-1]["end"], end)
        else: groups.append(dict(notes=[h], end=end, sec=sec))
    place(track, [(g["notes"], g["end"], None) for g in groups], us, bank, clips)


def line_mode(track, notes, us, song, bank, clips):
    lines, rest = collections.OrderedDict(), []
    for h in sorted(notes, key=lambda h: h["t"]):
        (lines.setdefault(id(h["line"]), []) if h.get("line") else rest).append(h)
    place(track, [(ns, max(h["t"] + h["l"] for h in ns), plain(ns[0]["line"]["text"])) for ns in lines.values()], us, bank, clips)
    if rest: cluster_mode(track, rest, us, song, bank, clips)


def place(track, groups, us, bank, clips):
    """free blocks: start on the beat before the first note, end on the beat after the last, never over the neighbour"""
    groups.sort(key=lambda g: g[0][0]["t"]); prev = 0
    for i, (ns, end, name) in enumerate(groups):
        t0 = ns[0]["t"]; st = math.floor(t0 + 1e-3)
        if st < prev - 1e-3: st = math.floor(t0 * 2 + 1e-3) / 2
        if st < prev - 1e-3: st = t0
        nxt = groups[i + 1][0][0]["t"] if i + 1 < len(groups) else math.inf
        last = max(h["t"] for h in ns); en = min(math.ceil(end - 0.13), max(nxt, last + 0.25)); en = max(en, last + 0.25, st + 0.5)
        if nxt < math.inf and math.floor(nxt + 1e-3) >= last + 0.25: en = min(en, math.floor(nxt + 1e-3))
        bus = slots(ns, us); pat, g = bank.add(ns, st, rnd(en - st), name)
        clips.append(clip(track, pat, st, pat["len"], bus, g)); prev = en


def clip(track, pat, st, ln, bus, g):
    c = dict(id=f"{track['id']}@{rnd(st):g}", p=pat["id"], t=rnd(st), len=rnd(ln))
    if bus and bus != [-1]: c["bus"] = bus
    if g != 1: c["g"] = g
    return c


SHORT = [("pre-chorus", "Pre-chorus"), ("intro", "Intro"), ("verse", "Verse"), ("chorus", "Chorus"), ("bridge", "Bridge"), ("breakdown", "Breakdown"), ("outro", "Outro"), ("drop", "Drop")]


def name_patterns(track, bank, clips, song):
    """Loops are called after the kind of section where they play most (a tie: where they play first), with a letter."""
    first, where = {}, collections.defaultdict(collections.Counter)
    for c in sorted(clips, key=lambda c: c["t"]):
        s = song.section_at(c["t"])["name"].lower(); first.setdefault(c["p"], c["t"]); where[c["p"]][next((v for k, v in SHORT if k in s), "Part")] += 1
    kinds = collections.defaultdict(list)
    for p in sorted(bank.items, key=lambda p: first[p["id"]]):
        if p["name"]: continue
        if track.get("role") == "fx" and track["kind"] == "drums":
            rows = [track["rows_"][track["voices"][n.get("x", 0)]["row"]]["name"] for n in p["notes"]]
            p["name"] = ", ".join(list(dict.fromkeys(rows))[:2]); continue
        kinds[where[p["id"]].most_common(1)[0][0]].append(p)
    for k, ps in kinds.items():
        for i, p in enumerate(ps): p["name"] = k if len(ps) == 1 else f"{k} {chr(65 + i)}" if i < 26 else f"{k} {i + 1}"


# ---------------------------------------------------------------- the whole project
def export(week):
    song = Song(week); ats, fx, stray = atoms(song); master = split_master(ats, fx)
    tracks, left = assign(ats, song, fx); out, patterns, allclips, log = [], [], [], []
    shared = collections.defaultdict(set)
    for t in tracks:
        for a in t["atoms"]:
            f = a["f"]
            while f is not None:
                if fx[f]["fx"] in NONLINEAR: shared[f].add(t["name"])
                f = fx[f]["up"]
    for names in {tuple(sorted(v)) for v in shared.values() if len(v) > 1}: log.append(f"a distorting effect is shared by {', '.join(names)}: each track gets its own copy")
    used_time = {}
    for t in tracks:
        t["kind"] = t.get("kind") or ("drums" if t.get("role") in ("drums", "perc", "fx") else "notes")
        us, index = units(t, fx, t["atoms"], song)
        notes = group(t, song)
        for h in notes: h["u"] = index[h["atoms"][0]["f"]] if h["atoms"][0]["f"] is not None else -1
        for h in notes:
            for a in h["atoms"][1:]:
                if (index[a["f"]] if a["f"] is not None else -1) != h["u"]: log.append(f"{t['name']}: a layer at beat {h['t']} runs through a different effect than its note")
        marks = lyrics(song, notes); t["voices"] = voices(t, notes); bank, clips = Bank(t), []
        mode = t.get("clips") or ("line" if any(h.get("line") for h in notes) and t.get("role") == "vocal" else "cluster" if t.get("role") in ("fx", "backing") else "bars")
        {"line": line_mode, "cluster": cluster_mode, "bars": bars_mode}[mode](t, notes, us, song, bank, clips)
        name_patterns(t, bank, clips, song)
        d = dict(id=t["id"], name=t["name"], role=t.get("role", "keys"), kind=t["kind"], color=t.get("color") or COLORS.get(t.get("role"), "#7f8fa6"), voices=t["voices"], fx=us)
        if t["kind"] == "drums": d["rows"] = [r["name"] for r in t["rows_"]]
        out.append(d); t["notes"] = notes
        patterns += [{k: v for k, v in p.items() if k not in ("vel", "uses")} for p in bank.items]; allclips += clips
        for la in (l for v in t["voices"] for l in v["layers"]): used_time[la["y"]] = 1
    smp = {}
    for a in ats:
        if a["y"][0] == "*": smp.setdefault(a["y"][1:], dict(path=a["path_"], dur=a["dur"], players=set()))["players"].add(a["sn"])
    scale = {y: INFO[y]["scale"] for y in {a["y"] for a in ats if a["y"][0] != "*"}}
    scale.update({"fx_" + u["fx"]: INFO["fx_" + u["fx"]]["scale"] for u in fx.values()})
    scale.update({p: INFO[p]["scale"] for s in smp.values() for p in s["players"]})
    ids = collections.Counter(c["id"] for c in allclips)
    for c in allclips:
        if ids[c["id"]] > 1: ids[c["id"]] -= 1; c["id"] += f"~{ids[c['id'].split('~')[0]]}"
    proj = dict(format=FORMAT, week=song.head["Week"].zfill(2), title=song.head["Title"], genre=song.head["Genre"], bpm=rnd(song.bpm), key=song.head["Key"], meter=song.head["Meter"],
                bar=rnd(song.bar), length=rnd(song.length), src=hashlib.sha1(song.code.encode()).hexdigest()[:10],
                sections=song.sections, master=[dict(fx=u["fx"], a=u["a"], kd=u["kd"]) for u in master],
                samples={k: dict(dur=rnd(v["dur"], 5), players=sorted(v["players"])) for k, v in sorted(smp.items())}, scale=scale,
                tracks=out, patterns=patterns, clips=sorted(allclips, key=lambda c: c["t"]))
    log += verify(proj, ats, tracks, song)
    if left: log.append(f"{len(left)} events matched no track rule (first: {left[0]['path']} {left[0]['y']} at beat {left[0]['t']})")
    if stray: log.append(f"{stray} control messages for unknown nodes")
    return proj, log, {k: v["path"] for k, v in smp.items()}


# ---------------------------------------------------------------- expand again and compare
def expand(proj):
    """what studio/src/compile.js plays, without effects: list of (track, beat, sound, note, amp, layer, note object)"""
    pats = {p["id"]: p for p in proj["patterns"]}; tr = {t["id"]: t for t in proj["tracks"]}; out = []
    for c in proj["clips"]:
        p = pats[c["p"]]; t = tr[p["track"]]; k = 0
        while k * p["len"] < c["len"] - 1e-6:
            for n in p["notes"]:
                at = k * p["len"] + n["t"]
                if at > c["len"] - 1e-6: continue
                v = t["voices"][n.get("x", 0)]
                for la in v["layers"]:
                    out.append((t["id"], c["t"] + at + la.get("dt", 0), la["y"], None if "m" == "" else n["n"] + la.get("dn", 0), la["amp"] * n.get("v", 1) * c.get("g", 1), la, n, v))
            k += 1
    return out


def verify(proj, ats, tracks, song):
    want = collections.defaultdict(list); got = collections.defaultdict(list); log = []
    owner = {id(a): t["id"] for t in tracks for a in t["atoms"]}
    for a in ats: want[(owner[id(a)], round(a["t"], 2), a["y"])].append(a)
    for e in expand(proj): got[(e[0], round(e[1], 2), e[2])].append(e)
    miss = sum(max(len(v) - len(got.get(k, [])), 0) for k, v in want.items()); more = sum(max(len(v) - len(want.get(k, [])), 0) for k, v in got.items())
    pit = lev = env = 0; worst = 0
    for k, w in want.items():
        g = got.get(k)
        if not g or len(g) != len(w): continue
        w = sorted(w, key=lambda a: (a["note"] or 0, a["rp"], a["a"].get("pan", 0), a["a"].get("amp", 1)))
        g = sorted(g, key=lambda e: ((e[3] if e[2][0] != "*" and e[2] not in NOISE else 0), _rate(e), e[5]["a"].get("pan", 0), e[4]))
        for a, e in zip(w, g):
            if a["note"] is not None and abs(a["note"] - e[3]) > 0.011: pit += 1
            r = e[4] / max(a["a"].get("amp", 1), 1e-9)
            if a["a"].get("amp", 1) > 0 and abs(math.log(max(r, 1e-9))) > 0.2: lev += 1; worst = max(worst, abs(20 * math.log10(max(r, 1e-9))))
            la, n, v = e[5], e[6], e[7]
            if la["m"] == "s":
                s = la["a"].get("sustain", 0) + n["l"] - v["len"]
                if abs(s - a["a"].get("sustain", 0)) > 0.01: env += 1
            elif la["m"] == "r":
                lead = v["layers"][0]["a"]; f = (n["l"] - lead.get("attack", 0) - lead.get("decay", 0)) / max(v["len"] - lead.get("attack", 0) - lead.get("decay", 0), 1e-9)
                if abs(la["a"].get("release", 1) * f - a["a"].get("release", 1)) > 0.012: env += 1
    if miss or more: log.append(f"MISMATCH: {miss} events missing, {more} extra after expanding the loops")
    if pit: log.append(f"MISMATCH: {pit} events at another pitch")
    if env: log.append(f"MISMATCH: {env} events with another length")
    if lev: log.append(f"MISMATCH: {lev} events differ by more than 20 % in level (worst {worst:.1f} dB)")
    return log


def _rate(e):
    if e[2][0] != "*": return 0
    r = e[5]["a"].get("rate", 1) * 2 ** ((e[6]["n"] - 60) / 12)
    return 12 * math.log2(abs(r))


# ---------------------------------------------------------------- output: one record per line, readable in a diff
def dump(proj, path):
    j = lambda x: json.dumps(x, ensure_ascii=False, separators=(",", ":"))
    head = {k: v for k, v in proj.items() if k not in ("sections", "tracks", "patterns", "clips", "scale", "samples")}
    parts = [f'"{k}":{j(v)}' for k, v in head.items()]
    for k in ("samples", "scale"): parts.append(f'"{k}":{{\n' + ",\n".join(f"{j(a)}:{j(b)}" for a, b in sorted(proj[k].items())) + "\n}")
    for k in ("sections", "tracks", "patterns", "clips"): parts.append(f'"{k}":[\n' + ",\n".join(map(j, proj[k])) + "\n]")
    os.makedirs(os.path.dirname(path), exist_ok=True)
    open(path, "w", encoding="utf-8").write("{" + ",\n".join(parts) + "}\n")


def report(proj):
    pats = {p["id"]: p for p in proj["patterns"]}
    print(f"{proj['title']}: {proj['length'] / proj['bar']:g} bars, {len(proj['tracks'])} tracks, {len(proj['patterns'])} loops, {len(proj['clips'])} blocks, {sum(len(p['notes']) for p in proj['patterns'])} notes")
    for t in proj["tracks"]:
        cs = [c for c in proj["clips"] if pats[c["p"]]["track"] == t["id"]]; ps = [p for p in proj["patterns"] if p["track"] == t["id"]]
        print(f"  {t['name']:22s} {t['kind']:5s} {len(ps):3d} loops {len(cs):3d} blocks {sum(len(p['notes']) for p in ps):4d} notes {len(t['voices']):3d} sounds {len(t['fx'])} fx" + (f"  rows: {', '.join(t['rows'])}" if t["kind"] == "drums" else ""))


if __name__ == "__main__":
    week = os.path.basename(os.path.normpath(sys.argv[1])) if len(sys.argv) > 1 else sys.exit(__doc__)
    proj, log, paths = export(week)
    out = sys.argv[sys.argv.index("--out") + 1] if "--out" in sys.argv else os.path.join(ROOT, "studio/songs", f"w{proj['week']}.json")
    dump(proj, out)
    if "--quiet" not in sys.argv: report(proj)
    for l in log: print("  !", l)
    print(f"  -> {os.path.relpath(out, ROOT)} ({os.path.getsize(out) // 1024} KB)" + ("" if any("MISMATCH" in l for l in log) else ", identical to the song when expanded"))
    sys.exit(1 if any("MISMATCH" in l for l in log) else 0)
