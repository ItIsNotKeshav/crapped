/**
 * Invisible-character handling.
 *
 * WhatsApp exports sprinkle direction marks, isolates and BOMs into lines (e.g. U+200E before
 * iPhone attachment lines, U+202A/U+202C around phone numbers, U+202F before "pm").
 *
 * Stripped: U+061C, U+200B, U+200E, U+200F, U+202A-U+202E, U+2060, U+2066-U+2069, U+FEFF.
 * Turned into a plain space: U+00A0, U+2007, U+2009, U+202F.
 *
 * Deliberately KEPT: U+200C (ZWNJ) and U+200D (ZWJ), which are meaningful in emoji sequences
 * and Indic scripts such as Devanagari, and U+FE0F (emoji presentation selector).
 */
const NEEDS_CLEANING_RE = /[\u{A0}\u{61C}\u{2007}\u{2009}\u{200B}\u{200E}\u{200F}\u{202A}-\u{202F}\u{2060}\u{2066}-\u{2069}\u{FEFF}]/u;
const STRIP_RE = /[\u{61C}\u{200B}\u{200E}\u{200F}\u{202A}-\u{202E}\u{2060}\u{2066}-\u{2069}\u{FEFF}]/gu;
const SPACE_RE = /[\u{A0}\u{2007}\u{2009}\u{202F}]/gu;

/** Strip invisible formatting characters and normalise exotic spaces. Fast path when clean. */
export function cleanLine(s: string): string {
  if (!NEEDS_CLEANING_RE.test(s)) return s;
  return s.replace(STRIP_RE, '').replace(SPACE_RE, ' ');
}

const LRM = 0x200e;
const SKIPPABLE_RE = /[\s\u{61C}\u{200B}\u{200F}\u{202A}-\u{202E}\u{2060}\u{2066}-\u{2069}\u{FEFF}]/u;

/**
 * iPhone exports mark system lines, media placeholders and deleted notices with U+200E at the
 * start of the message text: `[date] Group Name: \u{200E}Alice added Bob`.
 * Returns true when the text after the first ':' following the `]` of the header begins
 * (ignoring spaces and other invisible characters) with U+200E. Works on the RAW line.
 */
export function iosTextStartsWithLrm(raw: string): boolean {
  if (raw.indexOf('\u{200E}') === -1) return false;
  const rb = raw.indexOf(']');
  if (rb === -1) return false;
  const colon = raw.indexOf(':', rb + 1);
  if (colon === -1) return false;
  for (let i = colon + 1; i < raw.length; i++) {
    const c = raw.charCodeAt(i);
    if (c === LRM) return true;
    if (!SKIPPABLE_RE.test(raw.charAt(i))) return false;
  }
  return false;
}
