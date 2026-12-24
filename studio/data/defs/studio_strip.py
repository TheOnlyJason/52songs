"""The channel of an instrument (or of the whole mix) in the mixer: low cut, high cut, two shelves, two bells, drive, compressor, ducking, balance, level.
Neutral values change nothing. tell=1: says 24 times a second how far compressor and ducking turn it down (/studio/gain). It takes the place of sonic-pi-basic_mixer as soon as an instrument has any setting (src/session.js)."""

from supriya.ugens.core import UGen, param, ugen


@ugen(ar=True, kr=True)
class VarLag(UGen):
    # supriya does not have it: straight to a new value within lag_time, also when the next one comes before the last is reached
    source = param(); lag_time = param(0.1); start = param(1.0)


def build(U, SynthDefBuilder, ParameterRate):
    T = ParameterRate.TRIGGER
    with SynthDefBuilder(in_bus=0, out_bus=0, amp=1, pan=0, hp=0, lp=0, low_hz=100, low_db=0, a_hz=400, a_db=0, a_q=1, b_hz=3000, b_db=0, b_q=1, high_hz=8000, high_db=0,
                         drive=0, comp=0, thresh=1, ratio=1, attack=0.01, release=0.1, makeup=0, duck=1, duck_time=0.2, tell=0, line=1, line_slide=0.03, pan_line=0, pan_slide=0.03, tone=0, tone_slide=0.03, send=0, send_bus=0) as b:
        b.add_parameter(name="t_duck", value=0, rate=T); P = {**b._parameters}; k = lambda n, lag=0.05: U.Lag.kr(source=P[n][0], lag_time=lag)
        x = U.In.ar(bus=P["in_bus"][0], channel_count=2); ch = [x[0], x[1]]
        def pick(on, dry, wet): m = U.Lag.kr(source=on, lag_time=0.05); return dry + (wet - dry) * m   # switching a part on or off is a short blend, so that it cannot click
        hp, lp = P["hp"][0], P["lp"][0]; low = U.Lag.kr(source=hp.clip(15, 18000), lag_time=0.05); high = U.Lag.kr(source=U.Select.kr(selector=lp > 15, sources=[19000, lp]).clip(60, 19000), lag_time=0.05)   # switched off they wait at the end where they do nothing
        ch = [pick(hp > 15, s, U.BHiPass.ar(source=U.BHiPass.ar(source=s, frequency=low, reciprocal_of_q=0.7654), frequency=low, reciprocal_of_q=1.8478)) for s in ch]   # 24 dB per octave
        ch = [pick(lp > 15, s, U.BLowPass.ar(source=s, frequency=high, reciprocal_of_q=1.4142)) for s in ch]
        ch = [U.BLowShelf.ar(source=s, frequency=k("low_hz"), reciprocal_of_s=1, gain=k("low_db")) for s in ch]
        for n in "ab": ch = [U.BPeakEQ.ar(source=s, frequency=k(n + "_hz"), reciprocal_of_q=1 / k(n + "_q").max(0.1), gain=k(n + "_db")) for s in ch]
        ch = [U.BHiShelf.ar(source=s, frequency=k("high_hz"), reciprocal_of_s=1, gain=k("high_db")) for s in ch]
        g = 1 + k("drive") * 11; ch = [pick(P["drive"][0] > 0.001, s, (s * g).tanh() / g ** 0.65) for s in ch]
        loud = abs(ch[0]).max(abs(ch[1])); up = k("makeup").db_to_amplitude()
        less = U.Compander.ar(source=U.DC.ar(source=1), control=loud, threshold=k("thresh"), slope_below=1, slope_above=1 / k("ratio").max(1), clamp_time=P["attack"][0], relax_time=P["release"][0])   # by how much both sides are turned down now
        ch = [pick(P["comp"][0] > 0.5, s, s * less * up) for s in ch]
        move = lambda n, slide: VarLag.kr(source=P[n][0], lag_time=P[slide][0], start=P[n][0]); tone = move("tone", "tone_slide").clip(-1, 1)   # one knob: below 0 it closes from the top, above 0 from the bottom
        ch = [pick(tone < -0.01, s, U.BLowPass.ar(source=s, frequency=(18000 * 0.0085 ** (0 - tone).max(0)).clip(60, 18000), reciprocal_of_q=1)) for s in ch]; ch = [pick(tone > 0.01, s, U.BHiPass.ar(source=s, frequency=(25 * 240 ** tone.max(0)).clip(25, 8000), reciprocal_of_q=1)) for s in ch]
        # ducking: down within 4 ms at every trigger, then back
        dip = U.EnvGen.kr(envelope=__import__("supriya").Envelope(amplitudes=[1, P["duck"][0], P["duck"][0], 1], durations=[0.004, P["duck_time"][0] * 0.25, P["duck_time"][0] * 0.75], curves=[0, 0, 2]), gate=P["t_duck"][0])
        a = ((k("pan") + move("pan_line", "pan_slide")).clip(-1, 1) + 1) * 0.7853981634; level = k("amp", 0.03) * dip * move("line", "line_slide")
        out = [ch[0] * level * a.cos() * 2 ** 0.5, ch[1] * level * a.sin() * 2 ** 0.5]; U.Out.ar(bus=P["out_bus"][0], source=out); send = k("send"); U.Out.ar(bus=P["send_bus"][0], source=[s * send for s in out])
        U.SendReply.kr(trigger=U.Impulse.kr(frequency=24) * P["tell"][0], command_name="/studio/gain", source=[U.A2K.kr(source=less), dip], reply_id=0)   # for the mixer panel: compressor and ducking at work
    return b.build(name="studio_strip")
