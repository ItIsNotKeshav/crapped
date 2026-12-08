import type { Message, ParsedChat, RawChat, SenderInfo, YearSelection } from '../types';
import { countSenders, describeSender, type SenderDescriptor } from './senders';
import { dropSpamRuns } from './spam';

/**
 * WhatsApp exports only the newest 40,000 messages (without media) or 10,000 (with media).
 * Our count excludes system events (and WhatsApp's count may include some), so a capped export
 * parses to slightly fewer messages than the cap. A file "looks capped" when its message count
 * (all years, system events excluded) is in [cap * (1 - 3%), cap * (1 + 0.5%)]:
 *   40,000 cap -> 38,800 ..= 40,200
 *   10,000 cap ->  9,700 ..= 10,050
 */
export const EXPORT_CAPS = [40_000, 10_000] as const;
export const CAP_TOLERANCE_BELOW = 0.03;
export const CAP_TOLERANCE_ABOVE = 0.005;

export function looksCapped(messageCount: number): boolean {
  return EXPORT_CAPS.some(
    (cap) =>
      messageCount >= Math.round(cap * (1 - CAP_TOLERANCE_BELOW)) &&
      messageCount <= Math.round(cap * (1 + CAP_TOLERANCE_ABOVE)),
  );
}

/** Floating ms of 1 Jan 00:00 of `year` (safe for any year, unlike Date.UTC with years < 100). */
function yearStart(year: number): number {
  const d = new Date(0);
  d.setUTCFullYear(year, 0, 1);
  return d.getTime();
}

export interface SelectYearOptions {
  /** Year to show. Defaults to the current year of `now`. */
  year?: number;
  /** "Today", for tests. Defaults to new Date(). */
  now?: Date;
}

/**
 * Keep messages from 1 Jan 00:00 of the year through the latest message of that year.
 *
 * - No messages that year: `{ ok: false, reason: 'no-messages-in-year', requestedYear, latestYear }`.
 *   Call again with `{ year: latestYear }` for the fallback; `isFallbackYear` is then true.
 * - `truncatedStart` is set when the file's first message is after 1 Jan 00:00 of the year AND
 *   the file's total message count looks capped (see `looksCapped`).
 * - Spam floods (more than SPAM_RUN_MAX identical messages in a row) collapse to one (spam.ts).
 * - Senders are recounted within the range; senders with no messages in range are dropped.
 */
export function selectYear(raw: RawChat, opts: SelectYearOptions = {}): YearSelection {
  // `now` is a real instant, so the user's local calendar year is the intended "current year".
  const nowYear = (opts.now ?? new Date()).getFullYear();
  const year = opts.year ?? nowYear;
  const rangeStart = yearStart(year);
  const nextYear = yearStart(year + 1);

  const messages: Message[] = [];
  let firstTs = Infinity;
  let latestTs = -Infinity;
  let rangeEnd = -Infinity;
  for (const m of raw.messages) {
    if (m.ts < firstTs) firstTs = m.ts;
    if (m.ts > latestTs) latestTs = m.ts;
    if (m.ts >= rangeStart && m.ts < nextYear) {
      messages.push(m);
      if (m.ts > rangeEnd) rangeEnd = m.ts;
    }
  }

  if (messages.length === 0) {
    return {
      ok: false,
      reason: 'no-messages-in-year',
      requestedYear: year,
      latestYear: Number.isFinite(latestTs) ? new Date(latestTs).getUTCFullYear() : null,
    };
  }

  const known = new Map<string, SenderInfo>();
  for (const s of raw.senders) known.set(s.id, s);
  const describe = (id: string): SenderDescriptor => {
    const s = known.get(id);
    return s ? { id, displayName: s.displayName, isPhoneNumber: s.isPhoneNumber } : describeSender(id);
  };

  const kept = dropSpamRuns(messages);
  const chat: ParsedChat = {
    messages: kept,
    systemEvents: raw.systemEvents.filter((e) => e.ts >= rangeStart && e.ts <= rangeEnd),
    senders: countSenders(kept, describe),
    year,
    rangeStart,
    rangeEnd,
    dateOrder: raw.dateOrder,
    ambiguousDateOrder: raw.ambiguousDateOrder,
    platform: raw.platform,
    isFallbackYear: opts.year !== undefined && opts.year !== nowYear,
  };
  if (raw.title !== undefined) chat.title = raw.title;
  if (firstTs > rangeStart && looksCapped(raw.messages.length)) chat.truncatedStart = firstTs;
  return { ok: true, chat };
}
