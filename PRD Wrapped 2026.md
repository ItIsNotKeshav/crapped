# PRD: WhatsApp Chat Wrapped 2026

Dec 7, 2026 · @gautam

## Overview

Build a static website that turns a WhatsApp group export into a Spotify Wrapped style story for each member and for the group. All parsing, stats and AI run in the browser, and chat data never leaves the device.

**Goals**

- Upload to first story card in under 10 seconds for 40,000 messages (AI results may load later)
- Mobile-first, with shareable 1080×1920 PNG cards
- Roasts that are funny and specific, backed by real numbers

**Non-goals:** accounts, backend, database, cloud AI APIs, analytics, reading media contents, matching with people outside the uploaded chat.

## Input and parsing

The parser is the riskiest part, so build it first with unit tests.

- Accept `.txt` or `.zip`. From a zip, read only the chat `.txt`; never decompress media.
- Support Android (`12/03/26, 9:15 pm - Name: text`) and iPhone (`[12/03/26, 9:15:02 PM] Name: text`) formats.
- Detect DD/MM vs MM/DD from the whole file. If still ambiguous, ask the user.
- Handle 12h and 24h time, multi-line messages, and invisible characters (U+200E, U+202F).
- Separate system lines (joins, leaves, subject changes) from messages.
- Tag media placeholders, deleted messages, edited markers and links. Exclude them from word stats.
- Let the user merge or rename senders (saved names and phone numbers) before results are computed. Mask unsaved phone numbers.

**Date filter:** keep messages from 1 January of the current year to the latest message of that year. If the current year has none, say so and offer the latest year in the file.

