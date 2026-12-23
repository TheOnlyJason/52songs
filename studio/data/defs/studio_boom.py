"""808s, kicks, toms, congas, sub basses: a sine that falls into its pitch, with a click, warmth and drive.
drop: semitones it starts above its pitch, drop_time: seconds until it is there (nearly; the fall is curved), click: a short knock of click_hz, tri/second: more harmonics, so that small speakers have something,
drive 0..1: saturation, which also holds the level longer; tail_dark: how much darker it is at its end."""
from voice import Voice

def build(U, Builder, Rate):
    with Voice("studio_boom", U, Builder, drop=24, drop_time=0.06, click=0.2, click_hz=2500, click_time=0.012, tri=0, second=0, drive=0, tone=0) as v:
        e = v.level(); d = v.fall(v.p("drop_time"), curve=-6); hz = v.pitch() * (v.p("drop") * d).semitones_to_ratio(); ph = U.Phasor.ar(rate=hz / U.SampleRate.ir(), start=0, stop=1) * 6.283185307
        x = ph.sin() + (ph * 2).sin() * v.p("second") + ((ph * 3).sin() / 9 - (ph * 5).sin() / 25 + (ph * 7).sin() / 49) * v.p("tri") * -3
        g = 1 + v.p("drive") * 9; x = x * e; x = U.Select.ar(selector=v.p("drive") > 0.001, sources=[x, (x * g).tanh() / g ** 0.35])
        x = v.lid(x, v.dark()); k = v.fall(v.p("click_time"), curve=-4); knock = U.RLPF.ar(source=U.WhiteNoise.ar(), frequency=v.p("click_hz"), reciprocal_of_q=0.7) * k * v.p("click")
        x = x + knock; v.out(x, x)
    return v.build()
