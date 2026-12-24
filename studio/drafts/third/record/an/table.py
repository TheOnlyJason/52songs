# the table of all songs from mix.py --save files; python3 table.py
from lib import *
import glob
def usual(s): return USUAL.get(s)
rows = [json.loads(l) for f in sorted(glob.glob(f'{R}/an/mix-*.jsonl')) for l in open(f)]
seen = {}
for r in rows: seen[r['name']] = r
print(f"{'song':14s}{'LUFS':>6s}{'short':>7s}{'LRA':>5s}{'peak':>6s}{'PLR':>6s}{'PSR':>6s}{'hook':>7s}{'verse':>7s}{'lift':>6s} |  against the average record, hook: " + ' '.join(f'{n:>7s}' for n in NAMES) + ' | side/mid: ' + ' '.join(f'{n:>7s}' for n in NAMES) + ' | side%  corr<120 mono')
for n, r in seen.items(): print(f"{n:14s}{r['I']:6.1f}{r['Smax']:7.1f}{r['LRA']:5.1f}{r['TP']:6.1f}{r['PLR']:6.1f}{r['PSR'] or 0:6.1f}{r['hook'] or 0:7.1f}{r['verse'] or 0:7.1f}{r['lift'] or 0:6.1f} |" + ' ' * 35 + ' '.join(f'{v:7.1f}' for v in r['against']) + ' |           ' + ' '.join(f'{v:7.1f}' for v in r['side']) + f" | {r['wide']:4.1f}  {r['corr']:.2f}  {r['mono']}")
