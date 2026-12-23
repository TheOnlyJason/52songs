"""Passes a bus on to another one and takes it away from whoever reads the first bus after it, within a moment. With it a chain of effects is changed while the
song plays (src/session.js): the new chain gets the sound, the old one gets no more and rings out."""

def build(U, SynthDefBuilder, ParameterRate):
    with SynthDefBuilder(in_bus=0, out_bus=0, time=0.03) as b:
        P = {**b._parameters}; x = U.In.ar(bus=P["in_bus"][0], channel_count=2); g = U.Line.ar(start=0, stop=1, duration=P["time"][0])
        U.Out.ar(bus=P["out_bus"][0], source=[x[0] * g, x[1] * g]); U.ReplaceOut.ar(bus=P["in_bus"][0], source=[x[0] * (1 - g), x[1] * (1 - g)])
    return b.build(name="studio_handover")
