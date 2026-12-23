#!/usr/bin/env python3
import glob, importlib, importlib.util, os, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); DEFS = os.path.join(ROOT, "studio/data/defs"); LIB = os.path.join(ROOT, "studio/.cache/pylib")
try: sys.path.insert(0, LIB); import supriya
except ImportError:
    subprocess.run([sys.executable, "-m", "pip", "install", "-q", "--target", LIB, "supriya==26.10b1"], check=True); importlib.invalidate_caches(); import supriya
sys.path.insert(0, os.path.join(DEFS, "parts"))
from supriya import ParameterRate, SynthDefBuilder, ugens

for path in sorted(glob.glob(os.path.join(DEFS, "*.py"))):
    name = os.path.basename(path)[:-3]
    if sys.argv[1:] and name not in sys.argv[1:]: continue
    spec = importlib.util.spec_from_file_location(name, path); mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod); d = mod.build(ugens, SynthDefBuilder, ParameterRate)
    if d.name != name or not name.startswith("studio_"): sys.exit(f"{path}: the synth has to be called {name} and to begin with studio_")
    data = d.compile(); open(path[:-3] + ".scsyndef", "wb").write(data); print(f"{name}: {len(data)} bytes, {len(d.ugens)} unit generators")
