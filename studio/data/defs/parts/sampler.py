"""One recorded note of an instrument (a zone of `samples[key].zones`, each a buffer of its own: src/zones.js), at any pitch, held as long as wanted.
root: the note at which the recording has its own pitch (with cents), from / back: seconds of the loop (back <= from: none), at: seconds that are over already when a held note is joined late, fade: dB a second, from `wait` seconds on
(a plucked string goes on dying away while its loop runs), low: dB at which that ends, tone: the zone's own low-pass, in Hz, soft 0..1: a note played softer is darker, vib: cents of vibrato, after vib_in seconds."""
from voice import Voice

def sampler(name, channels, U, Builder):
    v = Voice(name, U, Builder, curve=-3, buf=0, root=60, loop_from=0, loop_to=0, at=0, fade=0, low=100, wait=0, tone=20000, soft=0, vib=0, vib_hz=5.2, vib_in=0.35, tune=0)
    with v:
        e = v.level(); buf = v.p("buf"); wave = U.SinOsc.kr(frequency=v.p("vib_hz")) * U.EnvGen.kr(envelope=__import__("supriya").Envelope(amplitudes=[0, 0, 1], durations=[v.p("vib_in"), 0.5], curves=[0, 0])) * v.p("vib") / 100
        ratio = (v.glide("note") - v.p("root") + v.p("tune") + wave).semitones_to_ratio(); sr = U.BufSampleRate.ir(buffer_id=buf); go = U.Impulse.kr(frequency=0)
        gone = v.p("at") * (v.p("note") - v.p("root")).semitones_to_ratio(); pos = gone * sr + U.Sweep.ar(trigger=go, rate=ratio * sr); a = v.p("loop_from") * sr; b = v.p("loop_to") * sr; n = (b - a).max(1)
        pos = U.Select.ar(selector=(b > a + 1) * (pos >= b), sources=[pos, a + (pos - a) % n]); x = U.BufRd.ar(channel_count=channels, buffer_id=buf, phase=pos, interpolation=4, loop=0); x = [x] if channels == 1 else [x[0], x[1]]
        t = v.p("at") + U.Sweep.ar(trigger=go, rate=1); e = e * (-((t - v.p("wait")).max(0) * v.p("fade")).min(v.p("low")) / 20 * 2.302585093).exponential(); hz = (v.p("tone") * 2 ** (-2.2 * v.p("soft"))).clip(200, 19000) * (v.dark() / 19000).min(1)
        done = [U.LPF.ar(source=y, frequency=hz.clip(30, 19000)) * e for y in x]; v.out(done[0], done[-1])
    return v.build()
