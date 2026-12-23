"""An organ with nine drawbars (b1..b9, 0..1: 16', 5 1/3', 8', 4', 2 2/3', 2', 1 3/5', 1 1/3', 1'), key click, percussion, a rotating speaker (turn: how strong, turn_rate: slow 0.8, fast 6.5) and drive."""
from voice import Voice
RATIOS = [0.5, 1.4983, 1, 2, 2.9966, 4, 5.0397, 5.9932, 8]

def build(U, Builder, Rate):
    with Voice("studio_organ", U, Builder, attack=0.006, release=0.05, curve=-2, b1=0.8, b2=0.6, b3=1, b4=0.3, b5=0, b6=0, b7=0, b8=0, b9=0, perc=0, click=0.05, turn=0.4, turn_rate=6.4, drive=0.1) as v:
        e = v.level(); lfo = U.SinOsc.kr(frequency=v.p("turn_rate")) * v.p("turn"); hz = v.pitch() * (lfo * 0.09).semitones_to_ratio(); keep = U.SampleRate.ir() * 0.45; bars = 0
        for i, r in enumerate(RATIOS): bars = bars + U.SinOsc.ar(frequency=(hz * r).min(keep)) * v.p(f"b{i + 1}") * (hz * r < 12000)
        x = bars * 0.35 + U.SinOsc.ar(frequency=hz * 3) * v.fall(0.25) * v.p("perc") + U.HPF.ar(source=U.WhiteNoise.ar(), frequency=1500) * v.fall(0.008) * v.p("click"); g = 1 + v.p("drive") * 5; x = (x * g).tanh() / g ** 0.7
        x = v.lid(x, v.dark()) * e; side = U.SinOsc.kr(frequency=v.p("turn_rate"), phase=1.57) * v.p("turn") * 0.5; v.out(x * (1 + side), x * (1 - side))
    return v.build()
