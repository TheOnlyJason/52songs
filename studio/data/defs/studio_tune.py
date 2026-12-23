"""Auto-tune while it plays: pulls a single voice to the nearest note of a scale. keys: the twelve notes as bits (1 = C), speed: seconds it takes, mix 0 to 1: how far."""

def build(U, SynthDefBuilder, ParameterRate):
    with SynthDefBuilder(in_bus=0, out_bus=0, mix=1, keys=4095, speed=0.03) as b:
        P = {n: v[0] for n, v in b._parameters.items()}; k = lambda n, lag=0.05: U.Lag.kr(source=P[n], lag_time=lag); x = U.In.ar(bus=P["in_bus"], channel_count=2); mix = k("mix")
        m = x[0] * 0.5 + x[1] * 0.5; hz, sure = U.Pitch.kr(source=m, initial_frequency=220, min_frequency=70, max_frequency=1050, exec_frequency=100, max_bins_per_octave=16, median=3, amplitude_threshold=0.008, peak_threshold=0.5, down_sample_factor=2)
        n = hz.max(20).hz_to_midi(); best = 50
        for pc in range(12):
            v = P["keys"] / 2 ** pc; on = (v - v.fractional_part()) % 2; far = (n - pc + 6) % 12 - 6; far = far + (1 - on) * 50; best = U.Select.kr(selector=abs(far) < abs(best), sources=[best, far])
        by = U.Lag.kr(source=-best * (abs(best) < 7) * sure * mix, lag_time=P["speed"].max(0.001)); r = by.semitones_to_ratio()
        y = [U.PitchShift.ar(source=x[i], window_size=0.05, pitch_ratio=r, pitch_dispersion=0, time_dispersion=0.0005) for i in (0, 1)]
        U.Out.ar(bus=P["out_bus"], source=y)
    return b.build(name="studio_tune")
