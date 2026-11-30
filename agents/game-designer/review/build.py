#!/usr/bin/env python3
"""Build review/pitches.json from every new-game proposal in agents/game-designer/proposals/.

Run from anywhere: python3 agents/game-designer/review/build.py
Then republish the review page (see agents/game-designer/agent.md, "Review page").
"""
import json, re, pathlib

here = pathlib.Path(__file__).resolve().parent
props = here.parent / "proposals"
out = []
for f in sorted(props.glob("[0-9][0-9][0-9]-*.md")):
    text = f.read_text()
    lines = text.splitlines()
    title = lines[0].lstrip("# ").strip()
    title = re.sub(r"^New game:\s*", "", title)
    meta = {}
    for ln in lines[1:10]:
        m = re.match(r"^(status|severity|type|area|source):\s*(.+)$", ln)
        if m:
            meta[m.group(1)] = m.group(2).strip()
    if meta.get("type") != "new-game":
        continue
    sections, cur = [], None
    for ln in lines:
        if ln.startswith("## "):
            cur = {"h": ln[3:].strip(), "body": []}
            sections.append(cur)
        elif cur is not None:
            cur["body"].append(ln)
    for s in sections:
        s["body"] = "\n".join(s["body"]).strip()
    scores = {}
    for s in sections:
        if s["h"] == "Scores":
            for m in re.finditer(r"^- (.+?):\s*(\d)", s["body"], re.M):
                scores[m.group(1)] = int(m.group(2))
    name, _, tagline = title.partition(",")
    effort = next((s["body"].split(".")[0] for s in sections if s["h"] == "Build effort"), "")
    run = re.search(r"run (\S+)", meta.get("source", ""))
    out.append({
        "id": f.stem,
        "file": f"agents/game-designer/proposals/{f.name}",
        "name": name.strip(),
        "tagline": tagline.strip(),
        "status": meta.get("status", "proposed"),
        "area": meta.get("area", ""),
        "run": run.group(1) if run else "",
        "effort": effort.strip(),
        "scores": scores,
        "sections": [s for s in sections if s["h"] not in ("Scores",) and s["body"]],
    })

(here / "pitches.json").write_text(json.dumps(out, indent=1, ensure_ascii=False))
print(f"wrote {len(out)} pitches to {here / 'pitches.json'}")
