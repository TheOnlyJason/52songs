"""Snares, claps, rims, snaps: a drum skin (two sines that fall into their pitch) and noise with a colour and a length of its own.
body, ratio (second mode), body_time; noise, noise_time, low / high: the noise band in Hz; claps 0..1: the noise comes in a few quick bursts first, gap seconds apart; crack: the very first moment; width."""
from voice import Voice
from supriya import Envelope

def build(U, Builder, Rate):
    with Voice("studio_snap", U, Builder, note=55, release=0.5, curve=-3, body=0.6, ratio=1.6, body_time=0.12, drop=7, drop_time=0.02, noise=0.7, noise_time=0.18, low=900, high=9000, claps=0, gap=0.011, crack=0.2, width=0.5, drive=0) as v:
        e = v.level(); hz = v.pitch() * (v.p("drop") * v.fall(v.p("drop_time"), curve=-5)).semitones_to_ratio(); b = v.fall(v.p("body_time"), curve=-4); skin = (U.SinOsc.ar(frequency=hz) + U.SinOsc.ar(frequency=hz * v.p("ratio")) * 0.55) * b * v.p("body") * 0.7
        gap = v.p("gap"); one = v.fall(v.p("noise_time"), curve=-5); many = U.EnvGen.ar(envelope=Envelope(amplitudes=[0, 0.8, 0.12, 0.9, 0.12, 0.85, 0.12, 1, 0], durations=[0.001, gap, 0.001, gap * 0.93, 0.001, gap * 1.12, 0.001, v.p("noise_time")], curves=[0, -3, 0, -3, 0, -3, 0, -5]))
        shape = U.Select.ar(selector=v.p("claps") > 0.5, sources=[one, many]); w = v.p("width"); mid = U.WhiteNoise.ar(); out = []; crack = U.HPF.ar(source=U.WhiteNoise.ar(), frequency=3000) * v.fall(0.004, curve=-2) * v.p("crack")
        for _ in "lr":
            n = mid * (1 - w * 0.6) + U.WhiteNoise.ar() * w * 0.8; n = U.LPF.ar(source=U.HPF.ar(source=U.HPF.ar(source=n, frequency=v.p("low")), frequency=v.p("low")), frequency=v.p("high").min(19000)) * shape * v.p("noise")
            x = skin + n + crack; g = 1 + v.p("drive") * 7; x = U.Select.ar(selector=v.p("drive") > 0.001, sources=[x, (x * g).tanh() / g ** 0.5]); out.append(v.lid(x * e, v.dark()))
        v.out(*out)
    return v.build()
