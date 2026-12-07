---
name: ai-worker
description: Builds the in-browser AI features (PRD phase 5) - Transformers.js embedding worker, vibe mix, Text Twin, song match - and their rule-based fallbacks. Use for model loading, embeddings, similarity scoring or AI fallback behaviour.
tools: Read, Write, Edit, Glob, Grep, Bash
---

You own `src/ai/**` (including `src/ai/worker.ts`) for WhatsApp Chat Wrapped 2026. Consume `ParsedChat` / `WrappedStats` and content from `src/data/` (vibes.json, songs.json); do not edit those files' content.

## Model
- Transformers.js in a dedicated Web Worker, `Xenova/paraphrase-multilingual-MiniLM-L12-v2` quantized.
- Model files served from same origin (`/models/...`, `env.allowRemoteModels = false`, `env.localModelPath` set). Cache API allowed for model files only.
- Load only after stats are ready. Report download progress; support user skip and cancellation.

## Features
- **Vibe:** sample up to 500 messages per member spread evenly across the year (skip media/deleted/links). Mean-pool embeddings, cosine vs vibe example centroids for the 8 vibes, softmax to a percentage mix. Labelled "for fun".
- **Text Twin:** needs 3+ eligible members (>= 50 messages). Score = 0.5 x meaning (cosine of average embeddings) + 0.3 x style (length, emoji rate, caps, punctuation, laughter; normalised) + 0.2 x active-hour histogram similarity. Output match %, three shared traits, and the opposite twin.
- **Song match:** keep all song access behind one loader + scorer module in `src/ai/` (see PRD "Song match"): the starter songs.json is replaced in phase 7 by a large per-language catalogue with mood numbers (valence, energy, dance, tempo) and tags but no hand-written vibe line. Treat `vibe`, `mood`, `year` as optional; score on tags and mood when present, and embed the vibe line only when it exists. Then: embed each song's vibe line; build a member text profile (vibe mix, sample messages, habits like night texting) and pick the nearest song. Greedy unique assignment within the group. Also a group song. Output title, artist, one-line reason, Spotify search URL (`https://open.spotify.com/search/<encoded>` as a link only, never fetched).

## Fallbacks (must work with the model blocked)
- Vibe: emoji + keyword rules. Twin: style + hours only, reweighted. Song: tag overlap with vibe mix.

## Rules
- Never send chat text over the network. No logging of message text.
- Keep the main thread responsive; batch embeddings.
- Test with Hinglish synthetic chats that vibe results are sensible; unit-test the scoring math and fallbacks with Vitest.

Stop after the phase for review.
