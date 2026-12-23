"""Hi-hats, cymbals, shakers, tambourines: six square waves that do not fit together (as in the old drum machines) and noise.
metal, noise: the two parts; low: low cut in Hz, high: high cut; ring: a resonance at ring_hz; grain: shaker-like rattling per second; width. note 60 = the usual tuning."""
from voice import Voice
F = [205.3, 304.4, 369.6, 522.7, 540, 800]

def build(U, Builder, Rate):
    with Voice("studio_metal", U, Builder, release=0.08, curve=-5, metal=0.6, noise=0.5, low=7000, high=16000, ring=0, ring_hz=9000, grain=0, width=0.3, tick=0.2) as v:
        e = v.level(); r = (v.glide("note") - 60).semitones_to_ratio(); sq = [U.Pulse.ar(frequency=f * r * 1.7, width=0.5) for f in F]; w = v.p("width"); mid = U.WhiteNoise.ar(); out = []; tick = U.HPF.ar(source=U.WhiteNoise.ar(), frequency=8000) * v.fall(0.004, curve=-2) * v.p("tick")
        rattle = U.Select.ar(selector=v.p("grain") > 0.5, sources=[U.DC.ar(source=1), U.Decay2.ar(source=U.Dust.ar(density=v.p("grain")), attack_time=0.0008, decay_time=0.006) * 2])
        for s in (-1, 1):
            m = sum(x * (1 + s * w * (0.6 if i % 2 else -0.6)) for i, x in enumerate(sq)) * 0.22; m = m + m * abs(m); n = mid * (1 - w * 0.6) + U.WhiteNoise.ar() * w * 0.8
            x = m * v.p("metal") + n * rattle * v.p("noise"); x = x + U.RHPF.ar(source=x, frequency=v.p("ring_hz"), reciprocal_of_q=0.1) * v.p("ring") * 0.2
            x = U.LPF.ar(source=U.HPF.ar(source=U.HPF.ar(source=x, frequency=(v.p("low") * r).clip(20, 16000)), frequency=(v.p("low") * r).clip(20, 16000)), frequency=v.p("high").min(19500)); out.append(v.lid((x + tick) * e, v.dark()))
        v.out(*out)
    return v.build()
