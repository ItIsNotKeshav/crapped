# Build status: WhatsApp Chat Wrapped 2026

Snapshot: 2026-12-07 ~20:35. Spec: `PRD Wrapped 2026.md`. Agents: `.claude/agents/*.md`.

## Done (verified)
- Scaffold: Vite 6 + React 19 + TS 5.9 + Tailwind 4 + framer-motion + Vitest 3, CSP injected at build (`vite.config.ts`). Vite 6, not 8, because local Node is 20.18 (Vite 7/8 need 20.19+).
- Shared contract: `src/types.ts`. Every module builds against it. Song fields `vibe`/`mood`/`year` are optional (PRD phase 7 update).
- Phase 1 parser (`src/parser`): 152 tests green, 40k msgs in ~0.3s.
- Phase 2 stats + titles + roasts (`src/stats`): 91 tests green, 40k msgs in ~0.2s.
- `src/data/titles.json` written.
- AI model: `npm run fetch-model` → `public/models` (129 MB); `predev`/`prebuild` copy ORT → `public/ort` (both gitignored). Worker uses its own origin as transformers.js `remoteHost` (URL `localModelPath` breaks tokenizer loading in 4.x). Deployed and verified live 2026-12-08.
- Saved Wrapped file (`src/app/wrappedFile.ts`): Save file on the picker → `wrapped-2026-<chat>.json` (stats + AI results, opaque member ids, no messages); opening it on the landing page goes straight to the picker with AI ready. Strict import validation. Verified in the browser: demo → save → start over → open → story plays with model results. See `HANDOFF.md`.
- Model download waits for a "Get it" tap on phones, mobile data or data saver (`modelNeedsConsent`), unless already cached. Verified at 375x812.
- Spam filter: `src/parser/spam.ts` (>30 identical messages in a row → 1) + `SPAM_REPEAT_MAX` in stats (word/emoji repeated >30 times in one message → 1). Tests: 361 pass.

## In progress when snapshot taken (background agents)
- roast-writer: `src/data/songs.json` (~150 starter songs, well-known, Punjabi = 'pa'), `vibes.json`, and the stopword and swear lists. It has no Bash, so validate the JSON afterwards against the schemas in `src/types.ts`.
- ai-worker (phase 5, `src/ai`): runAi/computeFallbackAi/buildAiInput. Late spec change: one song loader + scorer in `src/ai` that can merge the per-language files under `src/data/songs/`, scores on tags + mood when present, embeds the vibe line only if it exists, and always generates the reason at match time.
- story-ui (phase 3, `src/app`, `src/ui`): screens, story cards, pipeline worker. Cards are built as `(ctx, still)` components in a 360x640 CardFrame plus a card registry, so phase 4 can export at pixelRatio 3.

If a session ended mid-run: check each area with `npx tsc -b` and `npx vitest run src/<area>`, then re-dispatch the matching agent to finish (it can read its existing files).

## Phase 3 UI (built 2026-12-07/08, awaiting user approval)
- Screens: `src/ui/screens` (Landing, Setup incl. DD/MM prompt + merge/rename, Picker), flow in `src/app/App.tsx`. "Try a demo chat" (`src/ui/demo.ts`, made-up Hinglish group) runs the real parser/stats/AI pipeline.
- Four skins (`src/ui/skins.ts`), each with its own display face, field shader, transition, entrance and soundtrack: Riso (halftone, Bricolage Grotesque, light + Riso Night), Orbit (light-streak rings, Unbounded, dark only), Swiss (gradient bloom on a 4-column grid, Inter Tight throughout, light + Swiss Night), Ember (misty horizon, Fraunces, dark only). The style is picked on the picker and locked for the whole story (no switcher or theme toggle inside a story). Global light/dark toggle (`ThemeToggle`) on the app screens, saved in localStorage (UI preference only, no chat data).
- "Which one is you?" on the picker (optional). The choice is React state only: never persisted, cleared on start over and on every rebuild. It adds a "Your Wrapped" play tile, YOU tags on the group leaderboard and titles, and "You" wording in DM cards.
- Member stories gained "Your people" (who you reply to / tag most, who has you as their go-to reply, top duo) and "Where you stand" (rank among eligible members on messages, laughs, after-midnight share, reply speed, words per text). Logic in `src/ui/story/relations.ts` (tested).
- Two-person chats get their own 12-card "Our Wrapped" story (`cards/dm.tsx`, `DM_CARDS`): split, who texts first / last word, activity, reply speed, late nights, signature emojis, vibe, song, duo title (rules in `src/ui/story/duo.ts`, tested), summary. Member stories in a DM drop rank, Text Twin, people and standing cards. Landing has a demo DM alongside the demo group.
- Deployed: production https://chat-wrapped-2026.vercel.app serves the latest build (2026-12-08, `assets/index-CzqX-reF.js`: 4 skins, "which one is you", DM story, Fraunces Ember) via `npx vercel deploy dist --prod --yes --project chat-wrapped-2026`. The AI model (118 MB ONNX) is live too, verified on the live site ("Vibes, twins and songs ready"), and so is the spam filter. Rollback: see `HANDOFF.md` → Deploys and rollback. Full handoff: `HANDOFF.md`; plain-English analysis explainer: `HOW_YOUR_CHAT_IS_ANALYSED.md`.
- One WebGL shader for all backgrounds, pointer-reactive: `src/ui/shader/Field.tsx`.
- Procedural soundtrack per skin + in-key card SFX: `src/ui/audio`. The AudioContext clock drives card timing (cards = N bars), progress bars and the beat pulse. Lobby bed (energy 0) plays on setup/picker.
- Cards: `src/ui/story/cards`, order/field/energy in `src/ui/story/registry.ts`, shared motion + interactions in `src/ui/story/kit.tsx`. Cards accept `still` for phase-4 export.
- `src/ai/__scratch__` probes are excluded from tsc and vitest (they need the downloaded model).
- Dev only: `npm run dev`; check CSP with `npm run build && npm run preview`.

## Remaining
1. Phase 4, share-cards agent: html-to-image export of any registry card at 1080x1920 (off-screen still render), Web Share API with download fallback, filename `wrapped-2026-<name>-<card>.png`, message-text toggle respected, fill the share-button slot in the story chrome.
2. Phase 6: privacy-perf-auditor (read-only report), then route the fixes to the owning agents. Run `npm run build`, `npx vitest run`.
3. Phase 7, song catalogue (last): scripts in `scripts/songs/` that use `scripts/songs/data/spotify_tracks.csv` (user's dataset, gitignored) plus a one-time Last.fm/MusicBrainz pull (`npm run songs:pull`, raw data gitignored in `scripts/songs/raw/`), and `npm run songs:build` that writes committed `src/data/songs/<lang>.json`. Starter songs.json becomes `scripts/songs/manual.json`. Needs from the user: `LASTFM_API_KEY` in `.env.local`, and the list of regional languages (default: pa, ta, te, bn, mr, ml, kn, gu).
4. README with run/deploy steps (`npm run fetch-model` for the AI model) and screenshots of each screen/skin, once the user approves the UI.

## Gotchas
- Write/Edit tools and bash heredocs here turn `\uXXXX` into literal invisible chars and `\\` into `\`. Use `\u{XXXX}` with the regex `u` flag, and keep sources ASCII.
- Timestamps are floating wall-clock (`Date.UTC`); always use `getUTC*`.
- Nothing is committed yet; the user hasn't asked for commits.
