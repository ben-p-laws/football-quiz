#!/bin/zsh
# Claude Code status line. Saves the plan's live usage limits (rate_limits from the status-line JSON)
# to limits.json next to this script, for the Agent Hub "Usage" section, and prints a short line.
DIR=${0:A:h}
/usr/bin/python3 -c '
import json, sys, os, time
d = json.load(sys.stdin)
rl = d.get("rate_limits") or {}
out = os.path.join(sys.argv[1], "limits.json")
if rl:
    tmp = out + ".tmp"
    json.dump({"rate_limits": rl, "at": int(time.time()), "model": (d.get("model") or {}).get("display_name")}, open(tmp, "w"))
    os.replace(tmp, out)
parts = []
for k, label in (("five_hour", "session"), ("seven_day", "week")):
    w = rl.get(k)
    if w: parts.append("%s %d%%" % (label, round(w.get("used_percentage", 0))))
m = (d.get("model") or {}).get("display_name") or ""
print(" · ".join([p for p in [m] + parts if p]))
' "$DIR"
