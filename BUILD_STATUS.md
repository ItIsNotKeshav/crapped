# Build status: WhatsApp Chat Wrapped 2026

Snapshot: 2026-12-07 ~20:35. Spec: `PRD Wrapped 2026.md`. Agents: `.claude/agents/*.md`.

## Done (verified)
- Scaffold: Vite 6 + React 19 + TS 5.9 + Tailwind 4 + framer-motion + Vitest 3, CSP injected at build (`vite.config.ts`). Vite 6, not 8, because local Node is 20.18 (Vite 7/8 need 20.19+).
- Shared contract: `src/types.ts`. Every module builds against it. Song fields `vibe`/`mood`/`year` are optional (PRD phase 7 update).
- Phase 1 parser (`src/parser`): 152 tests green, 40k msgs in ~0.3s.
- Phase 2 stats + titles + roasts (`src/stats`): 91 tests green, 40k msgs in ~0.2s.
- `src/data/titles.json` written.
- Model downloaded to `public/models` (130 MB) and ORT runtime to `public/ort` (both gitignored).

## In progress when snapshot taken (background agents)
- roast-writer: `src/data/songs.json` (~150 starter songs, well-known, Punjabi = 'pa'), `vibes.json`, and the stopword and swear lists. It has no Bash, so validate the JSON afterwards against the schemas in `src/types.ts`.
- ai-worker (phase 5, `src/ai`): runAi/computeFallbackAi/buildAiInput. Late spec change: one song loader + scorer in `src/ai` that can merge the per-language files under `src/data/songs/`, scores on tags + mood when present, embeds the vibe line only if it exists, and always generates the reason at match time.
- story-ui (phase 3, `src/app`, `src/ui`): screens, story cards, pipeline worker. Cards are built as `(ctx, still)` components in a 360x640 CardFrame plus a card registry, so phase 4 can export at pixelRatio 3.

If a session ended mid-run: check each area with `npx tsc -b` and `npx vitest run src/<area>`, then re-dispatch the matching agent to finish (it can read its existing files).

## Remaining
1. Phase 4, share-cards agent: html-to-image export of any registry card at 1080x1920 (off-screen still render), Web Share API with download fallback, filename `wrapped-2026-<name>-<card>.png`, message-text toggle respected, fill the share-button slot in the story chrome.
2. Phase 6: privacy-perf-auditor (read-only report), then route the fixes to the owning agents. Run `npm run build`, `npx vitest run`.
3. Phase 7, song catalogue (last): scripts in `scripts/songs/` that use `scripts/songs/data/spotify_tracks.csv` (user's dataset, gitignored) plus a one-time Last.fm/MusicBrainz pull (`npm run songs:pull`, raw data gitignored in `scripts/songs/raw/`), and `npm run songs:build` that writes committed `src/data/songs/<lang>.json`. Starter songs.json becomes `scripts/songs/manual.json`. Needs from the user: `LASTFM_API_KEY` in `.env.local`, and the list of regional languages (default: pa, ta, te, bn, mr, ml, kn, gu).
4. README with run/deploy steps (`npm run fetch-model` for the AI model).

## Gotchas
- Write/Edit tools and bash heredocs here turn `\uXXXX` into literal invisible chars and `\\` into `\`. Use `\u{XXXX}` with the regex `u` flag, and keep sources ASCII.
- Timestamps are floating wall-clock (`Date.UTC`); always use `getUTC*`.
- Nothing is committed yet; the user hasn't asked for commits.
