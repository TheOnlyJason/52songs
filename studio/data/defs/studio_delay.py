"""Echoes for a mixer channel: time in seconds (in a project: beats), feedback 0 to 0.9, tone: highest frequency of the echoes, wide 0 to 1: from side to side.
max_delay: the longest time it will be asked for. Memory goes by it, and always for three seconds, as at first, that was 6 MB of the engine's 64: with ten of them nothing else could sound any more (Session.args)."""

def build(U, SynthDefBuilder, ParameterRate):
    with SynthDefBuilder(in_bus=0, out_bus=0, mix=0.35, time=0.375, feedback=0.35, tone=5000, wide=0) as b:
        b.add_parameter(name="max_delay", value=3, rate=ParameterRate.SCALAR); P = {n: v[0] for n, v in b._parameters.items()}; k = lambda n, lag=0.05: U.Lag.kr(source=P[n], lag_time=lag); x = U.In.ar(bus=P["in_bus"], channel_count=2); mix = k("mix")
        # without a feedback loop of buses (LocalIn gives silence in this engine): every second echo from a comb of twice the time, those between them from that and a plain delay
        w = k("wide").clip(0, 1); fb = k("feedback").clip(0.001, 0.92); t = k("time", 0.2).clip(0.002, P["max_delay"]); send = [x[0] * (1 - w) + (x[0] + x[1]) * 0.5 * w, x[1] * (1 - w)]
        send = [U.LPF.ar(source=U.BHiPass.ar(source=s, frequency=110, reciprocal_of_q=1.2), frequency=k("tone").clip(200, 18000)) for s in send]
        two = [U.CombC.ar(source=s, maximum_delay_time=2 * P["max_delay"], delay_time=2 * t, decay_time=6.9078 * t / (0 - fb.log())) for s in send]; one = [U.DelayC.ar(source=send[i] + two[i] * fb * fb, maximum_delay_time=P["max_delay"], delay_time=t) for i in (0, 1)]
        e = [one[0] + two[0] * fb * (1 - w), one[1] + two[1] * fb + two[0] * fb * w]; y = [x[i] + e[i] * mix for i in (0, 1)]
        U.Out.ar(bus=P["out_bus"], source=y)
    return b.build(name="studio_delay")
