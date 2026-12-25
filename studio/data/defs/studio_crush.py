"""Bit crusher: fewer steps (bits 3 to 16) and a lower sample rate (Hz). past: as in studio_chorus."""

def build(U, SynthDefBuilder, ParameterRate):
    with SynthDefBuilder(in_bus=0, out_bus=0, mix=1, bits=8, rate=12000, past=0) as b:
        P = {n: v[0] for n, v in b._parameters.items()}; k = lambda n, lag=0.05: U.Lag.kr(source=P[n], lag_time=lag); x = U.In.ar(bus=P["in_bus"], channel_count=2); mix = k("mix")
        step = 0.5 ** (k("bits").clip(2, 16) - 1) * 0.5; hold = U.Impulse.ar(frequency=k("rate").clip(500, 44100), phase=P["rate"].clip(500, 44100) * P["past"] % 1); y = [x[i] * (1 - mix) + U.LPF.ar(source=U.Latch.ar(source=x[i], trigger=hold).round(step), frequency=12000) * mix for i in (0, 1)]
        U.Out.ar(bus=P["out_bus"], source=y)
    return b.build(name="studio_crush")
