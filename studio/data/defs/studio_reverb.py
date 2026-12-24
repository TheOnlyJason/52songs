"""Reverb for a mixer channel: the sound itself stays as it is, the room is added. size 0 to 1 (half a second to six), dark 0 to 1, pre: seconds before the room answers."""

def build(U, SynthDefBuilder, ParameterRate):
    with SynthDefBuilder(in_bus=0, out_bus=0, mix=0.3, size=0.5, dark=0.4, pre=0.015, dry=1) as b:
        P = {n: v[0] for n, v in b._parameters.items()}; k = lambda n, lag=0.05: U.Lag.kr(source=P[n], lag_time=lag); x = U.In.ar(bus=P["in_bus"], channel_count=2); mix = k("mix")
        size = k("size", 0.2).clip(0, 1); last = 0.5 * 12 ** size; g = 0.001 ** (0.037 / last); even = (1 - g * g) ** 0.5   # as loud with a long room as with a short one
        low = 14000 * 0.12 ** k("dark").clip(0, 1); y = []
        for side, more in ((0, 0), (1, 0.00053)):
            s = U.BHiPass.ar(source=x[side] * 0.75 + x[1 - side] * 0.25, frequency=140, reciprocal_of_q=1); s = U.DelayL.ar(source=s, maximum_delay_time=0.2, delay_time=k("pre", 0.1).clip(0.001, 0.2))
            for t in (0.0047, 0.0113): s = U.AllpassN.ar(source=s, maximum_delay_time=0.05, delay_time=t + more, decay_time=0.09)
            s = U.LPF.ar(source=s, frequency=low.clip(400, 16000)); c = 0
            for t in (0.02971, 0.03137, 0.03371, 0.03691, 0.03907, 0.04111, 0.04339, 0.04561): c = c + U.CombN.ar(source=s, maximum_delay_time=0.06, delay_time=t + more, decay_time=last)
            for t in (0.0051, 0.0017): c = U.AllpassN.ar(source=c, maximum_delay_time=0.05, delay_time=t + more, decay_time=0.1)
            y.append(x[side] * P["dry"] + U.LPF.ar(source=c, frequency=low.clip(400, 16000)) * even * mix * 0.5)
        U.Out.ar(bus=P["out_bus"], source=y)
    return b.build(name="studio_reverb")
