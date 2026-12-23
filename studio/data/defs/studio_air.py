"""Things between the notes: risers, drops, whooshes, wind, rain, vinyl crackle, drones. Noise, saws and a sine through a band that moves from cut0 to cut1 (MIDI numbers) while the whole thing moves by `sweep` semitones, over the length of the sound.
bend: how the movement is spread (0 even, 4 late, -4 early); q: how narrow the band is (1 wide, 0.1 whistling); dust: crackles per second; gate / gate1: a tremolo in Hz at the start and at the end; hp: low cut."""
from voice import Voice
from supriya import Envelope

def build(U, Builder, Rate):
    with Voice("studio_air", U, Builder, noise=1, saw=0, sine=0, sweep=0, cut0=70, cut1=110, bend=0, q=0.7, dust=0, dust_hz=3000, gate=0, gate1=0, width=0.8, hp=40, wander=0) as v:
        e = v.level(); span = v.p("attack") + v.p("decay") + v.p("sustain") + v.p("release"); way = U.EnvGen.kr(envelope=Envelope(amplitudes=[0, 1], durations=[span], curves=[v.p("bend")])); hz = v.pitch() * (v.p("sweep") * way).semitones_to_ratio(); w = v.p("width"); mid = U.WhiteNoise.ar(); out = []
        gate = U.Select.kr(selector=v.p("gate") > 0.01, sources=[1, (U.SinOsc.kr(frequency=v.p("gate") + (v.p("gate1") - v.p("gate")) * way) * 0.5 + 0.5)])
        for s in (-1, 1):
            c = (v.p("cut0") + (v.p("cut1") - v.p("cut0")) * way + U.LFNoise2.kr(frequency=0.4) * v.p("wander")).midi_to_hz().clip(30, 18000); n = mid * (1 - w * 0.7) + U.WhiteNoise.ar() * w * 0.8
            x = n * v.p("noise") + (U.Saw.ar(frequency=hz * (1 + s * 0.004)) + U.Saw.ar(frequency=hz * (1 - s * 0.003))) * 0.4 * v.p("saw"); x = U.LPF.ar(source=U.RLPF.ar(source=x, frequency=c, reciprocal_of_q=v.p("q").clip(0.05, 1.4)), frequency=(c * 1.6).clip(30, 19000))
            x = x + U.SinOsc.ar(frequency=hz * (1 + s * 0.0015)) * v.p("sine") + U.RLPF.ar(source=U.Dust.ar(density=v.p("dust")), frequency=v.p("dust_hz"), reciprocal_of_q=0.5) * (v.p("dust") > 0) * 3; out.append(v.lid(U.HPF.ar(source=x, frequency=v.p("hp")) * gate * e, v.dark()))
        v.out(*out)
    return v.build()