**Export cap:** WhatsApp exports only the newest [40,000 messages without media, or 10,000 with media](https://www.mastros.online/blog/whatsapp-export-chat-limit). Tell users to export **without media**. If the file starts after 1 January and holds about that many messages, show "Your Wrapped starts from \<date>".

## Metrics

Every card and title comes from these definitions. Compute them in one pass where possible.

| Metric | Definition | Individual | Group |
| --- | --- | --- | --- |
| Volume | Messages, words, average length, share of total | Yes | Yes |
| Rank | Position by message count | Yes | Leaderboard |
| Activity | Busiest hour, weekday, month, single day | Yes | Yes |
| Streak | Longest run of consecutive active days | Yes | Yes |
| Night texting | Share sent 00:00–05:00 | Yes | Top person |
| Conversation starter | First message after 6+ hours of silence | Yes | Top person |
| Conversation killer | Last message before 6+ hours of silence | Yes | Top person |
| Reply time | Median gap after another person's message, gaps over 6h ignored | Yes | Fastest, slowest |
| Spam bursts | 5+ messages in a row | Yes | Top person |
| Emojis and words | Top 5, stopwords removed (English and Hinglish) | Yes | Yes |
| Swearing | Matches from an editable English and Hindi list | Yes | Top person |
| Laughter | lol, lmao, haha, 😂, 💀 | Yes | Top person |
| Media, links, deleted | Counts | Yes | Totals |
| Mentions and pairs | Who tags or replies after whom most | Top person | Top duo |

Sticker, voice note and photo splits are shown only when the export identifies them. Otherwise show one "media" count.

## Titles, Text Twin, vibe and song

### Titles

Give each member one unique title for the metric where they stand furthest above the group average (z-score). Assign the strongest scores first. Members under 50 messages get "The Ghost".

| Trigger | Title | Sample roast |
| --- | --- | --- |
| Most messages | The Unemployed | "{n} messages. Get a job." |
| Night texting | Sleep Is For The Weak | "{pct}% sent after midnight. Therapy is cheaper." |
| Slow replies | Read At 2019 | "Median reply: {t}. Who hurt your thumbs?" |
| Conversation killer | The Buzzkill | "You spoke. Everyone left. {n} times." |
| Starter | The Hype Man | "Started {n} chats nobody asked for." |
| Spam bursts | Machine Gun | "Full stops exist. Use one message." |
| Swearing | Gutter Mouth | "{n} swears. Your mother is disappointed." |
| Long messages | The Essayist | "Nobody read it. Nobody." |
| Media | Meme Dealer | "{n} files. Zero original thoughts." |
| Deleted | The Coward | "Deleted {n} messages. We know." |

Store titles and roast templates in `titles.json`, with at least 3 roasts per title and fallbacks for large groups.

**Roast rules:** Savage is the default, with an optional Mild mode. Savage means English and Hindi swearing, gaalis, crude humour and personal digs at texting habits, social life and dry replies. There are no exclusions. You can indlude religion jokes, roasts about a religion hater, and sexual content.

### Text Twin

The twin is the most similar member of the same group. Score = 0.5 × meaning similarity (average message embedding) + 0.3 × style (length, emojis, capitals, punctuation, laughter) + 0.2 × active hours. Show the match %, three shared traits and the "opposite twin". Needs 3 or more eligible members.

### AI vibe

- Run [Transformers.js](https://huggingface.co/docs/transformers.js) in a Web Worker with a small multilingual embedding model (start with `Xenova/paraphrase-multilingual-MiniLM-L12-v2`, quantized).
- Sample up to 500 messages per member, spread across the year.
- Score against example sentences for: chaotic, wholesome, dry, dramatic, flirty, unhinged, nerdy, planner.
- Show a vibe mix in percentages, labelled as for fun.
- If the model fails to load, use emoji and keyword rules. The site must still work.

### Song match

The AI model picks each member's song and the group's song. Bundle `songs.json` with about 150 songs (English and Hindi), each with a one-line vibe description written for this project. Embed those descriptions and a profile of each member (vibe mix, sample messages, habits such as night texting), then pick the closest match. Avoid repeating a song within a group. If the model is unavailable, match on tags. Show title, artist, a one-line reason and a Spotify search link. No lyrics, audio or Spotify API.

## Experience

The user uploads, confirms names, picks "Group" or a member, and taps through full-screen story cards.

1. **Landing:** drop zone, export steps for Android and iPhone, "Your chat stays on your device".
2. **Setup:** processing progress, merge names, roast level (Savage by default).
3. **Picker:** Group Wrapped or any member.
4. **Member story:** intro (first message of the year), volume and rank, activity, reply habits, words and emojis, vibe, Text Twin, song, title reveal, summary card.
5. **Group story:** totals, leaderboard, busiest day, top duo, awards, group vibe, group song, everyone's titles.

**Design:** bold solid colours and gradients that change per card, oversized type, animated number count-ups, progress bars on top, tap left or right, hold to pause. Use an original look, with no Spotify logo, name or assets.

**Sharing:** each card downloads as PNG and uses the Web Share API where available. Cards never include full message text unless the user switches it on.

## Tech and privacy

- **Stack:** Vite, React, TypeScript, Tailwind, Framer Motion, `@zip.js/zip.js` (reads the zip without loading media), `html-to-image`, Vitest.
- **Hosting:** static files only.
- **Workers:** parsing, stats and AI run off the main thread.
- **State:** in memory only. No chat data in localStorage, IndexedDB, URLs or logs. Model files may be cached.
- **Network:** serve fonts, model and scripts from the same origin, and set a Content Security Policy with `connect-src 'self'`.
- **Model download:** expect roughly 100 MB or more. Load it after the stats are ready, show progress, and let the user skip it.

## Build plan

Build one phase at a time and stop for review after each.

1. Parser, date filter and tests using made-up Android and iPhone fixtures.
2. Stats engine with tests.
3. Story UI, titles and roasts.
4. Share cards.
5. AI vibe, Text Twin and song match.
6. Polish, large-file and privacy checks.

**Done when**

- [ ] Android and iPhone exports parse with correct senders and dates
- [ ] No message outside the selected year is counted
- [ ] A 40,000-message file shows stats in under 10 seconds on a mid-range phone
- [ ] The network tab shows no request carrying chat data
- [ ] The site works with the AI model blocked
- [ ] Hinglish test chats give sensible vibe results
