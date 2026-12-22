#!/usr/bin/env python3
"""Offline render of a song from its event trace:   nrt.py TRACE.json OUT.wav [VOX.wav]
Rebuilds the audio engine session that Sonic Pi 3.2.2 runs for the song (groups, busses, effect chains, notes,
controls, mixers) as a timed OSC command file and has scsynth render it in non-real-time mode, in seconds.
VOX.wav gets the vocal-guide threads only. The trace comes from the fast dry run; tools/sp52_patch.rb writes it
and describes its format. Used by tools/render.rb --fast.
Prints what the engine complained about, nothing if all went well.
Exit code: 0 ok, 3 no usable audio (scsynth failed, or the song needs a live engine)."""
import collections, itertools, json, os, re, struct, subprocess, sys

SHARE = "/usr/share/sonic-pi"
DEFAULTS = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "synth_defaults.json")))
RATE = 44100
AHEAD = 0.5                    # s: Sonic Pi schedules every sound this long after the virtual time of its thread
MIX, JOB = 2, 4                # stereo busses: 0 output file, 2 input of the main mixer, 4 the song, 6... one per effect
ROOT = 1                       # group that holds everything the song plays
HEAD, TAIL = 0, 1              # where /g_new and /s_new put a node in its group
# these read the sound card, or write to it or to a file: nothing an offline render could reproduce
LIVE_ONLY = {"sonic-pi-sound_in", "sonic-pi-sound_in_stereo", "sonic-pi-fx_record", "sonic-pi-fx_sound_out",
             "sonic-pi-fx_sound_out_stereo", "sonic-pi-fx_scope_out"}


class LiveOnly(Exception):
    pass


def osc(addr, *args):
    pad = lambda b: b + b"\0" * (4 - len(b) % 4)
    tags, data = ",", b""
    for a in args:
        if isinstance(a, str): tags += "s"; data += pad(a.encode())
        elif isinstance(a, int): tags += "i"; data += struct.pack(">i", a)
        else: tags += "f"; data += struct.pack(">f", a)
    return pad(addr.encode()) + pad(tags.encode()) + data


def controls(args, **more):
    """synth arguments as OSC name/value pairs; like Sonic Pi, everything goes out as a float"""
    return [x for k, v in {**args, **more}.items() if isinstance(v, (int, float)) for x in (k, float(v))]


def lifetime(e):
    """seconds until the node of a synth or sample event frees itself (as its synth definition does it)"""
    a = e["a"]
    if e["k"] == "s":
        d = DEFAULTS.get(e["synth"], {})
        # the bells end by silence detection, which takes 0.1 s
        return sum(a.get(k, d.get(k, 0)) for k in ("attack", "decay", "sustain", "release")) + 0.1 * ("bell" in e["synth"])
    played = e["dur"] * abs(a.get("finish", 1) - a.get("start", 0)) / abs(a.get("rate", 1))
    if a.get("sustain", -1) != -1: played = min(played, sum(a.get(k, 0) for k in ("attack", "decay", "sustain", "release")))
    return played + 0.03


