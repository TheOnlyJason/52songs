"""Time effects (src/times.js): what goes through a channel is kept for `memory` seconds and played again from another place, or at another level. It sits on a bus and puts its sound in the place of what was there.
Two readers, a and b, take turns: one plays a piece while the next piece is set in the other. A piece begins `when` seconds after t_start, lasts `dur`; how far back it reads goes from d0 to d1 (seconds), its level from g0 to g1,
each with a bow (dq, gq: 4 times how far the middle is off the straight line). The later of the two wins; it fades in just before its beginning, so that an attack at the beginning is whole. Reading 0 seconds back at level 1 is the sound itself, bit for bit."""

FADE, GUARD = 0.004, 0.003

def build(U, SynthDefBuilder, ParameterRate):
    piece = dict(when=-1, dur=1, d0=0, d1=0, dq=0, g0=1, g1=1, gq=0)
    with SynthDefBuilder(bus=0, **{f"{r}_{k}": v for r in "ab" for k, v in piece.items()}) as b:
        b.add_parameter(name="memory", value=1, rate=ParameterRate.SCALAR); b.add_parameter(name="t_start", value=0, rate=ParameterRate.TRIGGER); P = b._parameters; g = lambda n: P[n][0]
        rate = U.SampleRate.ir()   # (delay lines: the engine of the page has no buffers inside a synth)
        x = U.In.ar(bus=g("bus"), channel_count=2)
        now = U.Sweep.ar(trigger=g("t_start"), rate=rate)   # in samples: whole numbers, exact for six minutes
        def reader(r):
            k = lambda name: g(f"{r}_{name}"); t = now - (k("when") * rate).round(1); s = (t / (k("dur") * rate).max(1)).clip(0, 1); bow = s * (1 - s)
            back = (k("d0") + (k("d1") - k("d0")) * s + k("dq") * bow).clip(0, g("memory") - 0.01); level = k("g0") + (k("g1") - k("g0")) * s + k("gq") * bow
            y = [U.Select.ar(selector=back * rate > 1.5, sources=[c, U.DelayC.ar(source=c, maximum_delay_time=g("memory"), delay_time=back)]) for c in (x[0], x[1])]
            new = abs(U.HPZ1.kr(source=k("when"))) > 0   # the engine leads a control from its old value to the new one within a block: a reader that was just set waits for that long
            fade = U.Slew.ar(source=U.Select.ar(selector=new, sources=[((t + (FADE + GUARD) * rate) / (FADE * rate)).clip(0, 1), U.DC.ar(source=0)]), up=1 / FADE, down=1e9); return [c * level for c in y], fade
        (ya, fa), (yb, fb) = reader("a"), reader("b"); late = g("a_when") > g("b_when")
        U.ReplaceOut.ar(bus=g("bus"), source=[U.Select.ar(selector=late, sources=[p * (1 - fb) + q * fb, q * (1 - fa) + p * fa]) for p, q in zip(ya, yb)])
    return b.build(name="studio_time")
