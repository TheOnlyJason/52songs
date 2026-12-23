"""What the studio's own instruments share: parameters that glide, the level envelope of Sonic Pi's synths, balance, output.

A voice frees itself when its envelope has ended. attack, decay, sustain, release and everything that ends in _slide are beats in a project
(tools/studio_sounds.py lists them in `scale`); all other times belong to the sound, are seconds, and do not change with the tempo."""
from supriya import Envelope

BASE = dict(out_bus=0, note=60, note_slide=0, amp=1, amp_slide=0, pan=0, pan_slide=0, attack=0.002, decay=0, sustain=0, release=1, sustain_level=1, curve=-4, cutoff=130, cutoff_slide=0)


class Voice:
    """with Voice(...) as v: v.p('name') a parameter, v.glide('name') one that slides, v.hz the pitch, v.out(left, right)"""
    def __init__(self, name, U, Builder, **more): self.name, self.U = name, U; self.builder = Builder(**{**BASE, **more})
    def __enter__(self): self.builder.__enter__(); self.all = {**self.builder._parameters}; return self
    def __exit__(self, *a): return self.builder.__exit__(*a)
    def p(self, k): return self.all[k][0]
    def glide(self, k):
        """a straight line to every new value, as long as k_slide says; at once at the start"""
        U, x, t = self.U, self.p(k), self.p(k + "_slide")
        return U.EnvGen.kr(envelope=Envelope(amplitudes=[x, x], durations=[t], curves=[0]), gate=(abs(U.HPZ1.kr(source=x)) > 0) + U.Impulse.kr(frequency=0))
    def level(self, curve=None):
        """attack, decay, sustain, release as in Sonic Pi, the falling parts curved like a string or a drum that dies away"""
        c = self.p("curve") if curve is None else curve; s = self.p("sustain_level")
        return self.U.EnvGen.ar(envelope=Envelope(amplitudes=[0, 1, s, s, 0], durations=[self.p("attack"), self.p("decay"), self.p("sustain"), self.p("release")], curves=[0, c, 0, c]), done_action=2)
    def fall(self, seconds, to=0, curve=-5, start=1): return self.U.EnvGen.ar(envelope=Envelope(amplitudes=[start, to], durations=[seconds], curves=[curve]))
    def pitch(self): return self.glide("note").midi_to_hz()
    def lid(self, x, hz): return self.U.Select.ar(selector=self.p("cutoff") < 129, sources=[x, self.U.LPF.ar(source=self.U.LPF.ar(source=x, frequency=hz), frequency=hz)])
    def dark(self): return self.glide("cutoff").midi_to_hz().clip(30, 19000)
    def out(self, left, right):
        U = self.U; a = (self.glide("pan").clip(-1, 1) + 1) * 0.7853981634; g = self.glide("amp") * 2 ** 0.5
        U.Out.ar(bus=self.p("out_bus"), source=[left * g * a.cos(), right * g * a.sin()])
    def build(self): return self.builder.build(name=self.name)
