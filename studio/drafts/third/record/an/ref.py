from lib import *
ref = record_bands(); print('record average', dict(zip(NAMES, np.round(ref, 1))))
for n in sys.argv[1:]:
    x = load(n); t = tenths(x); I = integrated(t); tp = truepeak(x); B, W, wide = spectra(x); sos = sg.butter(4, 120, 'low', fs=FS, output='sos'); lw = sg.sosfilt(sos, x, axis=0); corr = float((lw[:, 0] * lw[:, 1]).mean() / np.sqrt((lw[:, 0] ** 2).mean() * (lw[:, 1] ** 2).mean() + 1e-20))
    print(f"{n:16s} {len(x)/FS:5.0f} s  I {I:5.1f}  Smax {shortterm(t).max():5.1f}  LRA {lra(t):4.1f}  TP {tp:4.1f}  PLR {tp-I:4.1f}  against record {np.round(B-ref,1)}  side/mid {np.round(W,1)}  side share {wide:4.1f} %  corr<120 {corr:.2f}")
