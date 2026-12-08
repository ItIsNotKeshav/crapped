# How your chat is analysed (in plain English)

The short version: your browser reads the chat file and counts things, the same way you would with a pen and paper, only much faster. Then it turns those counts into cards. Nothing is sent anywhere. The website is just a set of files. Once the page has loaded, the work happens on your phone or laptop.

---

## 1. Reading the file

- You export a chat from WhatsApp ("Export chat", without media is fine). You get a `.txt` file, or a `.zip` with the `.txt` inside. The site unzips it itself.
- Every message in the file starts with a date and time, then the name, then the text. For example:
  - Android: `12/03/26, 9:15 pm - Aarav: we're going or not`
  - iPhone: `[12/03/26, 9:15:02 PM] Aarav: we're going or not`
- A line that doesn't start with a date belongs to the message above it (a multi-line message).
- WhatsApp hides invisible characters in the file, such as direction marks and odd spaces. Those get cleaned out first. The ones emojis and Hindi script need are kept.

## 2. Working out the dates

`03/04/26` could be 3 April or March 4. The site works it out like this:

1. If any date has a first number above 12 (like `25/04`), the first number must be the day, so the file is day-first.
2. If that doesn't settle it, it reads the file both ways and picks the one where the dates keep moving forward instead of jumping backwards.
3. If it still can't tell, it **asks you**.

## 3. Sorting each line

Each message is marked as one of:
- **Text**: a normal message.
- **Media**: "image omitted", "<Media omitted>", stickers, voice notes, documents and so on.
- **Deleted**: "This message was deleted".

"Edited" messages are noted too.

**System lines** don't count as anyone's message, for example "Aarav added Meera", "Messages are end-to-end encrypted", or "changed the group name". They are only used for little facts.

## 4. Who's who

- Every name that sent a message becomes a member.
- Saved contacts show as names. Unsaved ones show as phone numbers, and the site **masks** them (`+91 98•••••210`).
- If one person shows up under two names (say "Meera" and "Meera (work)"), you can **merge** them on the setup screen. You can also rename people.

## 5. Picking the year

- It keeps messages from **1 January to the last message of this year**.
- If the chat has nothing from this year, it offers the latest year that has messages.
- WhatsApp only exports the newest 40,000 messages (or 10,000 with media). If your file looks cut off like that, the site tells you the year might be missing its start.

## 6. The counting (the stats)

Here's how the main numbers are defined:

| Thing | How it's counted |
|---|---|
| **Messages** | Every message you sent, including media and deleted ones. **Spam floods count once:** if someone sends the same text more than 30 times in a row, only the first counts. |
| **Rank** | Ordered by message count. |
| **Most active day / hour / month** | Counting which day, hour and month had the most messages. |
| **Streak** | The most days in a row with at least one message. |
| **Night texting** | Messages sent between **midnight and 4:59 am**. |
| **Early bird** | Messages between **5 and 8:59 am**. |
| **Conversation starter** | The first message after **6 hours or more** of silence. |
| **Conversation killer** | The last message before **6 hours or more** of silence. |
| **Reply time** | When someone else spoke and then you did, the gap between the two. Gaps over 6 hours don't count, since that's a new conversation, not a reply. The "typical" reply is the middle value (the median), so one slow reply doesn't ruin your average. |
| **Spam bursts** | **5 or more** messages in a row from you with nobody else in between. |
| **Words** | Your most used words, after dropping filler words like "the", "hai", "ok". |
| **Emojis** | Your most used emojis. If one message repeats the same emoji or word more than 30 times (😂 x100), it counts once. |
| **Laughs** | "lol", "lmao", "hahaha", "hehe", and the 😂 🤣 💀 emojis. |
| **Swears** | Matched against a built-in list (English and Hindi). |
| **Mentions** | `@someone` tags: who you tag most, and who tags you. |
| **Replies to** | Who you most often reply right after. |
| **Top duo** | The two people who reply to each other the most. |

People with **fewer than 50 messages** in the year still get a story. They just don't compete for titles, the Text Twin or the rankings, because a handful of messages isn't fair to judge.

## 7. Titles ("The Night Owl", "The Unemployed"…)

Each title is tied to one number. For example, Night Owl goes with night messages and Machine Gun with spam bursts.

