---
name: natural-voiceover
description: Make a natural-sounding British voiceover for Top Bins social videos (Day N hole-in-one TikToks, Reels, launch clips) with Chatterbox voice cloning, run locally for free. Use when a social video needs narration, when the voice sounds robotic or boring, or when re-voicing an existing video.
---

# Natural voiceover (Chatterbox, local)

This is the voice method behind `day-2-hole-in-one-dutch-182.mp4` (2026-12-08). It replaced the flat Kokoro voice.

The method in short:
- Clone a British male reference voice with **Chatterbox**.
- Make 2 takes per line.
- Let **Whisper** pick the take that says the words right.
- Cap the pauses at 0.25s and speed the take up 1.12× without changing its pitch.
- Mix the voice over the music, with the music turned down about 10 dB while he talks.

Everything runs on this Mac. There is no account and no cost.

## Setup (one time)

```bash
/opt/homebrew/bin/python3.10 -m venv .video-dev/venv
.video-dev/venv/bin/pip install chatterbox-tts==0.1.7 mlx-whisper soundfile
# known-good: torch 2.6.0, torchaudio 2.6.0, transformers 5.2.0, safetensors 0.5.3, numpy 1.26.4
```

- `.video-dev/` is git-excluded, so each machine builds its own.
- Never `pip install mlx-audio` into this venv. It upgrades transformers and safetensors and breaks Chatterbox. Use a separate `.video-dev/mlxvenv` for that.
- `polish.py` uses `/usr/local/bin/python3`, which has numpy and scipy, and runs `/opt/homebrew/bin/ffmpeg`.

## Steps

**1. Write the script as `lines.json`.** It needs one entry per beat so the comp can time each line:

```json
{
 "1_day": ["Day two of trying to get a hole in one on Football Golf.", 0.6, 0.4],
 "3_names": ["Van Nistelroy... Van Dyke... and Rob-ben.", 0.6, 0.4],
 "4_go": ["Go on then.", 0.7, 0.35],
 "5_res": ["A hundred and seventy-nine... three short. Getting closer though. Back tomorrow.", 0.6, 0.4]
}
```

Each entry is `[text, exaggeration, cfg_weight]`.
- Use 0.6 / 0.4 for normal lines.
- Use 0.7 / 0.35 for short punchy lines. A higher exaggeration plus a lower cfg gives more energy.

Writing tips:
- Write it the way a mate talks, not like an announcement. "Go on then.", "Back tomorrow." Contractions are good.
- Use `...` for a beat of pause. It reads better than commas.
- Spell numbers out in words: "a hundred and seventy-nine".
- Spell tricky names the way they sound: "Van Nistelroy", "Van Dyke", "Rob-ben".
- Spell the site out: "top bins footy dot com".

**2. Generate takes.** This takes roughly 20–60s per take on CPU.

```bash
.video-dev/venv/bin/python .claude/skills/natural-voiceover/scripts/gen.py work/voice/lines.json work/voice/takes --takes 2
```

- To redo only some lines, add `--only 3_names,5_res`, or pass a different `--ref` voice.
- Run it with the Bash tool's `run_in_background`. Don't detach it with `(… &)`: macOS throttles detached jobs to about 1% CPU and they stall.

**3. Pick takes with Whisper.**

```bash
.video-dev/venv/bin/python .claude/skills/natural-voiceover/scripts/pick.py work/voice/lines.json work/voice/takes --aliases '{"nistelroy":"nistelrooy","dyke":"dijk","rob ben":"robben"}'
```

Read the printout. A low score caused by digits ("179") is fine. A wrong word is not ("free short" instead of "three short"). If a line has no good take, regenerate it with `--only`, or change the respelling.

**4. Polish.**

```bash
/usr/local/bin/python3 .claude/skills/natural-voiceover/scripts/polish.py work/voice/takes/picks.json work/voice/final --rate 1.12
```

This gives you `final/<id>.wav` and `final/durations.json`. Use the durations to place each line on its scene in the comp's timing.

**5. Mix.**
- Lay each line at its time over the music.
- Duck the music about 10 dB under the voice. Smooth the voice-activity envelope over about 0.25s.
- Normalise the peak to about -1 dB, then mux with ffmpeg.
- Working example: `agents/social-video/log/output/social-video-2026-12-08-2/work/build2.py`. It also syncs on-screen name typing to the spoken words with Whisper `word_timestamps`. Pad the clip with 0.5s of silence before transcribing, or Whisper can miss the first word.

**6. Check.** Run Whisper on the final `mix.wav` and read the transcript against the script before you hand it over.

## Rules

- **Never clone a real person's voice without their consent.** That covers commentators, pundits, players and podcast hosts. A cloned famous voice in a promo looks like an endorsement and breaks TikTok and Instagram rules. Use the bundled reference or a recording from someone who agreed to it.
- `ref/ref_bm_george.wav` is a synthetic Kokoro `bm_george` clip (`agents/social-video/tools/kokoro/say.py`), so it's free to use. The biggest jump in naturalness comes from a **real, consenting human reference**: 15–20s of relaxed, chatty speech with no music behind it, saved as a wav and passed with `--ref`.
- Don't post anything. A human uploads it.

## Alternative engine: Sesame CSM (more conversational, less predictable)

- Used for `social-video-2026-12-08-3/day-2-hole-in-one-dutch-182-v3-csm.mp4`.
- Model: `mlx-community/csm-1b-8bit`, run through `mlx-audio` in `.video-dev/mlxvenv`. Set `HF_HUB_DISABLE_XET=1` for the download.

```bash
.video-dev/mlxvenv/bin/python -m mlx_audio.tts.generate --model mlx-community/csm-1b-8bit --text "$LINE" \
  --ref_audio .claude/skills/natural-voiceover/ref/ref_bm_george.wav \
  --ref_text "Right, so here's the thing. I reckon Lampard's the best midfielder we've ever had, and honestly, nobody comes close. Proper goals, proper assists, every single season." \
  --temperature 0.9 --output_path takes --file_prefix ${ID}_t0 --audio_format wav
```

- Make 3 takes per line. It sometimes adds a stray word at the start, so check the word timestamps and trim it.
- It sometimes says "free" for "three".
- `pick.py` and `polish.py` work on its output too. The takes are named `<id>_t<n>_000.wav`.
- Dia 1.6B was also tested, and it was unreliable: it clipped the endings, rambled, and dropped its th-sounds. Don't use it.
