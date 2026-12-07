/**
 * Text primitives for the stats engine: URL/mention stripping, tokenising,
 * emoji extraction, laughter + swear matching and style counters.
 *
 * Pure functions. No regex here uses lookbehind (older iOS Safari would fail to
 * parse the whole worker module). Invisible code points are always written as
 * \u{...} escapes, never as literal characters.
 */

/* ------------------------------------------------------------------ */
/* URLs                                                                */
/* ------------------------------------------------------------------ */

/**
 * E-mail addresses, URLs with a scheme or www., plus bare domains on common TLDs
 * ("youtu.be/x", "wa.me/91...", "google.com"). Removed before tokenising so link
 * fragments never become "words".
 */
const URL_RE =
  /[\w.+-]+@[\w-]+(?:\.[\w-]+)+|(?:https?:\/\/|www\.)\S+|\b[a-z0-9][a-z0-9-]*(?:\.[a-z0-9-]+)*\.(?:com|net|org|in|io|co|me|ly|be|gl|app|dev|gg|tv|xyz|info|edu|gov|ai|to|link|site|online|store|shop|us|uk)\b(?:\/\S*)?/gi;

export function stripUrls(text: string): string {
  if (text.indexOf('.') === -1) return text; // every pattern above contains a dot
  return text.replace(URL_RE, ' ');
}

/* ------------------------------------------------------------------ */
/* Mentions                                                            */
/* ------------------------------------------------------------------ */

/**
 * WhatsApp mentions: "@Name", "@919876543210", or "@" + U+2068 "Full Name" U+2069
 * (bidi isolates, newer exports). The '@' must start the text or follow a non-word
 * character, so e-mail addresses are not mentions.
 *   group 1: preceding char (kept), group 2: isolate-delimited name, group 3: plain token.
 */
