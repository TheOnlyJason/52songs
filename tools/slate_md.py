#!/usr/bin/env python3
"""Regenerates SLATE.md and the per-week briefs used by the production workflow from slate.json.
   python3 tools/slate_md.py            # writes SLATE.md, .work/concepts/week-XX.json, .work/concepts/slate_table.md"""
import json, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
songs = sorted(json.load(open(os.path.join(ROOT, "slate.json"), encoding="utf-8"))["songs"], key=lambda s: s["week"])
def cell(x): return str(x).replace("|", "/").replace("\n", " ")
out = ["# The slate: 52 songs, one per week", "",
       "Every song was planned against all the others so that genre, tempo, key, groove, palette, chord progression and story differ. "
       "`slate.json` holds the same data in machine-readable form.", "",
       "| week | title | genre | BPM | key | feel | mood |", "|---|---|---|---|---|---|---|"]
for s in songs:
    out.append(f"| {s['week']:02d} | [{cell(s['title'])}](#week-{s['week']:02d}-{''.join(c for c in s['title'].lower().replace(' ', '-') if c.isalnum() or c == '-')}) | {cell(s['genre'])} | {s['bpm']} | {cell(s['key'])} | {cell(s['feel'])} | {cell(s['mood'])} |")
for s in songs:
    out += ["", f"## Week {s['week']:02d}: {s['title']}", "",
            f"**{s['genre']}**, {s['bpm']} BPM, {s['key']}. {s['feel']}. Season: {s['season_fit']}.", "",
            f"- **Hook:** {s['hook_lyric']}", f"- **Story:** {s['story']}", f"- **Central metaphor:** {s['central_metaphor']}",
            f"- **TikTok moment:** {s['tiktok_moment']}", f"- **Progression:** {s['chord_progression']}", f"- **Drums:** {s['drums']}",
            f"- **Palette:** {s['palette']}", f"- **Signature sound:** {s['signature_sound']}", f"- **Mood:** {s['mood']}"]
open(os.path.join(ROOT, "SLATE.md"), "w", encoding="utf-8").write("\n".join(out) + "\n")
cdir = os.path.join(ROOT, ".work", "concepts"); os.makedirs(cdir, exist_ok=True)
rows = ["# Slate overview: all 52 songs", "", "| week | title | genre | BPM | key | feel | chord progression | hook lyric (first line) |", "|---|---|---|---|---|---|---|---|"]
for s in songs:
    path = os.path.join(cdir, f"week-{s['week']:02d}.json")
    if not os.path.exists(path) or "--force" in os.sys.argv:
        json.dump(s, open(path, "w", encoding="utf-8"), indent=1, ensure_ascii=False)
    rows.append(f"| {s['week']} | {cell(s['title'])} | {cell(s['genre'])} | {s['bpm']} | {cell(s['key'])} | {cell(s['feel'])[:70]} | {cell(s['chord_progression'])[:110]} | {cell(s['hook_lyric']).split('/')[0].strip()[:70]} |")
open(os.path.join(cdir, "slate_table.md"), "w", encoding="utf-8").write("\n".join(rows) + "\n")
print(f"wrote SLATE.md, {len(songs)} briefs (existing briefs kept unless --force) and slate_table.md")
