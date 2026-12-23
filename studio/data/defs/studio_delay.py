"""Echoes for a mixer channel: time in seconds (in a project: beats), feedback 0 to 0.9, tone: highest frequency of the echoes, wide 0 to 1: from side to side."""

def build(U, SynthDefBuilder, ParameterRate):
    with SynthDefBuilder(in_bus=0, out_bus=0, mix=0.35, time=0.375, feedback=0.35, tone=5000, wide=0) as b:
        P = {n: v[0] for n, v in b._parameters.items()}; k = lambda n, lag=0.05: U.Lag.kr(source=P[n], lag_time=lag); x = U.In.ar(bus=P["in_bus"], channel_count=2); mix = k("mix")
        f = U.LocalIn.ar(channel_count=2); w = k("wide").clip(0, 1); send = [x[0] * (1 - w) + (x[0] + x[1]) * 0.5 * w, x[1] * (1 - w)]; t = (k("time", 0.2) - U.ControlDur.ir()).clip(0.002, 3)
        e = [U.BHiPass.ar(source=U.LPF.ar(source=U.DelayC.ar(source=send[i] + f[i], maximum_delay_time=3, delay_time=t), frequency=k("tone").clip(200, 18000)), frequency=110, reciprocal_of_q=1.2) for i in (0, 1)]
        fb = k("feedback").clip(0, 0.92); U.LocalOut.ar(source=[(e[0] * (1 - w) + e[1] * w) * fb, (e[1] * (1 - w) + e[0] * w) * fb]); y = [x[i] + e[i] * mix for i in (0, 1)]
        U.Out.ar(bus=P["out_bus"], source=y)
    return b.build(name="studio_delay")
