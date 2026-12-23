"""Filter with resonance. hz, res 0 to 1, high 0: takes away what is above, 1: what is below."""

def build(U, SynthDefBuilder, ParameterRate):
    with SynthDefBuilder(in_bus=0, out_bus=0, mix=1, hz=1200, res=0.2, high=0) as b:
        P = {n: v[0] for n, v in b._parameters.items()}; k = lambda n, lag=0.05: U.Lag.kr(source=P[n], lag_time=lag); x = U.In.ar(bus=P["in_bus"], channel_count=2); mix = k("mix")
        hz = k("hz").clip(30, 18000); q = 1 - 0.88 * k("res").clip(0, 1); y = [x[i] * (1 - mix) + (U.RLPF.ar(source=x[i], frequency=hz, reciprocal_of_q=q) * (1 - P["high"]) + U.RHPF.ar(source=x[i], frequency=hz, reciprocal_of_q=q) * P["high"]) * mix for i in (0, 1)]
        U.Out.ar(bus=P["out_bus"], source=y)
    return b.build(name="studio_filter")