def score(trace, vox=False, at_least=0.0):
    """trace events -> (OSC command file, number of bus channels, seconds of audio). Times in the file are the
    wall clock of a live run, so what a thread plays at its virtual time t stands at t + AHEAD."""
    for e in trace:
        what = (e["x"] if e["k"] == "u" else e["def"][9:] if e.get("def") in LIVE_ONLY else
                "a recorded buffer" if e["k"] == "p" and not os.path.exists(e["path"]) else None)
        if what: raise LiveOnly(f"the song uses {what} at {e['t']:.1f} s, which only works in a live engine: render it without --fast")
    kinds = collections.Counter(e["k"] for e in trace)
    names = [e["name"] for e in trace if e["k"] == "th" and e["name"]]
    if len(names) > len(set(names)):                    # live, the name is taken until the first thread's last sound ends
        raise LiveOnly("the song uses a thread name twice, so whether the second thread plays depends on the live engine: "
                       "drop the name or render it without --fast")
    if kinds["th"] != kinds["te"] or kinds["fx"] != kinds["fn"]:    # threads that never ran, effects that got no node
        raise LiveOnly("parts of the song were skipped when it ran fast-forwarded (hundreds of effects open at once?): "
                       "render it without --fast")
    audible = lambda e: e["node"] is not None and e["a"].get("on", 1) and (e.get("v") or not vox)
    trace = [e for e in trace if e["k"] not in ("s", "p") or audible(e)]
    fx = {e["id"]: dict(e) for e in trace if e["k"] == "fn"}
    used = set()                                        # effects with a sound somewhere inside; the others stay silent
    for e in trace:
        f = e["f"] if e["k"] in ("s", "p") else None
        while f is not None and f not in used: used.add(f); f = fx[f]["f"]

    msgs, ids, busses = [], itertools.count(ROOT + 1), itertools.count(JOB + 2, 2)
    def at(t, *msg): msgs.append((max(t, 0.0), len(msgs), osc(*msg)))
    def node(t, name, group, args, **more):
        n = next(ids); at(t, "/s_new", name, n, TAIL, group, *controls(args, **more)); return n

    bufs = {f"{SHARE}/buffers/rand-stream.wav": 0}      # the random stream of slicer, panslicer and wobble
    for e in trace:
        if e["k"] == "p": bufs.setdefault(e["path"], len(bufs))
    at(0, "/d_loadDir", f"{SHARE}/synthdefs/compiled")
    for path, n in bufs.items(): at(0, "/b_allocRead", n, path, 0, 0)
    at(0, "/g_new", ROOT, HEAD, 0)
    node(0, "sonic-pi-basic_mixer", 0, {}, in_bus=JOB, out_bus=MIX, amp=0.3, amp_slide=0.1)
    node(0, "sonic-pi-mixer", 0, {}, in_bus=MIX)

    # What a sound or effect plays into: an effect, or the top level. start: when that exists, so nothing inside comes
    # earlier; end: when everything inside has ended.
    top = dict(synths=ROOT, bus=JOB, start=0.0, end=0.0)
    parent = lambda e: top if e["f"] is None else fx[e["f"]]
    nodes = {}                                          # node in the trace -> nodes in the score
    for e in trace:
        k, a = e["k"], dict(e.get("a") or {})
        if k == "fn" and e["id"] in used:
            x, out = fx[e["id"]], parent(e)
            x["start"] = x["end"] = max(e["t"], out["start"])
            x["group"], x["synths"], x["bus"] = next(ids), next(ids), next(busses)
            at(x["start"], "/g_new", x["group"], TAIL, out["synths"], x["synths"], HEAD, x["group"])
            t = x["start"] if e["now"] else max(e["t"] + AHEAD - e["early"], x["start"])
            nodes[e["node"]] = [node(t, e["def"], x["group"], a, in_bus=x["bus"], out_bus=out["bus"], rand_buf=0)]
        elif k in ("s", "p"):
            out = parent(e); t = max(e["t"] + AHEAD, out["start"])
            each = [{}]
            if k == "p": each = [dict(buf=bufs[e["path"]])]
            elif e.get("chord"):                        # one synth per note (null: a rest), sharing the level
                each = [dict(note=n) for n in a["note"] if n is not None]; a["amp"] = a.get("amp", 1.0) / len(a["note"])
            nodes[e["node"]] = [node(t, e["def"], out["synths"], a, out_bus=out["bus"], **own) for own in each]
            out["end"] = max(out["end"], t + lifetime(e))
        elif k == "c" and e["node"] in nodes:
            to = nodes[e["node"]]; notes = a.get("notes")
            if notes and "amp" in a: a["amp"] /= len(to)
            for i, n in enumerate(to):                  # notes: a chord moves on to other notes
                at(e["t"] + AHEAD + e["d"], "/n_set", n, *controls(a, **(dict(note=notes[i % len(notes)]) if notes else {})))
        elif k == "k" and e["node"] in nodes:
            for n in nodes[e["node"]]: at(e["t"] + AHEAD + e["d"], "/n_free", n)
        elif k in ("fe", "te"):                         # an effect outlives its block and the threads started in it
            x = fx.get(e["id"] if k == "fe" else e["f"])
            if x and "end" in x: x["end"] = max(x["end"], e["t"])
    for i in sorted(used, reverse=True):                # inner effects (higher ids) first: they hold up the outer ones
        x = fx[i]; end = x["end"] + x["kd"]
        at(end, "/n_free", x["group"])
        parent(x)["end"] = max(parent(x)["end"], end)
    length = max(top["end"] + 0.5, at_least)
    at(length, "/c_set", 0, 0.0)                        # the render stops at the last command

    data = bytearray()
    for t, _, m in sorted(msgs):
        bundle = b"#bundle\0" + struct.pack(">Qi", round(t * 2 ** 32), len(m)) + m
        data += struct.pack(">i", len(bundle)) + bundle
    return bytes(data), next(busses), length


def render(trace, wav, vox_wav=None):
    """Writes the audio (both files at the same time, equally long). Returns what the engine complained about in the
    first one; raises RuntimeError if a recording is missing or incomplete."""
    jobs, length = [], 0.0
    for out in filter(None, (wav, vox_wav)):
        data, busses, length = score(trace, out is vox_wav, length)
        with open(out + ".osc", "wb") as f: f.write(data)
        # the limits of Sonic Pi's own server, except that busses are not reused here, so a song may need more of them
        cmd = ["scsynth", "-N", out + ".osc", "_", out, str(RATE), "WAV", "int16", "-i", "0", "-o", "2", "-D", "0", "-R", "0",
               "-a", str(max(busses, 1024)), "-b", "4096", "-m", "131072"]
        jobs.append((out, subprocess.Popen(cmd, stdout=open(out + ".log", "w"), stderr=subprocess.STDOUT)))
    logs = []
    for out, p in jobs:
        p.wait()
        with open(out + ".log", errors="replace") as f: lines = f.read().splitlines()
        os.remove(out + ".osc"); os.remove(out + ".log")
        # a control or kill that arrives after the end of its node does nothing in a live engine either
        logs.append([l for l in lines if l.strip() and not
                     re.match(r"nextOSCPacket|start time|Found \d+ LADSPA|FAILURE IN SERVER /n_(set|free) Node", l)])
    for (out, p), log in zip(jobs, logs):
        if p.returncode or not os.path.exists(out) or os.path.getsize(out) < (length - 1) * RATE * 4:
            raise RuntimeError(f"scsynth failed (exit {p.returncode}): " + " / ".join(log[-5:]))
    return logs[0]


if __name__ == "__main__":
    try:
        log = render(json.load(open(sys.argv[1])), *sys.argv[2:4])
    except (LiveOnly, RuntimeError) as e:
        print(e); sys.exit(3)
    for l, n in collections.Counter(re.sub(r"\d+", "N", l) for l in log).items(): print(f"{n}x {l}")
