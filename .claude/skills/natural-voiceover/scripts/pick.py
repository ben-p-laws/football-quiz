"""Transcribe every take with Whisper, score it against the script, and pick the best take per line.

  .video-dev/venv/bin/python .claude/skills/natural-voiceover/scripts/pick.py lines.json takes_dir [--aliases '{"nistelroy":"nistelrooy"}']

Writes takes_dir/scores.json and takes_dir/picks.json ({"<id>": "<path>"}). Always eyeball the printout:
Whisper writes numbers as digits ("182") which lowers the score but is fine; a wrong WORD ("free short") is not.
"""
import argparse, json, os, re, glob, difflib, mlx_whisper, soundfile as sf
ap = argparse.ArgumentParser(); ap.add_argument('lines'); ap.add_argument('dir'); ap.add_argument('--aliases', default='{}')
a = ap.parse_args(); al = json.loads(a.aliases)
def norm(s):
    s = s.lower().replace('-', ' ')
    for k, v in al.items(): s = s.replace(k, v)
    return re.sub(r'[^a-z0-9 ]', '', s).split()
scores, picks = {}, {}
for k, v in json.load(open(a.lines)).items():
    txt = v if isinstance(v, str) else v[0]
    for f in sorted(glob.glob(os.path.join(a.dir, f'{k}_t*.wav'))):
        r = mlx_whisper.transcribe(f, path_or_hf_repo='mlx-community/whisper-small.en-mlx')['text'].strip()
        s = round(difflib.SequenceMatcher(None, norm(txt), norm(r)).ratio(), 2); d = round(sf.info(f).duration, 2)
        scores.setdefault(k, []).append([f, s, d, r]); print(f'{k:12} {os.path.basename(f):18} {s:.2f} {d:5.1f}s | {r}', flush=True)
    if k in scores: picks[k] = max(scores[k], key=lambda x: (x[1], -x[2]))[0]  # best match, then shortest
json.dump(scores, open(os.path.join(a.dir, 'scores.json'), 'w'), indent=1)
json.dump(picks, open(os.path.join(a.dir, 'picks.json'), 'w'), indent=1); print(json.dumps(picks, indent=1))
