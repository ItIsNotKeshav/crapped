/** Time units in ms. Timestamps are floating wall-clock (see src/types.ts TIME CONVENTION). */
export const SECOND_MS = 1000;
export const MINUTE_MS = 60 * SECOND_MS;
export const HOUR_MS = 60 * MINUTE_MS;
export const DAY_MS = 24 * HOUR_MS;

/** A gap of >= 6h between consecutive messages (anyone) is "silence". Exactly 6h counts. */
export const SILENCE_MS = 6 * HOUR_MS;

/** Reply gaps longer than this are ignored (exactly 6h is still a reply sample). */
export const MAX_REPLY_GAP_MS = 6 * HOUR_MS;

/** Night texting = hours 0-4 (00:00:00-04:59:59). */
export const NIGHT_END_HOUR = 5;

/** Morning (early bird) = hours 5-8 (05:00:00-08:59:59). */
export const MORNING_START_HOUR = 5;
export const MORNING_END_HOUR = 9;

/** A spam burst is a run of at least this many consecutive messages by one sender. */
export const BURST_MIN = 5;

/** Members with at least this many messages are eligible for scored titles, the Text Twin and nightOwl. */
export const ELIGIBLE_MIN_MESSAGES = 50;

/** Minimum reply samples for the fastest / slowest reply awards. */
export const REPLY_AWARD_MIN_SAMPLES = 10;

/**
 * One message repeating the same word or emoji more than this many times (a laughing emoji x 100) counts it
 * once for that message. Message floods are collapsed earlier, in parser/spam.ts.
 */
export const SPAM_REPEAT_MAX = 30;

/** Top-N size for words, emojis and swears. */
export const TOP_N = 5;
