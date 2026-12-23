#!/usr/bin/env python3
"""The sound library of the studio: writes studio/src/sounds/library.json (committed) from the table below.

    python3 tools/studio_sounds.py

Starter version with a few dozen sounds made of Sonic Pi's synths and samples, levels by hand and nothing measured (`f` is missing).
studio/PLAN.md, "Sound Finder", says what the library is to become. Format of a sound: there, "The sound library".
"""
import json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INFO = json.load(open(os.path.join(ROOT, "studio/data/synthinfo.json")))
LENGTH = {m[1]: float(m[2]) for m in re.finditer(r"^\| (\w+) \| ([\d.]+) \|", open(os.path.join(ROOT, "docs/samples.md")).read(), re.M)}
L = lambda y, m, amp, a, **k: dict(y=y, m=m, amp=amp, a=a, **k)   # one layer: synth or *sample, how it follows the note's length (s stretch, r scale, x not at all), level, arguments
hit = lambda name, amp, p="basic_stereo_player", **a: [L("*" + name, "x", amp, a, p=p)]
S = [   # id, name, kind, tags, length in beats the voice was written for, layers
    ("808-deep", "Deep 808", "808", "sub long round trap dark", 2, [L("beep", "r", 1.0, dict(attack=.004, release=2)), L("tri", "x", .35, dict(attack=.002, release=.12, cutoff=90), dn=12)]),
    ("808-dirty", "Dirty 808", "808", "sub long distorted trap loud", 2, [L("beep", "r", .8, dict(attack=.004, release=2)), L("pulse", "r", .22, dict(attack=.004, release=1.4, cutoff=70)), L("tri", "x", .4, dict(attack=.002, release=.1, cutoff=100), dn=12)]),
    ("sub-round", "Round sub", "sub", "sine soft low held", 1, [L("beep", "s", .9, dict(attack=.02, sustain=.85, release=.13))]),
    ("bass-saw", "Saw bass", "bass", "bright rock synth", 1, [L("saw", "s", .5, dict(attack=.005, sustain=.8, release=.15, cutoff=92)), L("tri", "s", .8, dict(attack=.005, sustain=.8, release=.15))]),
    ("bass-rubber", "Rubber bass", "bass", "funk short warm fm", .5, [L("fm", "s", .7, dict(attack=.003, sustain=.32, release=.15, divisor=1, depth=1.2, cutoff=95)), L("beep", "s", .5, dict(attack=.003, sustain=.32, release=.15))]),
    ("piano-soft", "Soft piano", "piano", "acoustic warm ballad", 1, [L("piano", "r", 1.1, dict(vel=.35, hard=.25, release=1.4))]),
    ("piano-bright", "Bright piano", "piano", "acoustic pop clear", 1, [L("piano", "r", 1.0, dict(vel=.8, hard=.6, release=1.2))]),
    ("keys-electric", "Electric keys", "keys", "warm soft rnb fm lofi", 1, [L("fm", "r", .55, dict(attack=.005, release=1.4, divisor=1, depth=.7, cutoff=100)), L("beep", "r", .3, dict(attack=.005, release=1.4), dn=12)]),
    ("organ-soft", "Soft organ", "keys", "held warm church", 1, [L("beep", "s", .4, dict(attack=.02, sustain=.85, release=.12)), L("beep", "s", .2, dict(attack=.02, sustain=.85, release=.12), dn=12), L("beep", "s", .1, dict(attack=.02, sustain=.85, release=.12), dn=19)]),
    ("pad-warm", "Warm pad", "pad", "soft wide slow", 4, [L("saw", "s", .16, dict(attack=.6, sustain=3, release=1.2, cutoff=82, pan=-.4)), L("saw", "s", .16, dict(attack=.6, sustain=3, release=1.2, cutoff=82, pan=.4), dn=.08)]),
    ("pad-glass", "Glass pad", "pad", "airy high thin", 4, [L("hollow", "s", 1.4, dict(attack=.5, sustain=3, release=1, cutoff=104))]),
    ("strings-synth", "Synth strings", "strings", "wide bright chorus", 2, [L("supersaw", "s", .28, dict(attack=.18, sustain=1.6, release=.5, cutoff=104))]),
    ("pluck-string", "Plucked string", "pluck", "guitar harp short", .5, [L("pluck", "r", 1.3, dict(release=1.2, coef=.25))]),
    ("bell-pretty", "Music box", "bell", "sweet high lullaby", 1, [L("pretty_bell", "r", .45, dict(release=1.6)), L("pretty_bell", "r", .2, dict(release=.6), dn=12)]),
    ("lead-saw", "Saw lead", "lead", "bright wide pop", .5, [L("dsaw", "s", .42, dict(attack=.01, sustain=.4, release=.1, cutoff=112, detune=.12))]),
    ("lead-square", "Square lead", "lead", "retro game hollow", .5, [L("pulse", "s", .4, dict(attack=.005, sustain=.42, release=.08, cutoff=108, pulse_width=.35))]),
    ("lead-voice", "Singing lead", "lead", "vocal soft vibrato", 1, [L("blade", "s", .7, dict(attack=.04, sustain=.8, release=.18, cutoff=104, vibrato_delay=.3))]),
    ("kick-tight", "Tight kick", "kick", "pop rock short acoustic", .25, hit("drum_heavy_kick", 1.4, "basic_mono_player")),
    ("kick-house", "House kick", "kick", "dance punchy", .25, hit("bd_haus", .8, "basic_mono_player")),
    ("kick-boom", "Boom kick", "kick", "deep long trap 808", .5, hit("bd_boom", .8)),
    ("kick-soft", "Soft kick", "kick", "round gentle", .25, hit("drum_bass_soft", 1.4, "basic_mono_player")),
    ("snare-tight", "Tight snare", "snare", "acoustic pop rock", .25, hit("drum_snare_hard", .8, "basic_mono_player")),
    ("snare-fat", "Fat snare", "snare", "noisy trap loud", .25, hit("sn_dub", .7)),
    ("clap-snap", "Finger snap", "clap", "rnb short dry", .25, hit("perc_snap", .8)),
    ("clap-noise", "Clap", "clap", "house trap wide", .25, [L("bnoise", "x", .5, dict(attack=.001, release=.015, cutoff=115)), L("bnoise", "x", .9, dict(attack=.001, release=.16, cutoff=112), dt=.03)]),
    ("hat-closed", "Closed hat", "hat", "acoustic short bright", .125, hit("drum_cymbal_closed", .6, "basic_mono_player")),
    ("hat-tick", "Tick hat", "hat", "tiny trap dry", .125, [L("cnoise", "x", .28, dict(attack=.001, release=.05, cutoff=130)), L("pnoise", "x", .1, dict(attack=.001, release=.03, cutoff=130))]),
    ("hat-open", "Open hat", "open hat", "acoustic long bright", .5, hit("drum_cymbal_open", .45, "basic_mono_player")),
    ("shaker-soft", "Shaker", "shaker", "soft air groove", .125, [L("cnoise", "x", .3, dict(attack=.02, release=.08, cutoff=120, pan=.2))]),
    ("rim-click", "Rim click", "rim", "wood dry small", .125, hit("elec_tick", 1.4)),
    ("tom-low", "Low tom", "tom", "acoustic fill", .5, hit("drum_tom_lo_hard", .7, "basic_mono_player")),
    ("cymbal-crash", "Crash", "cymbal", "acoustic accent long", 1, hit("drum_cymbal_hard", .5, "basic_mono_player")),
]


def main():
    scale, samples, out = {}, {}, []
    for id, name, kind, tags, length, layers in S:
        for la in layers:
            key = la["p"] if la["y"][0] == "*" else la["y"]; scale[key] = INFO[key]["scale"]
            if la["y"][0] == "*": s = samples.setdefault(la["y"][1:], dict(dur=LENGTH[la["y"][1:]], players=[])); s["players"] = sorted({*s["players"], la["p"]})
        out.append(dict(id=id, name=name, kind=kind, tags=tags.split(), voice=dict(len=length, layers=layers)))
    rows = ",\n  ".join(json.dumps(s, separators=(", ", ": ")) for s in out); path = os.path.join(ROOT, "studio/src/sounds/library.json")
    open(path, "w").write('{"v": 1,\n "scale": %s,\n "samples": %s,\n "sounds": [\n  %s\n ]}\n' % (json.dumps(scale), json.dumps(samples), rows)); print(f"{len(out)} sounds, {len(scale)} synths, {len(samples)} samples, {os.path.getsize(path) / 1e3:.0f} KB")


if __name__ == "__main__": main()
