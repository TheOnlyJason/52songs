#!/usr/bin/env python3
"""Rebuilds the track list in the root README.md from slate.json and the finished week folders.
   python3 tools/build_index.py"""
import json, os, re
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
slate = {s["week"]: s for s in json.load(open(os.path.join(ROOT, "slate.json"), encoding="utf-8"))["songs"]}
def header(src, field):
    m = re.search(r"^#\s*%s\s*:\s*(.+)$" % field, src, re.I | re.M)
    return m.group(1).strip() if m else None
def hook_cell(readme, title):
    """'0:48.6-1:12.9 (Chorus 1): "It's day one - again!"' from the week README's '## TikTok hook' section:
       the bold span line, then the blockquoted lyric line that shares most words with the title."""
    m = re.search(r"^##\s*TikTok hook\s*$(.*?)(?=^##\s|\Z)", readme, re.I | re.M | re.S)
    if not m: return ""
    sec, span = m.group(1), ""
    b = re.search(r"\*\*([^*]+)\*\*", sec)
    if b:
        name = re.sub(r"\s*\(TIKTOK HOOK[^)]*\)", "", b.group(1).split(",")[0], flags=re.I).strip()
        t = re.search(r"(\d+:\d+(?:\.\d+)?)\s*(?:to|-|\u2013)\s*(\d+:\d+(?:\.\d+)?)", b.group(1))
        span = f"{t.group(1)}\u2013{t.group(2)} ({name})" if t else name
    words = set(re.findall(r"[a-z']+", re.sub(r"\(.*?\)", " ", title).lower() + " " + title.lower()))
    best, score = "", -1
    for line in sec.splitlines():
        if not line.startswith(">"): continue
        l = re.sub(r"\*\([^)]*\)\*", "", line.lstrip("> ").rstrip("\\ ")).strip()
        if not l: continue
        sc = len(words & set(re.findall(r"[a-z']+", l.lower())))
        if sc > score: best, score = l, sc
    cell = span + (f': "{best}"' if best else "")
    return cell.replace("|", "/")
rows, done = [], 0
for w in range(1, 53):
    d = os.path.join(ROOT, f"week-{w:02d}"); s = slate.get(w, {})
    song = os.path.join(d, "song.rb")
    if os.path.exists(song) and os.path.exists(os.path.join(d, "REVIEW.md")):   # finished = it has its final review
        src = open(song, encoding="utf-8").read(); done += 1
        title = header(src, "Title") or s.get("title", "?")
        genre = header(src, "Genre") or s.get("genre", ""); bpm = header(src, "BPM") or s.get("bpm", ""); key = header(src, "Key") or s.get("key", "")
        rd = os.path.join(d, "README.md")
        hook = hook_cell(open(rd, encoding="utf-8").read(), title) if os.path.exists(rd) else ""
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
