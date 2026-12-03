# Extracts a small stats file for the 3D prototype from the local golf API's ?data=1 payload.
# Usage: python3 stats-extract.py <data.json> <out.json> [names to print...]
import json, sys
d = json.load(open(sys.argv[1]))['players']
out = {n: [p['goals'], p['assists'], p['games'], p.get('nationality') or ''] for n, p in d.items()}
json.dump(out, open(sys.argv[2], 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(out), 'players')
k = next(iter(d)); print(k, {a: (v if not isinstance(v, dict) else '...') for a, v in d[k].items()})
for n in sys.argv[3:]:
    print(n, out.get(n))
