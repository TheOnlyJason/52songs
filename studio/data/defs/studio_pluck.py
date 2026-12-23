"""sonic-pi-pluck, a plucked string, whose pitch can slide (note_slide, note_slide_shape, note_slide_curve). Without a slide it is the same sound."""

def build(U, SynthDefBuilder, ParameterRate):
    V = U.UGenVector if hasattr(U, "UGenVector") else __import__("supriya").ugens.core.UGenVector
    class Chain:
        def __init__(self, first, *parts): self.first, self.parts = first, parts
        def serialize(self, **k): return V(self.first, len(self.parts), -99, -99, *[x for p in self.parts for x in p])
    more = {f"{n}_slide{s}": v for n in ("amp", "pan", "note") for s, v in (("", 0), ("_shape", 1), ("_curve", 0))}
    with SynthDefBuilder(note=52, out_bus=0, amp=1, pan=0, attack=0, decay=0, sustain=0, release=1, attack_level=1, decay_level=-1, sustain_level=1, env_curve=1, noise_amp=0.8, max_delay_time=0.125, pluck_decay=30, coef=0.3, **more) as b:
        P = b._parameters; g = lambda n: P[n][0]
        def slide(n):
            moved = U.Impulse.kr(frequency=0) + (abs(U.HPZ1.kr(source=g(n))) > 0) + (abs(U.HPZ1.kr(source=g(f"{n}_slide"))) > 0)
            return U.EnvGen.kr(gate=moved, envelope=Chain(g(n), (g(n), g(f"{n}_slide"), g(f"{n}_slide_shape"), g(f"{n}_slide_curve"))))
        x = 0.8 * U.Pluck.ar(source=g("noise_amp") * U.PinkNoise.ar(), trigger=1, maximum_delay_time=g("max_delay_time"), delay_time=1 / slide("note").midi_to_hz(), decay_time=g("pluck_decay"), coefficient=g("coef"))
        mid = U.Select.kr(selector=g("decay_level") < 0, sources=[g("decay_level"), g("sustain_level")]); s = g("env_curve")
        env = U.EnvGen.kr(done_action=2, envelope=Chain(0, (g("attack_level"), g("attack"), s, 0), (mid, g("decay"), s, 0), (g("sustain_level"), g("sustain"), s, 0), (0, g("release"), s, 0)))
        U.Out.ar(bus=g("out_bus"), source=U.Pan2.ar(source=x * env, position=slide("pan"), level=slide("amp")))
    return b.build(name="studio_pluck")
