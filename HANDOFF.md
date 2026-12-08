# Handoff: WhatsApp Chat Wrapped 2026

Snapshot: 2026-12-08. Spec: `PRD Wrapped 2026.md` (gitignored, kept outside the repo). Progress log: `BUILD_STATUS.md`. Plain-English explainer of the analysis: `HOW_YOUR_CHAT_IS_ANALYSED.md`.

## What it is

A static site. You drop in a WhatsApp chat export (`.txt` or `.zip`) and get a Spotify-Wrapped-style story for the year: one for the whole group, one for each person, and a separate "Our Wrapped" for a one-on-one chat. **Everything runs in the browser.** There is no backend and no analytics, and chat text never leaves the device.

- Live: https://chat-wrapped-2026.vercel.app (production). The on-device AI model and the spam filter are live.
- Vercel project `chat-wrapped-2026` (account `itisnotkeshav`). Preview URLs are behind Vercel login (they return 302), so share the production URL.
- **Nothing is committed to git yet.** The work lives uncommitted in worktree `claude/keen-mestorf-98cb53`. `main` only has "Build 1".

## Stack

Vite 6, React 19, TypeScript 5.9, Tailwind 4, framer-motion, Vitest 3. Web Workers run the pipeline and the AI. `@huggingface/transformers` (ONNX Runtime Web, WASM) runs the optional on-device model. `@zip.js/zip.js` reads zips. Fonts are self-hosted through `@fontsource`.

Vite 6, not 7 or 8, because local Node is 20.18 (Vite 7 and later need 20.19+).

## Commands

| Task | Command |
|---|---|
| Dev server | `npm run dev` (launch config: `.claude/launch.json`) |
| Tests | `npx vitest run` (361 pass with the model downloaded; without it the 4 real-model tests skip) |
| Typecheck | `npx tsc -b` |
| Build | `npm run build` (writes `dist/`, about 29 MB with fonts) |
| Check CSP locally | `npm run build && npm run preview` |
| Deploy to production | `npx vercel deploy dist --prod --yes --project chat-wrapped-2026` |
| Deploy a preview | the same command without `--prod` |

We deploy the **built `dist` folder** through the CLI. Vercel does not build it, and no git integration is connected.

## Data flow

```
File (.txt/.zip)
  └─ src/app/pipeline.ts ──► pipeline.worker.ts (Web Worker)
        readChatFile → parseChatText → (user: DD/MM?, merge/rename senders) → applySenderMap
        → selectYear → computeStats (+ titles, roasts) → buildAiInput
  ◄── WrappedStats + AiInput (memory only)
  App.tsx: computeFallbackAi (instant rule results) → Picker
        └─ runAi (src/ai/client.ts) ──► src/ai/worker.ts (Web Worker, optional model)
              results replace the rule results when done; Skip / failure / timeout keep the rules
  Picker → Story (src/ui/story/Story.tsx) with GROUP_CARDS | DM_CARDS | memberCards(dm)
```

## File map

