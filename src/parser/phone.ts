import { cleanLine } from './clean';

const PHONE_SHAPE_RE = /^\+?\d[\d\s().-]*\d$/;
const BULLET = '\u{2022}';

/** E.164 allows at most 15 digits; real numbers have at least 7. */
const MIN_DIGITS = 7;
const MAX_DIGITS = 15;

function digitCount(s: string): number {
  let n = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c >= 48 && c <= 57) n++;
  }
  return n;
}

/**
 * True when an export sender name is an unsaved contact's phone number,
 * e.g. "+91 98765 43210" or "\u{202A}+1 (555) 010-0199\u{202C}".
 */
export function isPhoneNumber(name: string): boolean {
  const s = cleanLine(name).trim();
  if (!PHONE_SHAPE_RE.test(s)) return false;
  const n = digitCount(s);
  if (n < MIN_DIGITS || n > MAX_DIGITS) return false;
  // Without a "+" demand a longer run so short numeric nicknames ("2024", "1234567") stay names.
  return s.startsWith('+') || n >= 8;
}

/** Two-digit ITU country codes. 1 and 7 are single-digit; everything else is three digits. */
const TWO_DIGIT_CC = new Set([
  '20', '27', '30', '31', '32', '33', '34', '36', '39', '40', '41', '43', '44', '45', '46', '47', '48', '49',
  '51', '52', '53', '54', '55', '56', '57', '58', '60', '61', '62', '63', '64', '65', '66', '81', '82', '84',
  '86', '90', '91', '92', '93', '94', '95', '98',
]);

function countryCodeLength(digits: string): number {
  const d1 = digits.charAt(0);
  if (d1 === '1' || d1 === '7') return 1;
  return TWO_DIGIT_CC.has(digits.slice(0, 2)) ? 2 : 3;
}

function maskDigits(rest: string): string {
  const len = rest.length;
  if (len >= 7) return rest.slice(0, 2) + BULLET.repeat(len - 5) + rest.slice(-3);
  if (len >= 3) return BULLET.repeat(len - 2) + rest.slice(-2);
  return BULLET.repeat(Math.max(len, 1));
}

/**
 * Mask an unsaved contact's number: keep "+" and the country code, the first 2 digits,
 * U+2022 bullets (shown as * below) for the middle and the last 3 digits.
 *   "+91 98765 43210" -> "+91 98*****210"
 *   "+919876543210"   -> "+91 98*****210" (country code length from the ITU numbering plan)
 * Strings that are not phone numbers are returned unchanged.
 */
export function maskPhoneNumber(raw: string): string {
  const s = cleanLine(raw).trim();
  if (!isPhoneNumber(s)) return raw;
  const digits = s.replace(/\D/g, '');
  if (!s.startsWith('+')) return maskDigits(digits);
  // Prefer the export's own grouping ("+91 98765 43210"), else the numbering plan.
  const grouped = /^\+(\d{1,3})[\s().-]/.exec(s);
  const ccLen = grouped?.[1] ? grouped[1].length : countryCodeLength(digits);
  return `+${digits.slice(0, ccLen)} ${maskDigits(digits.slice(ccLen))}`;
}

/** Display name for a raw sender/title string: masked when it is a phone number. */
export function displayNameFor(name: string): string {
  return isPhoneNumber(name) ? maskPhoneNumber(name) : name;
}
