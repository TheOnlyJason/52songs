"""Plays a sample whose pitch can slide: `note` = semitones above its own pitch, with note_slide, note_slide_shape and note_slide_curve as in Sonic Pi's synths (its own players fix
the speed when a sound starts). The other arguments are those of sonic-pi-mono_player that the studio uses. The sustain has to be given: only src/compile.js knows how long a gliding sample lasts."""
SLIDES = ("amp", "pan", "lpf", "hpf", "note")

def player(channels):
    def build(U, SynthDefBuilder, ParameterRate):
        V = U.UGenVector if hasattr(U, "UGenVector") else __import__("supriya").ugens.core.UGenVector
        class Chain:   # an envelope whose shapes are arguments, too
            def __init__(self, first, *parts): self.first, self.parts = first, parts
            def serialize(self, **k): return V(self.first, len(self.parts), -99, -99, *[x for p in self.parts for x in p])
        more = {f"{n}_slide{s}": v for n in SLIDES for s, v in (("", 0), ("_shape", 1), ("_curve", 0))}
        with SynthDefBuilder(buf=0, out_bus=0, amp=1, pan=0, note=0, lpf=-1, hpf=-1, rate=1, start=0, finish=1, attack=0, decay=0, sustain=1, release=0, attack_level=1, decay_level=-1, sustain_level=1, env_curve=1, **more) as b:
            P = b._parameters; g = lambda n: P[n][0]
            def slide(n):   # from where it is to the new value, every time the value or the time changes
                moved = U.Impulse.kr(frequency=0) + (abs(U.HPZ1.kr(source=g(n))) > 0) + (abs(U.HPZ1.kr(source=g(f"{n}_slide"))) > 0)
                return U.EnvGen.kr(gate=moved, envelope=Chain(g(n), (g(n), g(f"{n}_slide"), g(f"{n}_slide_shape"), g(f"{n}_slide_curve"))))
            frames = U.BufFrames.ir(buffer_id=g("buf")); first = U.Select.kr(selector=g("rate") < 0, sources=[g("start"), g("finish")]) * (frames - 1)
            x = U.PlayBuf.ar(buffer_id=g("buf"), channel_count=channels, rate=g("rate") * U.BufRateScale.kr(buffer_id=g("buf")) * slide("note").semitones_to_ratio(), start_position=first, loop=0)
            ch = [x] if channels == 1 else [x[0], x[1]]
            lp, hp = slide("lpf"), slide("hpf"); ch = [U.Select.ar(selector=g("lpf") > 0, sources=[c, U.LPF.ar(source=c, frequency=lp.midi_to_hz())]) for c in ch]; ch = [U.Select.ar(selector=g("hpf") > 0, sources=[c, U.HPF.ar(source=c, frequency=hp.midi_to_hz())]) for c in ch]
            mid = U.Select.kr(selector=g("decay_level") < 0, sources=[g("decay_level"), g("sustain_level")]); s = g("env_curve")
            env = U.EnvGen.kr(done_action=2, envelope=Chain(0, (g("attack_level"), g("attack"), s, 0), (mid, g("decay"), s, 0), (g("sustain_level"), g("sustain"), s, 0), (0, g("release"), s, 0)))
            ch = [c * env for c in ch]; amp, pan = slide("amp"), slide("pan")
            U.Out.ar(bus=g("out_bus"), source=U.Pan2.ar(source=ch[0], position=pan, level=amp) if channels == 1 else U.Balance2.ar(left=ch[0], right=ch[1], position=pan, level=amp))
        return b.build(name=f"studio_glide_{'mono' if channels == 1 else 'stereo'}")
    return build

build = player(1)