| Area | Path | Notes |
|---|---|---|
| Shared types | `src/types.ts` | Contract for every module. Timestamps are floating wall-clock `Date.UTC`, so always use `getUTC*`. |
| Parser | `src/parser/` | `readChatFile` (zip, 50 MB guard), `clean` (invisible chars), `lineFormats` (Android/iPhone headers), `dateOrder` (DD/MM vs MM/DD), `classify` (system/media/deleted/edited), `phone` (masking), `senders` (merge map), `selectYear`, `title`. 152 tests. 40k messages parse in about 0.3 s. |
| Stats | `src/stats/` | `compute.ts` (all metrics), `activity`, `text` (words, emoji, laughs, swears), `mentions`, `titles` (z-score assignment), `roast` (template fill), `constants.ts` (every threshold). |
| AI | `src/ai/` | `client.ts`/`client-core.ts` (main-thread runner: never rejects, 90 s stall timeout, always falls back), `worker.ts` (transformers.js, same-origin only), `engine.ts` (model path), `rules.ts` (fallback), `vibe.ts`, `twin.ts`, `songs.ts`, `input.ts` (sampling), `config.ts` (model id, weights, budgets). |
| Content data | `src/data/` | `titles.json` (21 titles, savage and mild roasts), `vibes.json` (8 vibes plus example sentences), `songs.json` (83 songs). |
| App shell | `src/app/App.tsx` | Screens, skin, night mode, `meId`, music, AI state. |
| Screens | `src/ui/screens/` | `Landing` (upload, demo group or DM), `Setup` (DD/MM prompt, merge/rename), `Picker` (style, "which one is you", play tiles, member list), `ThemeToggle`. |
| Story engine | `src/ui/story/` | `Story.tsx` (player, transitions, tap/hold/keys), `kit.tsx` (motion parts, `RISE`, `useInteract`, `YouTag`), `registry.ts` (card order, field, energy), `types.ts` (`StoryCtx`). |
| Cards | `src/ui/story/cards/` | `group.tsx`, `member.tsx`, `dm.tsx`, `shared.tsx`. |
| Story logic (pure, tested) | `src/ui/story/relations.ts`, `duo.ts` | "Your people" and "Where you stand"; DM pair and duo title. |
| Skins | `src/ui/skins.ts`, `src/index.css` | 4 skins; fonts and type tweaks live in CSS under `[data-skin=…]`. |
| Shader | `src/ui/shader/Field.tsx` | One WebGL fragment shader, 4 modes, pointer-reactive. |
| Audio | `src/ui/audio/` | `music.ts` (Web Audio scheduler, the story clock), `tracks.ts` (one procedural track per skin), SFX. |
| Demo | `src/ui/demo.ts` | Made-up Hinglish group and DM, run through the real pipeline. |
| Build config | `vite.config.ts` | Injects the CSP meta tag at build time. |
| Scripts | `scripts/fetch-model.mjs`, `scripts/copy-ort.mjs` | See "AI model" below. |

## Skins

You pick the style once, on the picker, and it is locked for the whole story: no switcher or theme toggle inside a story.

| Skin | Shader mode | Display font | Light/Dark | Transition |
|---|---|---|---|---|
| Riso | halftone | Bricolage Grotesque | both (Riso Night) | riso slide |
| Orbit | orbit (light rings) | Unbounded 520, zoom 0.84 | dark only | orbit |
| Swiss | glow (`bloom()`: violet bloom on a 4-column grid) | Inter Tight throughout | both (Swiss Night) | x push 100% |
| Ember | mist (misty horizon) | Fraunces Variable (SOFT 40; accent italic SOFT 100 / WONK 1) | dark only | clip wipe |

- `resolveSkin(id, night)` gives the active palette.
- Each skin also has its own `RISE` entrance (`kit.tsx`) and its own track (`tracks.ts`).
- The light/dark preference is the only thing saved in localStorage, and it holds no chat data.

## Audio and sync

- The AudioContext clock drives the story: each card lasts N bars, and card ends land on bar lines.
- `Music.plan(at, energy, fx, clear)` schedules changes, which are applied in `playStep`.
- `Music.nextCue()` returns the next beat that is not yet queued. `goTo` and the first card start there, so manual navigation stays on beat.
- Auto-advance only re-plans when `clear` is set. Planning twice used to land one 16th late.
- Mobile needs a user gesture before audio can start. `startMusic` is called inside click handlers.
- Verified: plan timing is exact in the browser. **Not verified: real audio on a phone.**

## Stories

