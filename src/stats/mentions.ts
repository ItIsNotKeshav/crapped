import type { MentionKey } from './text';

export interface MentionCandidate {
  /** Member index in the engine's member array. */
  index: number;
  id: string;
  name: string;
  /** Digits of the raw phone number when the sender is an unsaved contact (or the id looks like one). */
  phoneDigits: string | null;
}

/**
 * Resolution result:
 *   >= 0  member index
 *   -1    a real tag whose target is not a member in range (phone or isolate-delimited name): counts as "made"
 *   null  not a mention we can trust ("@home", ambiguous "@a"): ignored
 */
export type MentionTarget = number | -1 | null;

const MIN_PHONE_MATCH_DIGITS = 7;
const PHONE_LIKE_RE = /^\+?[\d\s().-]+$/;

export function phoneDigitsOf(id: string, displayName: string, isPhoneNumber: boolean): string | null {
  for (const s of [id, displayName]) {
    if (s.includes('\u{2022}') || s.includes('*')) continue; // masked
    if (isPhoneNumber || PHONE_LIKE_RE.test(s)) {
      const digits = s.replace(/\D/g, '');
      if (digits.length >= MIN_PHONE_MATCH_DIGITS) return digits;
    }
  }
  return null;
}

function firstWord(s: string): string {
  const i = s.search(/\s/);
  return i === -1 ? s : s.slice(0, i);
}

/**
 * Builds a cached resolver from mention keys (see text.ts mentionKey) to members.
 * Name matching (case-insensitive), most specific level wins; ambiguity at a level = unresolved:
 *   1. exact display name or id
 *   2. first-name match (first word of the mention == first word of the display name)
 *   3. display-name prefix (mention of >= 2 chars that starts the display name)
 * Phone mentions match a member whose phone digits equal or suffix-match (>= 7 digits),
 * so "@919876543210" matches "+91 98765 43210" and "98765 43210".
 */
export function createMentionResolver(members: readonly MentionCandidate[]): (key: MentionKey) => MentionTarget {
  const cache = new Map<MentionKey, MentionTarget>();
  const lowered = members.map((m) => ({
    index: m.index,
    name: m.name.trim().toLowerCase(),
    id: m.id.trim().toLowerCase(),
    first: firstWord(m.name.trim().toLowerCase()),
    phone: m.phoneDigits,
  }));

  const unique = (hits: number[]): number | null | 'ambiguous' => {
    if (hits.length === 0) return null;
    const first = hits[0]!;
    return hits.every((h) => h === first) ? first : 'ambiguous';
  };

  const byName = (q: string): number | null | 'ambiguous' => {
    if (q.length < 2) return null;
    let r = unique(lowered.filter((m) => m.name === q || m.id === q).map((m) => m.index));
    if (r !== null) return r;
    const qFirst = firstWord(q);
    r = unique(lowered.filter((m) => m.first === qFirst).map((m) => m.index));
    if (r !== null) return r;
    return unique(lowered.filter((m) => m.name.startsWith(q) || m.id.startsWith(q)).map((m) => m.index));
  };

  const resolveUncached = (key: MentionKey): MentionTarget => {
    const kind = key.slice(0, 1);
    const q = key.slice(2);
    if (kind === 'p') {
      const hits = lowered
        .filter((m) => {
          if (!m.phone) return false;
          if (m.phone === q) return true;
          const [short, long] = m.phone.length < q.length ? [m.phone, q] : [q, m.phone];
          return short.length >= MIN_PHONE_MATCH_DIGITS && long.endsWith(short);
        })
        .map((m) => m.index);
      const r = unique(hits);
      return typeof r === 'number' ? r : -1;
    }
    let r = byName(q);
    if (r === null && q.endsWith("'s")) r = byName(q.slice(0, -2)); // "@Asha's"
    if (typeof r === 'number') return r;
    return kind === 'i' ? -1 : null;
  };

  return (key: MentionKey) => {
    let r = cache.get(key);
    if (r === undefined) {
      r = resolveUncached(key);
      cache.set(key, r);
    }
    return r;
  };
}
