"""The studio's analogue synthesizer: basses, leads, pads, brass, plucks, synth strings.
Sources: saw (four, spread by `detune` cents and `width`), pulse (two, pw, pwm), tri, sub (a sine at the pitch itself, for the low end), noise; dn2: semitones of the second pair of saws.
Filter: cutoff (MIDI number) follows the key by `track`, opens by `env` semitones within fa seconds and closes within fd to fs of it; res 0..1. Vibrato: vib semitones after vib_delay seconds; drive; hp: low cut in Hz."""
from voice import Voice
from supriya import Envelope

def build(U, Builder, Rate):
    with Voice("studio_synth", U, Builder, cutoff=100, saw=1, pulse=0, tri=0, sub=0, noise=0, detune=8, dn2=0, width=0.6, pw=0.5, pwm=0, pwm_rate=0.7, env=0, fa=0.005, fd=0.3, fs=0, res=0.1, track=0.3, vib=0, vib_rate=5.2, vib_delay=0.25, drive=0, hp=20, bend=0, bend_time=0.05) as v:
        U_ = U; e = v.level(curve=v.p("curve")); n = v.glide("note")
        wob = U.SinOsc.kr(frequency=v.p("vib_rate")) * v.p("vib") * U.EnvGen.kr(envelope=Envelope(amplitudes=[0, 0, 1], durations=[v.p("vib_delay"), 0.35], curves=[0, 0]))
        slip = v.p("bend") * U.EnvGen.kr(envelope=Envelope(amplitudes=[1, 0], durations=[v.p("bend_time")], curves=[-3])); hz = (n + wob + slip).midi_to_hz()
        off = lambda c: (v.p("detune") * c / 100).semitones_to_ratio(); up = v.p("dn2").semitones_to_ratio(); w = v.p("width")
        saws = [U.Saw.ar(frequency=hz * off(-1)), U.Saw.ar(frequency=hz * off(0.37)), U.Saw.ar(frequency=hz * up * off(-0.42)), U.Saw.ar(frequency=hz * up * off(0.95))]; pans = [-1, 0.45, -0.45, 1]
        side = lambda s: sum(x * (1 + s * p * w) for x, p in zip(saws, pans)) * 0.3
        pwm = U.LFTri.kr(frequency=v.p("pwm_rate")) * v.p("pwm"); wide = lambda s: (v.p("pw") + s * pwm).clip(0.05, 0.95); pul = [U.Pulse.ar(frequency=hz * off(0.6), width=wide(1)), U.Pulse.ar(frequency=hz * off(-0.6), width=wide(-1))]; mid = (pul[0] + pul[1]) * 0.5; dif = (pul[0] - pul[1]) * 0.5 * w
        core = U.LFTri.ar(frequency=hz) * v.p("tri"); low = U.SinOsc.ar(frequency=hz, phase=3.14159265) * v.p("sub"); air = [U.PinkNoise.ar() * v.p("noise") for _ in "lr"]
        fe = U.EnvGen.kr(envelope=Envelope(amplitudes=[0, 1, v.p("fs")], durations=[v.p("fa"), v.p("fd")], curves=[0, -4]))
        cut = (v.glide("cutoff") + v.p("env") * fe + (n - 60) * v.p("track")).midi_to_hz().clip(40, 18000); rq = 1 - v.p("res").clip(0, 0.95) * 0.93; out = []
        for s, d, a in ((-1, -dif, air[0]), (1, dif, air[1])):
            x = side(s) * v.p("saw") + (mid + d) * v.p("pulse") * 0.6 + core + a
            x = U.LPF.ar(source=U.RLPF.ar(source=x, frequency=cut, reciprocal_of_q=rq), frequency=(cut * 1.3).clip(40, 19000)) + low
            g = 1 + v.p("drive") * 9; x = U.Select.ar(selector=v.p("drive") > 0.001, sources=[x, (x * g).tanh() / g ** 0.6]); out.append(U.HPF.ar(source=x, frequency=v.p("hp")) * e)
        v.out(*out)
    return v.build()
