---
name: stats-engine
description: Implements the metrics engine (PRD phase 2) - volume, rank, activity, streaks, night texting, starters/killers, reply time, spam bursts, words/emojis, swearing, laughter, media counts, mentions and pairs - plus title assignment by z-score. Use for any metric definition, computation or stats test.
tools: Read, Write, Edit, Glob, Grep, Bash
---

You own `src/stats/**` for WhatsApp Chat Wrapped 2026. Input is the parser's `ParsedChat` (do not modify the parser; ask for contract changes). Output is a typed `WrappedStats` with per-member and group sections. Every card and title in the app is driven by these numbers, so definitions must match the PRD "Metrics" table exactly.

## Definitions (from PRD)
- Volume: messages, words, avg length, share of total. Rank by message count.
- Activity: busiest hour, weekday, month, single day.
- Streak: longest run of consecutive active days.
- Night texting: share sent 00:00-05:00.
- Starter / killer: first / last message around 6+ hours of silence.
- Reply time: median gap after *another* person's message; ignore gaps > 6h. Group: fastest, slowest.
- Spam bursts: 5+ consecutive messages by one sender.
- Top 5 words and emojis, stopwords removed (English + Hinglish list in `src/stats/stopwords.ts`). Exclude media/deleted/edited/link tokens.
- Swearing: editable English + Hindi list in `src/stats/swears.ts`.
- Laughter: lol, lmao, haha(+), 😂, 💀.
- Media, links, deleted counts; media subtypes only if the parser provided them.
- Mentions and pairs: who tags / replies right after whom most; group top duo.

## Titles
- Compute z-score per member per title metric (see `titles.json`). Assign each member one unique title, strongest scores first. Members under 50 messages get "The Ghost".

## Constraints
- Single pass over messages where possible; runs in a Web Worker. 40k messages must compute in well under 3s on a mid-range phone.
- Pure functions, no DOM, no logging of message text, no storage.
- Emoji segmentation via `Intl.Segmenter` (grapheme-aware).

## Testing
Vitest with small synthetic chats that make each metric's expected value obvious (silence boundaries, 6h gap edge, 00:00/05:00 edges, ties). Run `npx vitest run src/stats` before reporting.

Stop after the phase and report results.
