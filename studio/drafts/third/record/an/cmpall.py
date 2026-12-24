# python3 cmpall.py KIND SONG ...   the whole finished song against the same song with a change, both through the page's own finish
from lib import *; import subprocess
def line(name, pf):
    r = json.loads(subprocess.run(['python3', 'mix.py', name, pf], capture_output=True, text=True).stdout.strip().split('\n')[-1]); return r
def show(tag, r): print(f"{tag:22s} LUFS {r['I']:6.1f}  hook {r['hook']}  verse {r['verse']}  lift {r['lift']}  LRA {r['LRA']}  PLR {r['PLR']}  PSR {r['PSR']}  side {r['wide']:4.1f} % (verse {r['widev']:4.1f})  side/mid 250-8k {[r['side'][i] for i in range(3, 8)]}  against record {r['against']}  mono {r['mono']}")
if __name__ == '__main__':
    kind = sys.argv[1]
    for s in sys.argv[2:]:
        if not os.path.exists(f'{R}/wav/{s}-try-{kind}.f32'): continue
        b = next(json.loads(l) for l in open(f'mix-{s}.jsonl') if json.loads(l)['name'] == f'{s}0-done'); show(f'{s} as it is', b); a = line(f'{s}-try-{kind}', f'{s}0-done.json'); show(f'{s} with {kind}', a); json.dump(a, open(f'after-{s}-{kind}.json', 'w'))
