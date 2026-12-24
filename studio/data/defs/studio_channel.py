"""The light channel of an instrument: level, balance, ducking, the shared reverb and the curves of level and balance, without the filters, drive and compressor of studio_strip, which cost many times as much and are not needed by most instruments.
Everything in it has to do exactly what it does in studio_strip, or a song would sound different as soon as its equalizer is touched (test mixer-light.cjs)."""

from supriya.ugens.core import UGen, param, ugen


@ugen(ar=True, kr=True)
class VarLag(UGen):
    source = param(); lag_time = param(0.1); start = param(1.0)


def build(U, SynthDefBuilder, ParameterRate):
    T = ParameterRate.TRIGGER
    with SynthDefBuilder(in_bus=0, out_bus=0, amp=1, pan=0, duck=1, duck_time=0.2, tell=0, line=1, line_slide=0.03, pan_line=0, pan_slide=0.03, send=0, send_bus=0) as b:
        b.add_parameter(name="t_duck", value=0, rate=T); P = {**b._parameters}; k = lambda n, lag=0.05: U.Lag.kr(source=P[n][0], lag_time=lag)
        x = U.In.ar(bus=P["in_bus"][0], channel_count=2); move = lambda n, slide: VarLag.kr(source=P[n][0], lag_time=P[slide][0], start=P[n][0])
        dip = U.EnvGen.kr(envelope=__import__("supriya").Envelope(amplitudes=[1, P["duck"][0], P["duck"][0], 1], durations=[0.004, P["duck_time"][0] * 0.25, P["duck_time"][0] * 0.75], curves=[0, 0, 2]), gate=P["t_duck"][0])
        a = ((k("pan") + move("pan_line", "pan_slide")).clip(-1, 1) + 1) * 0.7853981634; level = k("amp", 0.03) * dip * move("line", "line_slide")
        out = [x[0] * level * a.cos() * 2 ** 0.5, x[1] * level * a.sin() * 2 ** 0.5]; U.Out.ar(bus=P["out_bus"][0], source=out); send = k("send"); U.Out.ar(bus=P["send_bus"][0], source=[s * send for s in out])
        U.SendReply.kr(trigger=U.Impulse.kr(frequency=24) * P["tell"][0], command_name="/studio/gain", source=[U.DC.kr(source=1), dip], reply_id=0)
    return b.build(name="studio_channel")
