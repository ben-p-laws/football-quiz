"""Generate N Chatterbox takes per line, cloned from a reference voice (local, CPU, free).

  .video-dev/venv/bin/python .claude/skills/natural-voiceover/scripts/gen.py lines.json out_dir [--takes 2] [--ref path.wav]

lines.json: {"1_hook": ["Text to say.", 0.6, 0.4], ...}  ->  [text, exaggeration, cfg_weight]
  (a bare string also works: defaults 0.6 / 0.4). Writes out_dir/<id>_t<n>.wav.
"""
import argparse, json, os, time, torch, torchaudio as ta
from chatterbox.tts import ChatterboxTTS
HERE = os.path.dirname(os.path.abspath(__file__))
ap = argparse.ArgumentParser(); ap.add_argument('lines'); ap.add_argument('out')
ap.add_argument('--takes', type=int, default=2); ap.add_argument('--ref', default=os.path.join(HERE, '../ref/ref_bm_george.wav'))
ap.add_argument('--temp', type=float, default=0.8); ap.add_argument('--only', help='comma-separated line ids')
a = ap.parse_args(); os.makedirs(a.out, exist_ok=True)
m = ChatterboxTTS.from_pretrained(device='cpu')  # MPS breaks in resampling; CPU is reliable
only = set(a.only.split(',')) if a.only else None
for k, v in json.load(open(a.lines)).items():
    if only and k not in only: continue
    txt, ex, cfg = (v, 0.6, 0.4) if isinstance(v, str) else v
    for t in range(a.takes):
        t0 = time.time(); torch.manual_seed(100 + t)
        w = m.generate(txt, audio_prompt_path=a.ref, exaggeration=ex, cfg_weight=cfg, temperature=a.temp)
        ta.save(os.path.join(a.out, f'{k}_t{t}.wav'), w, m.sr)
        print(k, t, round(w.shape[-1] / m.sr, 2), 's in', round(time.time() - t0), 's', flush=True)
