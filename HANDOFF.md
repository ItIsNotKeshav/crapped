# Handoff: WhatsApp Chat Wrapped 2026

**Start here.** This is the single source of truth for picking the project up on a new machine or in a new Claude Code session. `CLAUDE.md` points here. `BUILD_STATUS.md` is the older chronological log; this file supersedes it.

Last updated: 2026-12-08 ~15:00 IST. Nothing was in flight at the end of the session; the TODO queue in section 3 is where to continue.

---

## 1. What it is

A static website. You drop in a WhatsApp chat export (`.txt` or `.zip`) and get a Spotify-Wrapped-style story for the year: one for the whole group, one for each person, and a separate "Our Wrapped" for a one-on-one chat. **Everything runs in the browser.** There is no backend and no analytics, and chat text never leaves the device.

- Live (older build, from before this session's work): https://chat-wrapped-2026.vercel.app (Vercel project `chat-wrapped-2026`, account `itisnotkeshav`).
- Repo: `megautam18/crapped`. `main` holds "Build 1" plus the teammate's PR #1 (UI, AI, DM stories). This session's work is on the branch described in section 9.

## 2. The spec (PRD summary)

The full spec is `PRD Wrapped 2026.md` in the project root. It is **gitignored on purpose**, so you may not have it. Ask the owner for it. The essentials:

- **Goals:** upload to first story card in < 10 s for 40,000 messages on a mid-range phone (AI may load later); mobile-first; shareable 1080x1920 PNG cards; funny, specific roasts backed by real numbers.
- **Non-goals:** accounts, backend, database, cloud AI APIs, analytics, reading media, matching people outside the chat.
- **Privacy:** chat data only in memory. Nothing chat-derived goes in localStorage, IndexedDB, URLs or logs. Fonts, model and scripts are same-origin. CSP has `connect-src 'self'`. Model files may be cached.
- **Phases:** 1 parser, 2 stats, 3 story UI, 4 share cards, 5 AI (vibe, Text Twin, song), 6 privacy/perf audit, 7 song catalogue. All seven are built (see section 3 for the remaining fixes).
- **Done when:**
  - Android + iPhone exports parse correctly.
  - No out-of-year message is counted.
  - 40k messages show stats in < 10 s on a mid-range phone.
  - No request carries chat data.
  - It works with the AI model blocked.
  - Hinglish chats give sensible vibes.

  The audit (section 6) passed all but the 40k timing for groups of 25+ members.

## 3. Status and what's left (the queue)

### Done
- Phases 1-5 and 7, plus extras: 4 skins, a WebGL shader, a procedural soundtrack, DM story, "Which one is you?", saved Wrapped file, spam filter, model consent on phones.
- Phase 4 share cards (`src/share/**`).
- **UI audit fixes (done 2026-12-08 ~14:50, verified in headless Chrome on `npm run preview` with the production header CSP).** No CSP violations; the pipeline worker parsed the demo; the AI model ran to "Vibes, twins and songs ready" (46 s, no fallback).
  - M1 (`Field.tsx`, `Picker.tsx`): 30 fps cap. No drawing while paused, off-screen or in a hidden tab. DPR ≤ 1.5 on touch. Two-pass halftone, about 8x cheaper on the GPU. `preserveDrawingBuffer` removed. The picker's skin tiles are static (`FieldStill`), with 0-1 live contexts (was 5-6).
  - L6: `--pulse` is written only on Orbit/Ember accent text, quantised. Story style recalc dropped from about 45 to about 5 ms/s.
  - L7: on touch devices `.glass` uses a solid fill instead of backdrop blur.
  - M2: the saved file stores exactly the card's 80-grapheme snippet (`src/ui/snippet.ts` is the single source).
  - L1: saved-file name never contains phone digits.
  - Saved-file validator supports optional `eras`/`moments` (round trip and old files tested).
  - 476 tests green at that point. Minor: there is no favicon (`/favicon.ico` 404). Not verified on real phones.
- Phase 6 audit, with most of its fixes.
- Content: 155 starter songs, gender-neutral Hinglish roasts, and the eras/moments copy (`src/data/eras.json`, `src/data/moments.json`).
- **Phase 7 song catalogue (done 2026-12-08 14:40).** 5,300 songs in `src/data/songs/{en,hi,pa,ta,te}.json`: en 2000, hi 1500, pa/ta/te 600 each. 1.2 MB raw, 207 KB gzip, lazy-loaded. Built from the 155 manual songs (they win duplicates and keep their vibe lines), the Spotify dataset, and MusicBrainz/ListenBrainz. The loader globs only `src/data/songs/*.json`. Greedy song assignment was sped up (100 members: 149 ms → 11 ms). `npx vitest run src/ai scripts/songs` passes (141 tests). Details: `scripts/songs/README.md`.
  - **Pull was stopped early on purpose:** stage 8 (release languages) reached 28/141 batches; stage 9 (resolving the dataset's 558 `indian`/`pop-film` tracks) didn't start. To finish (~25-30 min, rate-limited): `npm run songs:pull` (resumes from `scripts/songs/raw/`, which needs the owner's cache or a fresh pull), then `npm run songs:build`. Needs `scripts/songs/data/spotify_tracks.csv` from the owner.
  - **Known quality issues (optional follow-ups):**
    - Many MusicBrainz songs have no usable crowd tags, so they fall back to per-language default tags. ta/te lean dramatic/romantic; pa leans hype/party. Planned fix: tags from title words and the artist's average mood from the dataset.
    - About 1,100 dataset tracks were moved to hi/pa/ta/te by their artist's usual language. A few are wrong: crossover artists like KSHMR and Hanumankind land in `hi`, and Brazilian "BK" landed in `pa`.
    - planner/dry/spammy/nerdy tags are rare outside the manual list.
    - Credit MusicBrainz (tags are CC BY-NC-SA).
  - Bundle impact: the main chunk is unaffected (songs load lazily); 561.6 KB / 183.6 KB gzip at the end of the session.

- **Eras + moments data (done 2026-12-08 ~15:00).** `computeStats` always fills `group.eras/moments` and every member's `eras/moments` (arrays, never undefined).
  - Code: `src/stats/eras.ts` (weekly features → exact DP split into 2-4 eras ≥ 4 weeks, BIC-style choice of k, traits vs the entity's own year, log-odds `topWord` excluding names/stopwords/swears/laughs), `moments.ts`, `log.ts` (compact per-message record, no text), `vibeLexicon.ts` (reads `src/data/vibes.json`). Tunables are exported from `src/stats/index.ts` (`ERA_MIN_WEEKS`, `MEMBER_ERA_MIN_MESSAGES`, `NIGHT_SUMMIT_MIN`, ...).
  - 130 stats tests; cost +15-80 ms on 40k messages.
  - **Perf-test margin is thin:** the 40k stats perf test reads 806-848 ms against its 1000 ms limit when the whole suite runs in parallel. Rerun before assuming a regression.

### State at the end of this session (2026-12-08 ~15:00)
Nothing in flight. `npx tsc -b` clean, `npx vitest run` 495/495 (31 files), `npm run build` OK (main chunk 561.6 KB / 183.6 KB gzip; songs are separate lazy chunks). Everything is committed on branch `handoff-dec8`.

### TODO, in order
1. **H1 (the last failing audit item; fixes "Done when" #3 for big groups).** The instant rules AI runs on the main thread, and twice: once at `src/app/App.tsx` (`computeFallbackAi`, ~line 189) and again inside `runAiWith` (`src/ai/client-core.ts` ~77). That's 1.3 s for 25 members and 2.4 s for 150 in desktop Node, 4-6x more on a phone. Fix:
   - (a) compute the rules results in the pipeline worker (`buildWrapped` in `src/app/pipeline.worker.ts`) and add them to `BuildResult`;
   - (b) pass that result into `runAiWith` instead of recomputing;
   - (c) speed up `sampleVibeEvidence` in `src/ai/vibe.ts` (~74-89) with one `Map<token, hits>` for single-word keywords plus one combined regex for phrases;
   - (d) fix the stale comment at `src/ai/worker.ts:31` ("defence in depth on top of the CSP");
   - (e) optional: also wait for consent when `navigator.deviceMemory` ≤ 4 (iOS tabs can be killed with the 118 MB model).

   Agent: `ai-worker` (it also touches src/app). Verify with a 25- and 150-member synthetic chat; the audit's generator is described in section 6.
2. **Era and moment cards (approved feature).** The data contract is in `src/types.ts` (`Era`, `EraTrait`, `Moment`, `MomentKind`, `GROUP_MOMENT_KINDS`, `MEMBER_MOMENT_KINDS`, `ErasFile`, `MomentsFile`). The copy lives in `src/data/eras.json` (14 traits × 5 savage/5 mild names, plus `withWord` templates using `{word}`) and `src/data/moments.json` (11 kinds × 4 savage/4 mild `{headline, sub}`). Build:
   - a "Your year in eras" card for the group and for members who have eras (a timeline of 2-4 eras with name, dates, top word, top emoji, top sender);
   - moment cards ("14 Feb, 2:47am: 600 messages").

   Title-case `{word}` ("The Goa Era"). Fill `{group}` with "the group" or "the chat". Use the roast level for savage/mild. **Trim plain metric cards** so the member story is about 12 cards: fold volume/rank/activity/streak/habits into moment cards. Goal: Wrapped-style moments, not a stats dashboard. Add the cards to `src/ui/story/registry.ts` with `still` support (needed for share export). Agent: `story-ui`.
3. **Final verification:** `npx tsc -b`, `npx vitest run`, `npm run build`. Then `npm run build && npm run preview` (preview serves the production security headers) and check in a browser: demo chat, both workers run with no CSP errors, the model loads from /models and /ort ("vibes, twins and songs ready"), and share exports a 1080x1920 PNG.
4. **README:** setup (`npm install`, `npm run fetch-model`), dev/test/build, `songs:pull`/`songs:build`, deploy, privacy summary. `README.md` is still a placeholder.
5. **Owner/humans:** test on real phones (iOS Safari share sheet, audio, speed on a mid-range Android, model download on mobile data), then deploy (section 8).

### Nice to have (not started)
- Main bundle is 553 KB min / 180 KB gzip; most of it is React + framer-motion + app code. Try framer-motion `LazyMotion`.
- "Superlatives inside the group" cards ("You laughed more than 100% of this group").
- Some old Hinglish roast lines still mention "group" in passing; fine in groups, slightly odd in DMs.
- Year-first date exports (`2026-03-12`, used in Swedish/Chinese/Japanese locales) aren't supported by the parser.

## 4. Decisions made (not written anywhere else)

- **Node 20.18 locally → Vite 6 + Vitest 3** (Vite 7/8 need Node 20.19+). If you have Node 22, upgrading is possible but not required.
- **Shared contract** lives in `src/types.ts`. Modules build against it; change it deliberately and update all consumers.
- **Time convention:** timestamps are floating wall-clock `Date.UTC(...)`, so always use `getUTC*`.
- **Song catalogue source:** **Last.fm is out** (the owner considers it paid). The catalogue uses the user's Spotify Tracks dataset (`scripts/songs/data/spotify_tracks.csv`, gitignored, ask the owner; Kaggle/HF "spotify-tracks-dataset" by maharshipandya) plus a one-time **MusicBrainz + ListenBrainz** pull (free, no key). **Languages: en, hi, pa, ta, te only.** The pull runs by hand once per release; raw responses are cached in `scripts/songs/raw/` (gitignored), and `npm run songs:build` writes the committed `src/data/songs/*.json`. The app never fetches songs at runtime. The 155 hand-written starter songs live in `scripts/songs/manual.json` and always win duplicates. **Licence:** MusicBrainz tags are CC BY-NC-SA, so the app must stay non-commercial.
- **Roast boundaries.** Savage is the default; Mild is optional.
  - Savage allows profanity, Hindi gaalis, crude humour, sexual innuendo and generic God/prayer jokes.
  - Savage still has no slurs, no graphic sexual content, and nothing demeaning a specific religion, caste, ethnicity, gender identity, sexuality or disability.
  - Mild is clean and roasts only chat behaviour.
  - Hinglish lines are **gender-neutral** ("aa gaye", "karte ho"), because the templates are filled with any member's name.
- **Eras + moments** were approved by the owner as the next feature (to make it feel like Wrapped, not a chat analyzer).
- **Security headers:** a `<meta>` CSP doesn't cover Web Workers, so `vite.config.ts` also emits `dist/vercel.json` with real headers (CSP incl. `worker-src 'self'`, `frame-ancestors 'none'`, nosniff, `Referrer-Policy: no-referrer`, `Permissions-Policy` with `web-share=(self)`). `vite preview` sends the same headers. If you deploy somewhere other than Vercel, port those headers.
- **Chat size limit:** 50 MB (`MAX_CHAT_BYTES`); a 40k-message export is 3-6 MB.
- **Commits:** the owner decides when to commit/deploy. Never commit real chat exports (gitignored patterns: `*.zip`, `_chat.txt`, `WhatsApp Chat*.txt`, `/chats/`).

## 5. Architecture

### Stack
Vite 6, React 19, TypeScript 5.9, Tailwind 4, framer-motion, Vitest 3. Web Workers run the pipeline and the AI. `@huggingface/transformers` 4 (ONNX Runtime Web, WASM) runs the optional on-device model. `@zip.js/zip.js` reads zips. `html-to-image` exports cards. Fonts are self-hosted via `@fontsource`.

### Commands
| Task | Command |
|---|---|
| Install | `npm install` |
| AI model (once per checkout, ~129 MB, gitignored) | `npm run fetch-model` |
| Dev server | `npm run dev` (runs `predev`, which copies ORT wasm to `public/ort/`) |
| Tests | `npx vitest run` (the real-model tests skip without `public/models`) |
| Typecheck | `npx tsc -b` |
| Build | `npm run build` (writes `dist/` incl. `vercel.json`) |
| Preview with production headers | `npm run build && npm run preview` |
| Song catalogue | `npm run songs:pull` (network, once), then `npm run songs:build` (offline). See `scripts/songs/README.md` |
| Deploy | `npx vercel deploy dist --prod --yes --project chat-wrapped-2026` |

### Data flow
```
File (.txt/.zip)
  └─ src/app/pipeline.ts ──► pipeline.worker.ts (Web Worker)
        readChatFile → parseChatText → (user: DD/MM?, merge/rename senders) → applySenderMap
        → selectYear (+ spam filter) → computeStats (+ titles, roasts, eras, moments) → buildAiInput
  ◄── WrappedStats + AiInput (memory only)
  App.tsx: computeFallbackAi (instant rule results; see TODO H1) → Picker
        └─ runAi (src/ai/client.ts) ──► src/ai/worker.ts (Web Worker, optional model)
              results replace the rule results when done; Skip / failure / timeout keep the rules
  Picker → Story (src/ui/story/Story.tsx) with GROUP_CARDS | DM_CARDS | memberCards(dm)
        └─ ShareButton → src/share (lazy chunk) → 1080x1920 PNG → Web Share / download
```

### File map
| Area | Path | Notes |
|---|---|---|
| Shared types | `src/types.ts` | Contract for every module. |
| Parser | `src/parser/` | `readChatFile` (zip, only the chat entry is decompressed, 50 MB guard), `clean`, `lineFormats`, `dateOrder`, `classify`, `phone` (masking), `senders` (merge map), `selectYear`, `spam`, `title`. |
| Stats | `src/stats/` | `compute.ts` (all metrics), `activity`, `text`, `mentions`, `titles` (z-score assignment + thresholds), `roast`, `format`, `constants.ts`, eras/moments modules (IN FLIGHT). Word lists: `stopwords.ts`, `swears.ts`. |
| AI | `src/ai/` | `client.ts`/`client-core.ts` (main-thread runner: never rejects, 90 s stall timeout), `worker.ts`, `engine.ts`, `rules.ts` (fallback), `vibe.ts`, `twin.ts`, `songs.ts` (the single song loader + scorer: tags + mood + language), `input.ts`, `config.ts`. |
| Content | `src/data/` | `titles.json` (21 titles), `vibes.json` (8 vibes), `eras.json`, `moments.json`, `songs/<lang>.json` (generated). |
| Song scripts | `scripts/songs/` | `pull.mjs`, `build.mjs`, `lib.mjs`, `manual.json`, README. `data/` and `raw/` are gitignored. |
| App shell | `src/app/App.tsx`, `pipeline*.ts`, `wrappedFile.ts` | Screens, skin, night mode, `meId`, music, AI state, saved file. |
| Screens | `src/ui/screens/` | Landing (upload, demo group/DM), Setup (DD/MM, merge/rename, roast level, show-text toggle), Picker, ThemeToggle. |
| Story | `src/ui/story/` | `Story.tsx` (player), `kit.tsx`, `registry.ts` (card order), `types.ts` (`StoryCtx`), `cards/{group,member,dm,shared}.tsx`, `relations.ts`, `duo.ts`. |
| Share | `src/share/` | `ShareButton.tsx` (light), lazy `exportCard.tsx` (off-screen `still` render, WebGL snapshot `field.ts`, `fonts.ts`), `filename.ts`, `deliver.ts`. |
| Look | `src/ui/skins.ts`, `src/index.css`, `src/ui/shader/Field.tsx`, `src/ui/audio/` | 4 skins, one WebGL shader, procedural soundtrack = the story clock. |
| Build | `vite.config.ts` | CSP meta + `vercel.json` headers + drops the unused ORT asyncify wasm. |

### Stories
- **Group (`GROUP_CARDS`, 12)**: intro, totals, leaderboard, activity, top duo, two awards cards, words, vibe, anthem, drumroll, titles.
- **Member (`memberCards(dm)`, 15)**: intro, volume, rank, activity, streak, habits, words, vibe, Text Twin, "Your people", "Where you stand", song, drumroll, title, summary. TODO 2 trims these to about 12 using moments.
- **DM (`DM_CARDS`, 12)**: used when exactly 2 members are left after the year filter.
- **"Which one is you?"** (`meId`) is React state only, never persisted.

### Skins, audio, shader
- Skins: Riso, Orbit, Swiss, Ember. You pick one on the picker and it's locked for the whole story. Light/dark is saved in localStorage (UI only, no chat data).
- The AudioContext clock drives card timing: cards last N bars, and manual navigation lands on beat. Mobile needs a user gesture before audio starts.

### AI model
- `Xenova/paraphrase-multilingual-MiniLM-L12-v2` (q8), served from the site's own `/models/` and `/ort/`.
- The worker sets transformers.js `remoteHost` to its own origin (a URL `localModelPath` breaks tokenizer loading in 4.x).
- The model downloads on demand after stats, shows progress and Skip, and waits for a "Get it" tap on phones, mobile data or data saver.
- Any failure falls back to the rules results.

### Saved Wrapped file
- `src/app/wrappedFile.ts` serialises stats + AI results with opaque member ids (`m0`, `m1`…). It holds no AiInput samples, no `meId`, and the first message only as the 70-char card snippet when "Show message text" is on (M2, IN FLIGHT).
- Import is strict: 2 MB cap, unknown keys rejected, song links must be `https://open.spotify.com/search/…`.

## 6. Phase 6 audit (2026-12-08)

The audit passed on privacy and Done-when #1, #2, #4, #5 and #6 (Hinglish vibes 8/8 correct with rules and with the real model). Done-when #3 failed for groups of 25+ (H1).

**Pipeline timings for 40k messages in desktop Node:** worker total about 0.3-0.6 s; rules AI 0.35 s for 8 members, 1.3 s for 25, 2.4 s for 150.

**Fixed:**
- H2: header CSP for workers + `vercel.json`.
- L2: unused 27 MB wasm dropped.
- L3: export code lazy.
- L4: `worker-src 'self'`.
- L5: 50 MB guard.
- L8: exports gitignored.

**Also fixed (UI agent):** M1, M2, L1, L6, L7 (see section 3). **TODO:** H1.

**Synthetic test exports:** generate them with `src/parser/__fixtures__/generate.ts`. Never use real chats.

## 7. Working with the agents

Specialist agent definitions are in `.claude/agents/`. Use them through Claude Code's Agent tool, with one agent per area:
- `parser-engineer`: `src/parser`
- `stats-engine`: `src/stats`
- `roast-writer`: `src/data` content and word lists; has no Bash, so validate its JSON with node
- `ai-worker`: `src/ai`, song scripts
- `story-ui`: `src/ui`, `src/app`
- `share-cards`: `src/share`
- `privacy-perf-auditor`: read-only

Tips that saved time:
- Give each agent the exact files it owns, tell it what others are editing at the same time, and forbid `npm install` while agents run in parallel.
- To save usage, set `model: sonnet` in an agent's frontmatter for mechanical work (content, scripts, audits).
- After each agent finishes, run `npx tsc -b && npx vitest run` yourself.
- **Update this file's section 3 whenever a task finishes.**

## 8. Deploys and rollback

Deploys are CLI uploads of the built `dist/` (no git integration). Production history (newest last): `gk9bbl231` (first build with the AI model), `ds4dd756q` (+ spam filter), `7i6sj6ll6` (+ saved file, tap-to-start on phones), `a45f53dpl` (+ save checks its own file; current live). Roll back with `npx vercel rollback <deployment-url>`, or use the dashboard → Promote to Production. **Don't deploy while section 3 has IN FLIGHT items unverified.** A fresh deploy also needs `public/models` (run `npm run fetch-model`).

## 9. Git state

- `main`: Build 1 + PR #1 (teammate's UI/AI).
- This session's work (share cards, content, audit fixes, eras/moments, song catalogue, this handoff) is committed on a separate branch and pushed for review/merge. Check `git branch -a`, and `git log --oneline main..<branch>`.

## 10. If the last session was cut off

1. `git status` and `npx tsc -b` show what's half-done.
2. For each IN FLIGHT row in section 3, run its check. If it fails, re-dispatch that row's agent with: "finish <task>; your previous run was cut off; read the existing files first".
3. Songs: if `src/data/songs/*.json` is missing, the app has **no songs** (the starter list moved to `scripts/songs/manual.json`). Run `npm run songs:build`, which works offline from the cached `raw/` and the CSV. Without the CSV, ask the owner for it, or temporarily copy `scripts/songs/manual.json` to `src/data/songs/manual.json`.

## 11. Gotchas

- The Write/Edit tools and bash heredocs in Claude Code on Windows turn `\uXXXX` into literal invisible characters and `\\` into `\`. Use `\u{XXXX}` with the regex `u` flag and keep sources ASCII.
- Background tabs throttle `requestAnimationFrame`, and the story clock stalls with it, so test with the tab in front.
- Editing `main.tsx` reloads the page in dev and kills in-progress runs.
- The perf tests can fail under heavy CPU load; rerun before assuming a regression.
- GLSL: don't name a local variable the same as a function (`glow` vs `bloom()`).
- On iOS the share sheet needs the tap's user activation, so the export chunk is prefetched when a story opens.