const MENTION_RE =
  /(^|[^\p{L}\p{N}\p{M}_.@])@(?:\u{2068}([^\u{2069}\n]{1,80})\u{2069}|([\p{L}\p{N}\p{M}_+][\p{L}\p{N}\p{M}_.'\u{2019}-]*))/gu;
const TRAILING_PUNCT_RE = /[.'\u{2019}_-]+$/u;
const PHONE_CHARS_RE = /^\+?[\d\s-]+$/;

/**
 * Raw mention key, resolved to a member later (see mentions.ts):
 *   'p:<digits>'  phone mention (>= 7 digits)
 *   'i:<name>'    isolate-delimited name (definitely a WhatsApp tag)
 *   'n:<name>'    plain "@word" (only counts if it resolves to a member)
 */
export type MentionKey = string;

export function mentionKey(raw: string, isolated: boolean): MentionKey | null {
  let s = raw.trim();
  if (!isolated) s = s.replace(TRAILING_PUNCT_RE, '');
  if (!s) return null;
  if (PHONE_CHARS_RE.test(s)) {
    const digits = s.replace(/\D/g, '');
    if (digits.length >= 7) return `p:${digits}`;
    return null; // "@5", "@2026" etc. are not tags
  }
  return `${isolated ? 'i' : 'n'}:${s.toLowerCase()}`;
}

/** Removes @mentions from text, reporting each one's key. */
export function stripMentions(text: string, onMention: (key: MentionKey) => void): string {
  if (text.indexOf('@') === -1) return text;
  return text.replace(MENTION_RE, (_m, pre: string, iso: string | undefined, plain: string | undefined) => {
    const key = iso !== undefined ? mentionKey(iso, true) : plain !== undefined ? mentionKey(plain, false) : null;
    if (key) onMention(key);
    return `${pre} `;
  });
}

/* ------------------------------------------------------------------ */
/* Tokens                                                              */
/* ------------------------------------------------------------------ */

/**
 * Word tokens: start with a letter/number, continue with letters, numbers and
 * combining marks (\p{M} is required for Devanagari matras/virama/anusvara), with
 * inner apostrophes or ZWNJ/ZWJ (U+200C/U+200D, Devanagari half-forms) joining
 * further runs ("don't").
 */
const WORD_RE = /[\p{L}\p{N}][\p{L}\p{N}\p{M}]*(?:['\u{200C}\u{200D}][\p{L}\p{N}\p{M}]+)*/gu;
const HAS_LETTER_RE = /\p{L}/u;
const CURLY_APOSTROPHE_RE = /\u{2019}/gu;

/**
 * Tokenise already-cleaned text (URLs and mentions removed). Lowercases, folds the
 * curly apostrophe (U+2019) to ', and drops pure numbers. Calls `onToken` for each token.
 */
export function forEachToken(text: string, onToken: (token: string) => void): void {
  let lower = text.toLowerCase();
  if (lower.indexOf('\u{2019}') !== -1) lower = lower.replace(CURLY_APOSTROPHE_RE, "'");
  WORD_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = WORD_RE.exec(lower)) !== null) {
    const tok = m[0];
    const c = tok.charCodeAt(0);
    // Starts with an ASCII digit or a non-ASCII char: make sure it has a letter (drops "2026", Devanagari digits).
    if ((c >= 48 && c <= 57) || c >= 128) {
      if (!HAS_LETTER_RE.test(tok)) continue;
    }
    onToken(tok);
  }
}

export function tokenize(text: string): string[] {
  const out: string[] = [];
  forEachToken(stripUrls(stripMentions(text, () => {})), (t) => out.push(t));
  return out;
}

/* ------------------------------------------------------------------ */
/* Emojis                                                              */
/* ------------------------------------------------------------------ */

const EMOJI_ANY_RE = /[\p{Extended_Pictographic}\p{Regional_Indicator}]/u;
const EMOJI_GRAPHEME_RE = /\p{Extended_Pictographic}|\p{Regional_Indicator}{2}/u;
/** Variation selectors (U+FE0E/U+FE0F) and skin-tone modifiers are not part of an emoji's identity. */
const EMOJI_NORMALISE_RE = /[\u{FE0E}\u{FE0F}\u{1F3FB}-\u{1F3FF}]/gu;
/** Fallback for engines without Intl.Segmenter: flags, and ZWJ sequences with modifiers/tags/keycap. */
const EMOJI_FALLBACK_RE =
  /\p{Regional_Indicator}{2}|\p{Extended_Pictographic}[\u{FE0E}\u{FE0F}\u{1F3FB}-\u{1F3FF}\u{E0020}-\u{E007F}\u{20E3}]*(?:\u{200D}\p{Extended_Pictographic}[\u{FE0E}\u{FE0F}\u{1F3FB}-\u{1F3FF}]*)*/gu;
/**
 * Maximal runs of emoji-related code points: an Extended_Pictographic or regional
 * indicator, then anything that can extend or join an emoji grapheme (more emoji,
 * ZWJ, variation selectors, skin tones, combining marks, tag characters, keycap).
 * A grapheme containing an emoji never straddles a run edge, so segmenting just
 * the runs gives the same graphemes as segmenting the whole message.
 */
const EMOJI_RUN_RE =
  /[\p{Extended_Pictographic}\p{Regional_Indicator}][\p{Extended_Pictographic}\p{Regional_Indicator}\p{Emoji_Modifier}\p{M}\u{200D}\u{FE0E}\u{FE0F}\u{20E3}\u{E0020}-\u{E007F}]*/gu;

let segmenter: Intl.Segmenter | null | undefined;
function getSegmenter(): Intl.Segmenter | null {
  if (segmenter === undefined) {
    segmenter =
      typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function'
        ? new Intl.Segmenter('en', { granularity: 'grapheme' })
        : null;
  }
  return segmenter;
}

/** Test hook: force the regex fallback (true) or restore auto-detection (false). */
export function __setSegmenterDisabled(disabled: boolean): void {
  segmenter = disabled ? null : undefined;
}

export function normaliseEmoji(grapheme: string): string {
  return grapheme.replace(EMOJI_NORMALISE_RE, '');
}

/**
 * Reference implementation: normalised identity of every emoji grapheme in `text`
 * (Intl.Segmenter graphemes containing \p{Extended_Pictographic}, or a regional
 * indicator pair = flag). ZWJ sequences stay one emoji; U+FE0F and skin tones are
 * stripped so a thumbs-up with or without a skin tone counts as the same emoji.
 */
export function forEachEmoji(text: string, onEmoji: (emoji: string) => void): void {
  if (!EMOJI_ANY_RE.test(text)) return;
  const seg = getSegmenter();
  if (seg) {
    for (const { segment } of seg.segment(text)) {
      if (!EMOJI_GRAPHEME_RE.test(segment)) continue;
      const id = normaliseEmoji(segment);
      if (id) onEmoji(id);
    }
    return;
  }
  EMOJI_FALLBACK_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = EMOJI_FALLBACK_RE.exec(text)) !== null) {
    const id = normaliseEmoji(m[0]);
    if (id) onEmoji(id);
  }
}

export function extractEmojis(text: string): string[] {
  const out: string[] = [];
  forEachEmoji(text, (e) => out.push(e));
  return out;
}

/**
 * Fast equivalent of forEachEmoji for the engine: finds emoji runs with one regex and
 * runs Intl.Segmenter only on each distinct run (cached for the lifetime of the
 * returned function, i.e. one computeStats call). Segmenting whole messages was ~70%
 * of total compute time on a 40k-message chat.
 */
export function createEmojiExtractor(): (text: string, onEmoji: (emoji: string) => void) => void {
  const cache = new Map<string, readonly string[]>();
  return (text, onEmoji) => {
    if (!EMOJI_ANY_RE.test(text)) return;
    EMOJI_RUN_RE.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = EMOJI_RUN_RE.exec(text)) !== null) {
      const run = m[0];
      let ids = cache.get(run);
      if (ids === undefined) {
        ids = extractEmojis(run);
        cache.set(run, ids);
      }
      for (let i = 0; i < ids.length; i++) onEmoji(ids[i]!);
    }
  };
}

