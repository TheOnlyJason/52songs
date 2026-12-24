import sys, base64, json, importlib.util
sys.path.insert(0, '/tmp/claude-0/s/704629355729/scratchpad/pylib')
from supriya import ParameterRate, SynthDefBuilder, ugens
D = '/tmp/claude-0/s/704629355729/scratchpad/third/judge-builder/defs/'
out = {}
for name in sys.argv[1:]:
    spec = importlib.util.spec_from_file_location(name, f'{D}{name}.py'); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); d = m.build(ugens, SynthDefBuilder, ParameterRate); out[name] = base64.b64encode(d.compile()).decode(); print(name, len(d.ugens), 'unit generators')
json.dump(out, open(D + 'extra.json', 'w'))
