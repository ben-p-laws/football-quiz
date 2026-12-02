# Voice and script research (2026-12-01)

Ben: scripts don't flow or sound like a football fan; the voice is too generic-AI. Sources are mostly vendor and affiliate blogs, so treat them as directional.

## Voice
- **Robotic is mostly a script problem.** Headline fragments, digits and full-stop lists come back staccato from any voice. Rewrite for the ear: whole sentences, commas, numbers as words, contractions, connectives, no dashes, "..." for beats. Pauses over 0.2s inside a sentence are what people hear as "AI". ([natural-voice skill, MIT](https://github.com/wael-wq/natural-voice-skill))
- **Format the script well:** a good script in a decent voice sounds about 2x more real than a perfect voice reading flat text. Vary sentence length. ([VideoShufflr](https://videoshufflr.com/blog/posts/best-ai-voiceover-tools-faceless-channels-2026.html))
- **Paid tools:** ElevenLabs is the consensus pick for realism; Fish Audio is the cheaper, more animated pick for social. ElevenLabs Starter is about $5-6/month for 30k characters with commercial use, which covers a daily 30s video easily. ([Fish vs ElevenLabs](https://diyai.io/ai-tools/audio-generation/fish-audio-vs-elevenlabs/), [ElevenLabs pricing](https://dev.to/techsifted/elevenlabs-pricing-2026-plans-credits-and-api-costs-explained-1549))
- **Free and local on this M1:** Chatterbox (MIT; its makers report a 65% blind-test preference over ElevenLabs Turbo), Qwen3-TTS (VoiceDesign: describe a voice in words; clone from about 3s), and Kokoro (small, flat). All run through mlx-audio in `tools/mlx/.venv`. ([Cartesia comparison](https://www.cartesia.ai/learn/open-source-tts), [mlx-audio](https://github.com/Blaizzy/mlx-audio))
- **ElevenLabs v3/v4 tags:** use one tag per beat ([excited], [laughs], [sighs]), never stacked. Accent tags are unreliable, so use a voice that's native to the accent. ([OmniArt](https://omniart.studio/blog/tutorials-how-to-guides/eleven-v3-audio-tags-guide))

## Script and structure
- **Hook, body, CTA**, with a visual change every 2-3s. Put a pattern interrupt around the midpoint, because drop-off clusters at 40-70% of runtime. Open loops tease the payoff. ([ShortGenius](https://shortgenius.com/blog/script-writing-techniques), [SocialGPT](https://gpt.social/blog/how-to-script-short-form-videos-2026))
- **Football quiz formats that travel:** "can you name" challenges, "name all N", career-path guesses, a countdown of 2-3s per item, "comment your score". Comments come from banter and debate over the answer. ([GhostShorts](https://ghostshorts.com/blog/how-to-make-quiz-videos-for-tiktok-and-youtube-shorts-2026), [TikTok #footballquiz](https://www.tiktok.com/tag/footballquiz), [We Are Brighton](https://www.wearebrighton.com/newsopinion/what-to-post-engagement-driving-football-instagram-captions-for-every-game/))
- **Write for the ear:** contractions, fragments only on purpose, sentences under about 15 words, read it aloud. ([Christy Tucker](https://www.christytuckerlearning.com/voice-over-scripts-writing-style-tips/), [NPR](https://www.npr.org/2023/02/17/1156597697/how-to-write-script-speech-podcast-voice))

## Skills found
- natural-voice (wael-wq, MIT): the best method found, written for ElevenLabs but the rewrite rules apply to any engine. Not installed yet; waiting for Ben's OK.
- skill-tts (captjt, MIT): a multi-provider render pipeline with no humanising method. Skipped.
- ai-voiceover-scripter (SkillHQ, €5, no licence): SSML/breath markup only. Skipped.
- NoizAI voice workflow: marketing copy only. Skipped.
- No strong football or quiz script skill exists, so the rules live in agent.md (Voiceover script).
