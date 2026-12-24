from lib import *; from border import step
import re, subprocess
ev = {d['file'][:-11]: d for d in json.load(open(f'{R}/an/ev16.json'))}; S = json.load(open(f'{R}/an/stems.json')); place = json.load(open(f'{R}/an/place.json')); order = {}
txt = subprocess.run(['python3', 'order.py', 'pop', 'trap', 'house', 'rnb'], capture_output=True, text=True).stdout + open('order.txt').read(); cur = None
for l in txt.split('\n'):
    m = re.match(r'^(\w+): as it is', l); cur = m.group(1) if m else cur; m = re.search(r'([+-][\d.]+) dB louder', l)
    if m: order[cur] = m.group(1)
print('style       LUFS  peak PLR  hook-verse  step into hooks       side%  s/m .25-8k  120-250 .5-1k 2-4k 8-16k  bass phone  answer  copies longest  limiter last')
for s in ['trap','pop','lofi','house','rnb','boombap','drill','afro','reggaeton','poppunk','ballad','synthwave','dnb','disco','amapiano','folk']:
    r = json.loads(open(f'mix-{s}.jsonl').read().strip().split('\n')[-1]); e = ev[s]; h = sum(x['hits'] for x in e['rows']); t = sum(x['twin'] * x['hits'] for x in e['rows']) / h; run = max((x['run'], x['name']) for x in e['rows']); st = step(f'{s}0-done', f'{s}0-done.json'); b = next(x for x in S[f'{s}0-hook'].values() if x['role'] == 'bass'); a = r['against']; m = float(np.mean(r['side'][3:8]))
    print(f"{s:10s} {r['I']:6.1f} {r['TP']:5.1f} {r['PLR']:4.1f}  {str(r['lift']):>5s}   {','.join(f'{v:+.1f}' for _, v, _ in st):22s} {r['wide']:4.1f}  {m:6.1f}      {a[2]:+5.1f} {a[4]:+5.1f} {a[6]:+5.1f} {a[8]:+5.1f}   {b['phone']:6.1f}   {place[f'{s}0'].get('backing', 0) - 5:+5.1f}   {100 * t:3.0f}%  {run[0]:3d} {run[1][:10]:10s} {order.get(s)}")