**Group (`GROUP_CARDS`, 12 cards)**: intro, totals, leaderboard (keeps the viewer's row, with a YOU tag), activity, top duo, two awards cards, words, vibe, song (`AnthemCard`), build, and titles (with YOU tag).

**Member (`memberCards(dm)`, 15 cards)**: intro, volume, rank, activity, streak, habits, words, vibe, Text Twin, "Your people" (PeopleCard), "Where you stand" (StandCard), song, build, title, and summary.

**DM (`DM_CARDS`, 12 cards)**: used when `stats.members.length === 2`. The cards are: intro "You & X", the message split, who texts first and who gets the last word, activity, reply speed, late nights, signature emojis and shared words, vibe, "Your song", build, duo title, and summary.

In a DM, member stories drop rank, twin, people and stand. `groupName()` returns "the chat".

**"Which one is you?"** is optional. It is React state only (`meId`): it is never persisted, and it is cleared on start-over and on every rebuild. It reorders the DM pair (viewer first, "You" wording), adds the "Your Wrapped" tile and the YOU tags, and is the input to `relationsFor`.

## AI model (deployed 2026-12-08)

The model `Xenova/paraphrase-multilingual-MiniLM-L12-v2` (q8) is live and served from the site itself.

**Fresh checkout setup** (both folders are gitignored):
1. `npm run fetch-model` downloads about 129 MB into `public/models/`. The ONNX file alone is 118 MB.
2. `npm run build` runs `prebuild`, which copies the ONNX Runtime WASM (14 MB) into `public/ort/`. `npm run dev` does the same through `predev`.
3. Deploy. `dist` is about 172 MB, and Vercel accepted the 118 MB file on this plan.

Timings on desktop: about 11 s to download, about 25 s to run for the 8-person demo.

**Worker fix:** transformers.js 4.x checks that `tokenizer_config.json` exists only in the cache, on a filesystem path, or at the remote host. With a URL `localModelPath` the tokenizer looked missing (`tokenizer_class` of undefined) and the site fell back to rules. The worker now sets `allowRemoteModels = true`, `remoteHost = <own origin>/models/` and `remotePathTemplate = '{model}/'`. `sameOriginFetch` and the CSP still block every other origin. Node tests didn't catch this because they load from a disk path; only a browser run shows it.

How it behaves for a visitor:
- The model downloads on demand, in a worker, after the stats are ready. It comes from the site's own domain, and the browser caches it in the Cache API (`MODEL_CACHE_NAME`).
- The visitor sees progress and a Skip button. Rule results show instantly and the model results replace them when done.
- A 404, CSP block, failure, or 90 s stall falls back to rules silently.

## Saved Wrapped file (instant sharing, no server)

Lets friends see a finished Wrapped without the chat export or the AI wait.

- **Create:** after the AI finishes (or when it's waiting for a tap on a phone), the picker shows **Save file**. It downloads `wrapped-2026-<chat>.json` (about 20 KB for the demo). The creator posts it in the group, which is already end-to-end encrypted.
- **Open:** friends drop or choose that `.json` on the landing page. It goes straight to the picker with the AI results ready. No model download, no chat export, nothing stored.
- **Code:** `src/app/wrappedFile.ts` (`serializeWrapped`, `parseWrapped`, `wrappedFileName`), wired in `App.tsx` (`saveWrapped`, `openWrapped`), with a Save button in `Picker.tsx`. Tests: `src/app/wrappedFile.test.ts`.
- **What's in the file:** `ChatMeta`, `WrappedStats`, `AiResults`, roast level, and the show-text flag.
  - Member ids become `m0`, `m1`… everywhere they're referenced. An unsaved contact's id is their raw phone number; names are already masked.
  - **Never in the file:** `AiInput` (sampled message text), `meId` (each friend picks themselves), and first-message text unless "Show message text" was on.
- **Import is a trust boundary:**
  - 2 MB cap, plus a format and version check.
  - A strict validator rebuilds every object from known keys and rejects the whole file on any unknown key, wrong type, out-of-range number, wrong array length, or dangling member reference.
  - Song links must be `https://open.spotify.com/search/…`, so a crafted `javascript:` href is rejected.
- **Not built (deliberately):** hosting a per-chat file on the site, or a share link carrying the data. Both would put chat-derived data on a server or in URLs, which breaks the PRD's privacy rules.
- **Possible next step:** optional passphrase encryption of the file (WebCrypto AES-GCM + PBKDF2). Not built: it adds friction, and the file already travels inside an encrypted chat.

## Model download on phones

`modelNeedsConsent()` (`src/ai/client.ts`) makes the 130 MB download wait for a "Get it" tap when any of these is true:
- data saver is on;
- the connection is cellular, 2G or 3G;
- it's a touch device with no network info. iOS has no Network Information API, so iPhones always ask.

It never asks when the model is already cached, and wifi or ethernet always auto-starts. The quick rules results show either way.

## Spam filter

- `src/parser/spam.ts` (`dropSpamRuns`, run from `selectYear`): more than 30 identical text messages in a row from one sender collapse to the first one. Case, spacing and U+FE0F are ignored. Another sender, different text or media ends the run. Media is never collapsed. Every count downstream (messages, rank, bursts, setup screen, AI samples) sees the filtered list.
- `src/stats/compute.ts` (`SPAM_REPEAT_MAX` in `constants.ts`): a word or emoji repeated more than 30 times inside one message counts once for that message.

## Deploys and rollback

Every deploy is a full build upload, so going back is a Vercel rollback, not git (nothing is committed). Production deployments, newest last:
- `chat-wrapped-2026-gk9bbl231-…`: first build with the AI model.
- `chat-wrapped-2026-ds4dd756q-…`: model plus spam filter.
- `chat-wrapped-2026-7i6sj6ll6-…`: plus the saved Wrapped file and the tap-to-start model on phones.
- `chat-wrapped-2026-a45f53dpl-…`: plus Save checks its own file before downloading (current).

To go back: `npx vercel rollback <deployment-url>`, or Vercel dashboard → Deployments → "Promote to Production" on an older one. List them with `npx vercel ls chat-wrapped-2026`.

## Privacy rules (do not break)

- CSP: `default-src 'self'; connect-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:`. Fonts, model and runtime are all same-origin. The AI worker also refuses cross-origin fetches itself.
- No chat data in localStorage, IndexedDB, URLs, or logs. Error messages never contain chat text.
- Phone numbers are masked for display; the raw number stays only as an in-memory id so merges work.
- No Spotify logo or branding. A plain Spotify search link is allowed.

## Known gaps

- Some `titles.json` roasts say "the group" even in DMs.
- A group where only two people ever texted gets the DM story (detection is "exactly 2 members after the year filter").
- Not verified on real devices: audio, phone performance, model run time on a phone (desktop about 25 s for 8 people).
- `README.md` is a placeholder ("hii").
- The perf test can fail under heavy CPU load. Rerun before assuming a regression.

## Remaining PRD phases

1. **Phase 4, share cards**: export any card at 1080x1920 PNG (html-to-image, off-screen `still` render), Web Share API with a download fallback, filename `wrapped-2026-<name>-<card>.png`, and respect the message-text privacy toggle. The cards already accept `still`.
2. **Phase 6, audit**: run the `privacy-perf-auditor` agent (read-only report), then fix.
3. **Phase 7, song catalogue**: build per-language `src/data/songs/<lang>.json` from the user's dataset plus a Last.fm/MusicBrainz pull. Needs a `LASTFM_API_KEY` and the language list. The loader in `src/ai/songs.ts` is already built for it.
4. **README**: run and deploy steps, plus screenshots of each skin.

## Gotchas

- The Write/Edit tools and bash heredocs turn `\uXXXX` into literal invisible characters. Use `\u{XXXX}` with the regex `u` flag and keep sources ASCII.
- Background browser tabs throttle `requestAnimationFrame`, and the story clock stalls with it. Test with the tab in front.
- Editing `main.tsx` reloads the page during dev and kills in-progress runs.
- Synthetic taps: `useInteract` uses capture-phase window listeners for pointerup/cancel, so a story never stays paused.
- GLSL: don't name a local the same as a function (`glow` vs `bloom()`).
