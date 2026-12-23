#!/usr/bin/env python3
"""Compile the studio's own synths and effects: studio/data/defs/NAME.py -> NAME.scsyndef beside it (both are committed).

    python3 tools/studio_defs.py              # all of them
    python3 tools/studio_defs.py studio_strip # one

Each NAME.py has build(U, SynthDefBuilder, ParameterRate) -> a SynthDef called NAME; U holds the unit generators of the Python library
supriya, which this script fetches into studio/.cache on first use. A name begins with studio_ ; as a sound in a project it is the
key 'studio_x', as an effect 'fx_studio_x' (src/compile.js, defOf). The build puts every .scsyndef of this folder into the page.
What several synths share is in studio/data/defs/parts/.
"""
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
