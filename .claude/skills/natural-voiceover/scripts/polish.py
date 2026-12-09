"""Tighten + speed up the picked takes: trim edges, cap pauses, pitch-preserving speed-up, peak-normalise.

  /usr/local/bin/python3 .claude/skills/natural-voiceover/scripts/polish.py picks.json out_dir [--rate 1.12] [--max-gap 0.25]

Writes out_dir/<id>.wav (48 kHz mono) and out_dir/durations.json (seconds per line) for timing the comp.
"""
import argparse, json, os, subprocess, numpy as np
from scipy.io import wavfile
from scipy.signal import resample_poly
SR = 48000; FF = '/opt/homebrew/bin/ffmpeg'
ap = argparse.ArgumentParser(); ap.add_argument('picks'); ap.add_argument('out')
ap.add_argument('--rate', type=float, default=1.12); ap.add_argument('--max-gap', type=float, default=.25); ap.add_argument('--thr', type=float, default=-38)
a = ap.parse_args(); os.makedirs(a.out, exist_ok=True)
def load(p):
    sr, x = wavfile.read(p); x = x.astype(np.float32)
    if x.ndim > 1: x = x.mean(1)
    if np.abs(x).max() > 1.5: x /= 32768
    g = np.gcd(sr, SR); return resample_poly(x, SR // g, sr // g).astype(np.float32)
def tighten(x, edge=.04):
    win = int(.02 * SR); db = 20 * np.log10(np.sqrt(np.convolve(x ** 2, np.ones(win) / win, 'same') + 1e-12)); loud = db > a.thr
    idx = np.where(loud)[0]; s, e = max(0, idx[0] - int(edge * SR)), min(len(x), idx[-1] + int(edge * SR)); x, loud = x[s:e], loud[s:e]
    out, i, n = [], 0, len(x)
    while i < n:
        j = i
        while j < n and loud[j] == loud[i]: j += 1
        out.append(x[i:j] if loud[i] else x[i:i + min(j - i, int(a.max_gap * SR))]); i = j
    return np.concatenate(out)
durs = {}
for k, p in json.load(open(a.picks)).items():
    tmp = os.path.join(a.out, f'_{k}.wav'); dst = os.path.join(a.out, f'{k}.wav')
    wavfile.write(tmp, SR, (tighten(load(p)) * 32767).astype(np.int16))
    subprocess.run([FF, '-y', '-loglevel', 'error', '-i', tmp, '-filter:a', f'atempo={a.rate}', dst], check=True); os.remove(tmp)
    _, y = wavfile.read(dst); y = y.astype(np.float32) / 32768; y = y / max(1e-6, np.abs(y).max()) * .9
    wavfile.write(dst, SR, (y * 32767).astype(np.int16)); durs[k] = round(len(y) / SR, 2)
json.dump(durs, open(os.path.join(a.out, 'durations.json'), 'w'), indent=1); print(json.dumps(durs))
