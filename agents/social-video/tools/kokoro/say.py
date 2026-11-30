"""Kokoro voiceover for Social Video (free, runs on this Mac, no account).

  .venv/bin/python say.py "Text to speak" out.wav [--voice bm_george] [--speed 1.1]
  .venv/bin/python say.py --lines script.json out_dir/     # [{"id":"hook","text":"..."}, ...] -> one wav per line + durations.json

Voices worth trying: bm_george, bm_lewis (British male), am_michael, am_adam (US male), bf_emma (British female).
Lines are timed separately so the comp can place each one on its scene; durations.json gives seconds per line.
"""
import argparse, json, os, sys
import soundfile as sf
from kokoro_onnx import Kokoro

HERE = os.path.dirname(os.path.abspath(__file__))
ap = argparse.ArgumentParser()
ap.add_argument('text', nargs='?'); ap.add_argument('out')
ap.add_argument('--lines'); ap.add_argument('--voice', default='bm_george'); ap.add_argument('--speed', type=float, default=1.1)
ap.add_argument('--lang', default=None)
a = ap.parse_args()
k = Kokoro(os.path.join(HERE, 'models/kokoro-v1.0.onnx'), os.path.join(HERE, 'models/voices-v1.0.bin'))
lang = a.lang or ('en-gb' if a.voice.startswith('b') else 'en-us')

def speak(text, path):
    audio, sr = k.create(text, voice=a.voice, speed=a.speed, lang=lang)
    sf.write(path, audio, sr); return len(audio) / sr

if a.lines:
    os.makedirs(a.out, exist_ok=True); durs = {}
    for line in json.load(open(a.lines)):
        durs[line['id']] = round(speak(line['text'], os.path.join(a.out, f"{line['id']}.wav")), 2)
    json.dump(durs, open(os.path.join(a.out, 'durations.json'), 'w'), indent=1); print(json.dumps(durs))
else:
    if not a.text: sys.exit('give text or --lines')
    print(round(speak(a.text, a.out), 2), 's')
