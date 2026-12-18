#!/usr/bin/env python3
"""Production status of all 52 weeks, from the stage files the workflow leaves in .work/week-XX/.
   python3 tools/status.py            # table
   python3 tools/status.py --todo     # weeks that are not finished and not marked as launched (space separated)
   python3 tools/status.py --mark 5 6 # record that workflows for these weeks were launched
   python3 tools/status.py --unmark-all   # after a container restart: nothing is running any more"""
import json, os, sys, glob, time
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LAUNCH = os.path.join(ROOT, ".work", "launched.json")
launched = json.load(open(LAUNCH)) if os.path.exists(LAUNCH) else {}
if "--mark" in sys.argv:
    for w in sys.argv[sys.argv.index("--mark") + 1:]: launched[str(int(w))] = time.strftime("%H:%M")
    json.dump(launched, open(LAUNCH, "w")); print("marked", sorted(map(int, launched))); sys.exit(0)
if "--unmark-all" in sys.argv:
    json.dump({}, open(LAUNCH, "w")); print("cleared"); sys.exit(0)
def load(p):
    try: return json.load(open(p))
    except Exception: return None
rows, todo, done = [], [], 0
for w in range(1, 53):
    d = os.path.join(ROOT, ".work", f"week-{w:02d}"); wd = os.path.join(ROOT, f"week-{w:02d}")
    stage, detail, final = "-", "", False
    if os.path.exists(os.path.join(wd, "song.rb")): stage = "composing"
    c = load(os.path.join(d, "compose.json"))
    if c: stage, detail = "composed", f"{c.get('title', '')[:26]} {c.get('length_seconds', 0):.0f}s"
    ar, pr = load(os.path.join(d, "review-ar.json")), load(os.path.join(d, "review-producer.json"))
    if ar or pr:
        stage = "reviewed" if (ar and pr) else "reviewing"
        sc = {}; [sc.update(x["scores"]) for x in (ar, pr) if x]
        detail += " | review " + " ".join(f"{k[:4]}{v}" for k, v in sc.items()) + f" must {sum(len(x['must_fix']) for x in (ar, pr) if x)}"
    for rnd in (1, 2):
        if load(os.path.join(d, f"revise-{rnd}.json")): stage = f"revised-{rnd}"
        v = load(os.path.join(d, f"verify-{rnd}.json"))
        if v:
            s = v["scores"]; stage = f"verified-{rnd}"
            detail = f"{v.get('title', '')[:26]} | hook {s['hook']} lyrics {s['lyrics']} distinct {s['distinctiveness']} mix {s['mix_structure']} | {'PASS' if v['pass'] else 'not passed, ' + str(len(v['remaining'])) + ' left'}"
            final = v["pass"] or rnd == 2
    if final: done += 1
    elif str(w) not in launched: todo.append(w)
    rows.append((w, stage, "done" if final else ("running since " + launched[str(w)] if str(w) in launched else ""), detail))
if "--todo" in sys.argv:
    print(" ".join(map(str, todo))); sys.exit(0)
for w, stage, run, detail in rows:
    if stage != "-" or run: print(f"{w:02d} {stage:11s} {run:20s} {detail}")
print(f"{done} of 52 finished; {sum(1 for r in rows if r[2].startswith('running'))} marked running; {len(todo)} not started")
