/**
 * Message-header matching for the two export layouts. Lines must already be cleaned
 * (see clean.ts), so U+202F/U+00A0 are plain spaces and direction marks are gone.
 *
 *   Android: `12/03/26, 9:15 pm - Name: text`   `12/03/2026, 21:15 - Name: text`
 *            `3/12/26, 9:15 PM - ...`  `12.03.26, 21:15 - ...`  `12-03-2026, 21:15:07 - ...`
 *   iPhone:  `[12/03/26, 9:15:02 PM] Name: text`   `[12/03/2026, 21:15:02] Name: text`
 *
 * Groups: 1 first date field, 2 date separator, 3 second date field, 4 year (2 or 4 digits),
 *         5 hour, 6 minute, 7 seconds (optional), 8 'a'/'p' (12h only).
 * am/pm accepts "am", "AM", "a.m.", "a. m." in any case.
 */
const ANDROID_HEADER_RE =
  /^(\d{1,2})([/.-])(\d{1,2})\2(\d{4}|\d{2}),?\s+(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?(?:\s*([ap])\.?\s?m\.?)?\s+[-\u{2013}]\s/iu;
const IOS_HEADER_RE =
  /^\[(\d{1,2})([/.-])(\d{1,2})\2(\d{4}|\d{2}),?\s+(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?(?:\s*([ap])\.?\s?m\.?)?\]\s?/i;

export const FMT_ANDROID = 0;
export const FMT_IOS = 1;
export type LineFormat = typeof FMT_ANDROID | typeof FMT_IOS;

export interface HeaderMatch {
  fmt: LineFormat;
  /** First and second date fields as written (day/month order not yet known). */
  a: number;
  b: number;
  /** Full year (2-digit years are 20xx). */
  y: number;
  /** Hour normalised to 0-23, or -1 when the time is invalid. */
  h: number;
  mi: number;
  s: number;
  /** Text after the header. */
  rest: string;
}

function toInt(s: string | undefined): number {
  return s === undefined ? NaN : Number(s);
}

/** Match a cleaned line against both header layouts. Returns null for continuation lines. */
export function matchHeader(line: string): HeaderMatch | null {
  const c = line.charCodeAt(0);
  let fmt: LineFormat;
  let m: RegExpExecArray | null;
  if (c === 0x5b /* [ */) {
    m = IOS_HEADER_RE.exec(line);
    fmt = FMT_IOS;
  } else if (c >= 0x30 && c <= 0x39) {
    m = ANDROID_HEADER_RE.exec(line);
    fmt = FMT_ANDROID;
  } else {
    return null;
  }
  if (m === null) return null;

  const yy = m[4] ?? '';
  const y = yy.length === 2 ? 2000 + toInt(yy) : toInt(yy);
  let h = toInt(m[5]);
  const mi = toInt(m[6]);
  const s = m[7] === undefined ? 0 : toInt(m[7]);
  const ap = m[8];
  if (ap !== undefined) {
    // 12h clock: 12:xx am is 00:xx, 12:xx pm is 12:xx.
    h = h < 1 || h > 12 ? -1 : (h % 12) + (ap === 'p' || ap === 'P' ? 12 : 0);
  } else if (h > 23) {
    h = -1;
  }
  if (mi > 59 || s > 59) h = -1;

  return {
    fmt,
    a: toInt(m[1]),
    b: toInt(m[3]),
    y,
    h,
    mi,
    s,
    rest: line.slice(m[0].length),
  };
}

const DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

function isLeap(y: number): boolean {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

export function isValidDate(y: number, month: number, day: number): boolean {
  if (month < 1 || month > 12 || day < 1) return false;
  const max = month === 2 && isLeap(y) ? 29 : (DAYS_IN_MONTH[month - 1] ?? 31);
  return day <= max;
}
