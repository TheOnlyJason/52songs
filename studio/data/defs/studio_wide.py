"""Wider (mix up to 1) or narrower (below 0) stereo picture. What is added cancels in mono, so nothing gets lost there; the lows stay in the middle."""

def build(U, SynthDefBuilder, ParameterRate):
    with SynthDefBuilder(in_bus=0, out_bus=0, mix=0.5) as b:
        P = {n: v[0] for n, v in b._parameters.items()}; k = lambda n, lag=0.05: U.Lag.kr(source=P[n], lag_time=lag); x = U.In.ar(bus=P["in_bus"], channel_count=2); mix = k("mix")
        m = (x[0] + x[1]) * 0.5; s = (x[0] - x[1]) * 0.5; a = U.BHiPass.ar(source=m, frequency=350, reciprocal_of_q=1.2)
        for t in (0.0061, 0.0093, 0.0137): a = U.AllpassN.ar(source=a, maximum_delay_time=0.03, delay_time=t, decay_time=0.04)
        up = mix.max(0); down = 1 + mix.min(0); s = s * down * (1 + 0.6 * up) + a * 0.6 * up; y = [m + s, m - s]
        U.Out.ar(bus=P["out_bus"], source=y)
    return b.build(name="studio_wide")