/* ------------------------------------------------------------------ */
/* Laughter                                                            */
/* ------------------------------------------------------------------ */

/**
 * Laughter tokens (already lowercased):
 *   lol / lool / lolll / lolol, lmao / lmaooo / lmfao, rofl,
 *   haha / hahaha / hahah / ahaha (2+ "ha"), hehe / hehehe (2+ "he").
 * Slightly more generous than the PRD shorthand so common elongations count.
 */
const LAUGH_TOKEN_RE = /^(?:lo+(?:lo+)*l+|lmf?a+o+|rofl+|a?(?:ha){2,}[ha]*|(?:he){2,}h?)$/;
/** Face with tears of joy, rolling on the floor laughing, skull. */
export const LAUGH_EMOJIS: ReadonlySet<string> = new Set(['\u{1F602}', '\u{1F923}', '\u{1F480}']);

export function isLaughToken(token: string): boolean {
  return LAUGH_TOKEN_RE.test(token);
}

/* ------------------------------------------------------------------ */
/* Swears                                                              */
/* ------------------------------------------------------------------ */

export type SwearMatcher = (token: string) => boolean;

/**
 * Entries are lowercase single tokens. Trailing '*' = prefix match ('fuck*' matches
 * 'fuck', 'fucking'); otherwise whole-token match. Entries with whitespace, or a bare
 * '*', are ignored.
 */
export function buildSwearMatcher(list: readonly string[]): SwearMatcher {
  const exact = new Set<string>();
  const prefixesByLen = new Map<number, Set<string>>();
  for (const raw of list) {
    if (typeof raw !== 'string') continue;
    const entry = raw.trim().toLowerCase().replace(CURLY_APOSTROPHE_RE, "'");
    if (!entry || /\s/.test(entry)) continue;
    if (entry.endsWith('*')) {
      const stem = entry.replace(/\*+$/, '');
      if (!stem) continue;
      let set = prefixesByLen.get(stem.length);
      if (!set) prefixesByLen.set(stem.length, (set = new Set()));
      set.add(stem);
    } else {
      exact.add(entry);
    }
  }
  const lengths = [...prefixesByLen.keys()].sort((a, b) => a - b);
  return (token: string) => {
    if (exact.has(token)) return true;
    for (const len of lengths) {
      if (len > token.length) break;
      if (prefixesByLen.get(len)!.has(token.slice(0, len))) return true;
    }
    return false;
  };
}

/* ------------------------------------------------------------------ */
/* Style                                                               */
/* ------------------------------------------------------------------ */

export interface StyleCounts {
  /** Code points. */
  chars: number;
  upper: number;
  letters: number;
  /** '!' and '?' (and full-width variants). */
  punct: number;
  hasQuestion: boolean;
}

const LETTER_RE = /\p{L}/u;
const UPPER_RE = /\p{Lu}/u;

/**
 * One linear scan; ASCII fast path, regex only for non-ASCII BMP chars.
 * Astral code points (emoji, rare scripts) count as chars but not letters.
 */
export function styleCounts(s: string): StyleCounts {
  let chars = 0;
  let upper = 0;
  let letters = 0;
  let punct = 0;
  let hasQuestion = false;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c < 128) {
      chars++;
      if (c >= 97 && c <= 122) letters++;
      else if (c >= 65 && c <= 90) {
        letters++;
        upper++;
      } else if (c === 33) punct++;
      else if (c === 63) {
        punct++;
        hasQuestion = true;
      }
      continue;
    }
    if (c >= 0xdc00 && c <= 0xdfff) continue; // low surrogate: counted with its high half
    chars++;
    if (c >= 0xd800 && c <= 0xdbff) continue; // astral
    if (c === 0xff01) {
      punct++;
      continue;
    }
    if (c === 0xff1f) {
      punct++;
      hasQuestion = true;
      continue;
    }
    const ch = s.charAt(i);
    if (LETTER_RE.test(ch)) {
      letters++;
      if (UPPER_RE.test(ch)) upper++;
    }
  }
  return { chars, upper, letters, punct, hasQuestion };
}
