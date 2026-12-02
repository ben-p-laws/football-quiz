#!/usr/bin/env python3
"""Token use from local Claude Code transcripts (~/.claude/projects/**/*.jsonl), for the Agent Hub.

Prints JSON: today, last 7 days, the last 5 hours, per day for 7 days, and a split between
agent-team runs (sessions whose first prompt starts "You are the ...") and Ben's own sessions.
Tokens = input + output + cache writes (cache reads are cheap and left out). Each API message is
counted once (streamed copies share a message id). Per-file results are cached by size + mtime.
"""
import glob, json, os, sys, time
from datetime import datetime, timedelta

HOME = os.path.expanduser('~')
CACHE = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'tally-cache.json')
now = time.time()
since = now - 8 * 86400

try:
    cache = json.load(open(CACHE))
except Exception:
    cache = {}


def scan(path):
    """-> {"agent": bool, "msgs": [[epoch, tokens], ...]}"""
    seen, msgs, agent, first_user = set(), [], False, True
    with open(path, encoding='utf-8', errors='replace') as f:
        for line in f:
            if '"usage"' not in line and not (first_user and '"user"' in line):
                continue
            try:
                d = json.loads(line)
            except Exception:
                continue
            if first_user and d.get('type') == 'user':
                c = (d.get('message') or {}).get('content')
                text = c if isinstance(c, str) else ' '.join(x.get('text', '') for x in c or [] if isinstance(x, dict))
                agent = text.lstrip().startswith('You are the ')
                first_user = False
            m = d.get('message') or {}
            u = m.get('usage')
            if d.get('type') != 'assistant' or not u:
                continue
            key = m.get('id') or d.get('requestId') or d.get('uuid')
            if key in seen:
                continue
            seen.add(key)
            try:
                t = datetime.fromisoformat(d['timestamp'].replace('Z', '+00:00')).timestamp()
            except Exception:
                continue
            tok = (u.get('input_tokens') or 0) + (u.get('output_tokens') or 0) + (u.get('cache_creation_input_tokens') or 0)
            msgs.append([int(t), tok])
    return {'agent': agent, 'msgs': msgs}


files = [p for p in glob.glob(os.path.join(HOME, '.claude/projects/*/*.jsonl')) if os.path.getmtime(p) >= since]
fresh = {}
for p in files:
    st = os.stat(p)
    sig = '%d:%d' % (st.st_size, int(st.st_mtime))
    hit = cache.get(p)
    fresh[p] = hit if hit and hit.get('sig') == sig else dict(scan(p), sig=sig)
try:
    tmp = CACHE + '.tmp'
    json.dump(fresh, open(tmp, 'w'))
    os.replace(tmp, CACHE)
except Exception:
    pass

today0 = datetime.now().replace(hour=0, minute=0, second=0, microsecond=0)
days = [(today0 - timedelta(days=i)) for i in range(6, -1, -1)]
day_keys = [d.strftime('%Y-%m-%d') for d in days]
per_day = {k: {'you': 0, 'agents': 0} for k in day_keys}
out = {'today': 0, 'week': 0, 'last5h': 0, 'youWeek': 0, 'agentsWeek': 0, 'messagesToday': 0}
week0 = days[0].timestamp()
for v in fresh.values():
    who = 'agents' if v['agent'] else 'you'
    for t, tok in v['msgs']:
        if t >= now - 5 * 3600:
            out['last5h'] += tok
        if t >= week0:
            out['week'] += tok
            out['agentsWeek' if v['agent'] else 'youWeek'] += tok
            k = datetime.fromtimestamp(t).strftime('%Y-%m-%d')
            if k in per_day:
                per_day[k][who] += tok
        if t >= today0.timestamp():
            out['today'] += tok
            out['messagesToday'] += 1
out['days'] = [dict(day=k, **per_day[k]) for k in day_keys]
out['at'] = int(now)
json.dump(out, sys.stdout)
