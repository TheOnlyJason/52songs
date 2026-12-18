#!/usr/bin/env python3
"""Rebuilds the track list in the root README.md from slate.json and the finished week folders.
   python3 tools/build_index.py"""
import json, os, re
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
slate = {s["week"]: s for s in json.load(open(os.path.join(ROOT, "slate.json"), encoding="utf-8"))["songs"]}
def header(src, field):
    m = re.search(r"^#\s*%s\s*:\s*(.+)$" % field, src, re.I | re.M)
    return m.group(1).strip() if m else None
rows, done = [], 0
for w in range(1, 53):
    d = os.path.join(ROOT, f"week-{w:02d}"); s = slate.get(w, {})
    song = os.path.join(d, "song.rb")
    if os.path.exists(song) and os.path.exists(os.path.join(d, "REVIEW.md")):   # finished = it has its final review
        src = open(song, encoding="utf-8").read(); done += 1
        title = header(src, "Title") or s.get("title", "?")
        genre = header(src, "Genre") or s.get("genre", ""); bpm = header(src, "BPM") or s.get("bpm", ""); key = header(src, "Key") or s.get("key", "")
        hook = ""
        rd = os.path.join(d, "README.md")
        if os.path.exists(rd):
            m = re.search(r"TikTok hook[^\n|]*\|\s*([^\n]+)", open(rd, encoding="utf-8").read(), re.I)
            if m: hook = re.sub(r"\s*\|\s*$", "", m.group(1)).strip()[:110]
        links = f"[folder](week-{w:02d}/)" + (f" · [mp3](week-{w:02d}/preview.mp3)" if os.path.exists(os.path.join(d, "preview.mp3")) else "") + \
                (f" · [lyrics](week-{w:02d}/lyrics.md)" if os.path.exists(os.path.join(d, "lyrics.md")) else "") + \
                (f" · [review](week-{w:02d}/REVIEW.md)" if os.path.exists(os.path.join(d, "REVIEW.md")) else "")
        rows.append(f"| {w:02d} | **{title}** | {genre} | {bpm} | {key} | {hook} | {links} |")
    else:
        state = "*in progress*" if os.path.exists(song) else "*planned*"
        rows.append(f"| {w:02d} | {s.get('title', '?')} | {s.get('genre', '')} | {s.get('bpm', '')} | {s.get('key', '')} | {state} | |")
table = "\n".join(["| week | title | genre | BPM | key | TikTok hook | files |", "|---|---|---|---|---|---|---|"] + rows)
path = os.path.join(ROOT, "README.md")
txt = open(path, encoding="utf-8").read()
new = re.sub(r"(<!-- tracks:start -->).*?(<!-- tracks:end -->)", lambda m: m.group(1) + "\n" + f"{done} of 52 songs finished.\n\n" + table + "\n" + m.group(2), txt, flags=re.S)
open(path, "w", encoding="utf-8").write(new)
print(f"README.md track list rebuilt: {done} of 52 finished")