For every title, the site checks **how far above the group's average** each person is. This is called a z-score: it measures "how unusual is this person compared to everyone else here". Some titles also need a minimum, for example Night Owl needs at least 10 night messages.

The titles are then handed out from **most unusual first**. Each person gets one title and each title goes to one person.

- Anyone left over is "NPC".
- People under 50 messages are "Ghost".
- If only one person is active, they're "The Unemployed".

The **roast** line is a fill-in-the-blank template from a list (savage or mild) with your real numbers dropped in. For example: "{n} messages. Get a job." becomes "4,210 messages. Get a job."

## 8. The "AI" parts: vibe, Text Twin, song

These three use either **simple rules** (always available, instant) or an **AI model that runs on your device** (optional, more accurate).

**Vibe mix** (Chaotic, Wholesome, Dry, Dramatic, Flirty, Unhinged, Nerdy, Planner):
- *Rules:* it scans a sample of up to 500 of your messages for keywords and emojis linked to each vibe ("bro wtf" leans Unhinged, "ok" in a short reply leans Dry). It also gives small nudges from habits, such as lots of night texting or lots of caps. The result is a percentage mix.
- *AI model:* the model turns each sampled message into a list of numbers that captures its *meaning*. It does the same for example sentences of each vibe, then checks which vibe your messages sit closest to. It understands Hinglish and other languages, not just keywords.

**Text Twin** (who texts most like you):
- *Rules:* it compares **style** (caps, punctuation, questions, message length, emoji use) and **active hours** (do you text at the same times of day).
- *AI model:* it also compares **what you talk about** (meaning), then mixes all three.
- The least similar person is your "opposite twin".

**Your song**:
- Each song in the built-in list has tags and a mood. Your vibe mix and habits are turned into tags too, and the song with the best overlap wins.
- Nobody in the group gets the same song.
- The reason line ("because you text at 3 am and say 'bro' 400 times") comes from your actual habits.
- The Spotify button is just a search link; nothing is sent to Spotify.

**The live site uses the AI model.** Your phone or laptop downloads it once (about 130 MB) from the site itself, then the browser keeps it. The rules results show instantly and get upgraded when the model finishes, usually in under a minute. If you skip it, or it fails, you keep the rules version. The cards look the same either way.

## 9. One-on-one chats (DMs)

If the chat has exactly two people, you get "Our Wrapped" instead of a group story: who texts more, who texts first, reply speed, late nights, signature emojis, and a **duo title**.

The duo title is the first of these that fits:
1. **One-Sided Chat**: one person sent 72%+ of the messages.
2. **Night Shift**: 20%+ of the chat is after midnight.
3. **Rapid Fire**: you both usually reply within 3 minutes.
4. **Daily Ritual**: 30+ days in a row of texting.
5. **Meme Exchange Program**: 20%+ of messages are media.
6. **Comedy Duo**: 15%+ of messages are laughs.
7. **Pen Pals**: 12+ words per message on average.
8. **Slow Burn**: replies usually take an hour or more.
9. **Certified Duo**: none of the above, so a nice balanced chat.

## 10. "Which one is you?"

If you pick yourself on the picker, the cards say "You" and show where you stand against everyone else. That choice lives only in the page's memory. It's gone when you refresh or start over.

## 11. Sharing without the wait

Once your Wrapped is ready, tap **Save file** on the picker. You get a small file (about 20 KB). Post it in your group chat.

Your friends open the site and drop that file in, instead of a chat export. They get the full story right away, with no AI download and no waiting.

The file holds only the numbers and results on the cards. It contains:
- no messages;
- no phone numbers (people are stored as "m0", "m1"…);
- not your "which one is you" choice.

The site checks every file it opens and refuses anything that looks tampered with.

On a phone or mobile data, the AI download (130 MB) only starts when you tap **Get it**. Until then you get the quick rules version.

## 12. Privacy, plainly

- The file is read by your browser. It is **never uploaded**.
- The site's security rules block it from talking to any other website, so even a bug couldn't send your chat out.
- Nothing is saved: no chat text in storage, in the link, or in logs. Close the tab and it's gone.
- The only thing remembered is whether you like light or dark mode.
