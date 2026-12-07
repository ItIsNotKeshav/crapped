import type { DateOrder, Message, ParseOptions, Platform, RawChat, SystemEvent } from '../types';
import { cleanLine, iosTextStartsWithLrm } from './clean';
import {
  classifyBody,
  classifySystemText,
  isStrongSystemText,
  subjectFromSystemText,
  type BodyInfo,
} from './classify';
import { detectDateOrder } from './dateOrder';
import { ParseError } from './errors';
import { FMT_ANDROID, FMT_IOS, isValidDate, matchHeader, type HeaderMatch, type LineFormat } from './lineFormats';
import { displayNameFor } from './phone';
import { countSenders } from './senders';
import { titleFromFileName } from './title';

/** A header line plus the continuation lines that follow it. */
interface Rec extends HeaderMatch {
  /** Cleaned full line (used if this header later turns out to be message text). */
  line: string;
  /** iPhone: the message text started with the U+200E marker. */
  lrm: boolean;
  extra: string[] | null;
  ts: number;
}

const LINE_SPLIT_RE = /\r\n|\r|\n/;

/**
 * True when `s` ends inside a quotation. A quoted Android subject containing ": " splits inside
 * the quotes (`X changed the subject from "Goa` | `: 2026" to ...`), leaving an odd number of
 * straight quotes or an unclosed curly quote. A nickname like `Aarav "AJ" Mehta` is balanced.
 */
function endsInsideQuote(s: string): boolean {
  let straight = 0;
  let open = 0;
  let close = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c === 0x22) straight++;
    else if (c === 0x201c) open++;
    else if (c === 0x201d) close++;
  }
  return straight % 2 === 1 || open > close;
}

function countNonEmpty(lines: readonly string[] | null): number {
  if (lines === null) return 0;
  let n = 0;
  for (const l of lines) if (l.trim() !== '') n++;
  return n;
}

function appendLines(target: Rec, lines: readonly string[]): void {
  const extra = (target.extra ??= []);
  for (const l of lines) extra.push(l);
}

/** Floating wall-clock ms (Date.UTC), or null for an impossible date/time. */
function toTimestamp(r: HeaderMatch, order: DateOrder): number | null {
  if (r.h < 0) return null;
  const day = order === 'DMY' ? r.a : r.b;
  const month = order === 'DMY' ? r.b : r.a;
  if (!isValidDate(r.y, month, day)) return null;
  return Date.UTC(r.y, month - 1, day, r.h, r.mi, r.s);
}

function toMessage(ts: number, sender: string, info: BodyInfo): Message {
  const m: Message = { ts, sender, text: info.text, kind: info.kind };
  if (info.media !== undefined) m.media = info.media;
  if (info.edited) m.edited = true;
  if (info.links) m.links = info.links;
  return m;
}

function sortByTsIfNeeded<T extends { ts: number }>(items: T[]): void {
  for (let i = 1; i < items.length; i++) {
    if (items[i]!.ts < items[i - 1]!.ts) {
      items.sort((x, y) => x.ts - y.ts); // stable: equal timestamps keep export order
      return;
    }
  }
}

function distinctYears(sortedMessages: readonly Message[]): number[] {
  const years: number[] = [];
  let nextYearStart = -Infinity;
  for (const m of sortedMessages) {
    if (m.ts >= nextYearStart) {
      const y = new Date(m.ts).getUTCFullYear();
      years.push(y);
      nextYearStart = Date.UTC(y + 1, 0, 1);
    }
  }
  return years;
}

function inferTitle(
  fileName: string | undefined,
  systemSenders: ReadonlyMap<string, number>,
  systemEvents: readonly SystemEvent[],
): string | undefined {
  const fromFile = titleFromFileName(fileName);
  if (fromFile !== undefined) return displayNameFor(fromFile);
  // iPhone attributes system lines to the chat name (group name, or the contact in 1:1 chats).
  let best: string | undefined;
  let bestCount = 0;
  for (const [name, count] of systemSenders) {
    if (count > bestCount) {
      best = name;
      bestCount = count;
    }
  }
  if (best !== undefined) return displayNameFor(best);
  // Android: the latest subject change or the group creation line.
  for (let i = systemEvents.length - 1; i >= 0; i--) {
    const e = systemEvents[i]!;
    if (e.type === 'subject' || e.type === 'created') {
      const subject = subjectFromSystemText(e.text);
      if (subject !== undefined) return subject;
    }
  }
  return undefined;
}

/**
 * Parse a WhatsApp export (Android or iPhone layout) into a RawChat covering all years.
 * Pure and synchronous; safe to run inside a Web Worker. Never logs message text.
 *
 * @throws ParseError('empty') for blank input, ParseError('unrecognised-format') when no line
 *         looks like a WhatsApp message header.
 */
export function parseChatText(text: string, opts: ParseOptions = {}): RawChat {
  if (typeof text !== 'string' || text.trim() === '') throw new ParseError('empty');

  const lines = text.split(LINE_SPLIT_RE);
  let lineCount = lines.length;
  if (lineCount > 0 && lines[lineCount - 1] === '') lineCount--; // final newline

  /* Pass 1: header lines; everything else continues the previous header. */
  const recs: Rec[] = [];
  let unparsed = 0;
  let nAndroid = 0;
  let nIos = 0;
  let last: Rec | undefined;
  for (let i = 0; i < lineCount; i++) {
    const raw = lines[i] ?? '';
    const line = cleanLine(raw);
    const h = matchHeader(line);
    if (h !== null) {
      const rec: Rec = {
        fmt: h.fmt,
        a: h.a,
        b: h.b,
        y: h.y,
        h: h.h,
        mi: h.mi,
        s: h.s,
        rest: h.rest,
        line,
        lrm: h.fmt === FMT_IOS && iosTextStartsWithLrm(raw),
        extra: null,
        ts: 0,
      };
      recs.push(rec);
      last = rec;
      if (h.fmt === FMT_IOS) nIos++;
      else nAndroid++;
    } else if (last !== undefined) {
      (last.extra ??= []).push(line);
    } else if (line.trim() !== '') {
      unparsed++;
    }
  }
  if (recs.length === 0) throw new ParseError('unrecognised-format');

  const fmt: LineFormat = nIos > nAndroid ? FMT_IOS : FMT_ANDROID;
  const platform: Platform = fmt === FMT_IOS ? 'ios' : 'android';
  const sameFmt = nIos > 0 && nAndroid > 0 ? recs.filter((r) => r.fmt === fmt) : recs;
  const { order: dateOrder, ambiguous } = opts.dateOrder
    ? { order: opts.dateOrder, ambiguous: false }
    : detectDateOrder(sameFmt);

  /*
   * Pass 2: timestamps. A header-looking line in the minority layout, or with an impossible
   * date/time under the chosen order, is really message text: fold it into the previous message.
   */
  const kept: Rec[] = [];
  for (const r of recs) {
    const ts = r.fmt === fmt ? toTimestamp(r, dateOrder) : null;
    if (ts !== null) {
      r.ts = ts;
      kept.push(r);
      continue;
    }
    const prev = kept[kept.length - 1];
    if (prev !== undefined) {
      appendLines(prev, [r.line]);
      if (r.extra !== null) appendLines(prev, r.extra);
    } else {
      unparsed += 1 + countNonEmpty(r.extra);
    }
  }
  if (kept.length === 0) throw new ParseError('unrecognised-format');

  /* Pass 3: messages vs system events. */
  let messages: Message[] = [];
  const lrmText: boolean[] = []; // parallel to messages: iPhone text with the U+200E marker but no known pattern
  const systemEvents: SystemEvent[] = [];
  const systemSenders = new Map<string, number>(); // iPhone: names that system lines were attributed to
  let sawLrm = false;

  for (const r of kept) {
    const rest = r.rest;
    let sender = '';
    let first = '';
    const ci = rest.indexOf(': ');
    if (ci > 0) {
      const name = rest.slice(0, ci);
      // Android system lines have no "Name: " part, but a quoted subject can contain ": ".
      const quotedSystem = r.fmt === FMT_ANDROID && endsInsideQuote(name) && classifySystemText(rest) !== null;
      if (!quotedSystem) {
        sender = name.trim();
        first = rest.slice(ci + 2);
      }
    } else if (rest.length > 1 && rest.endsWith(':') && (r.fmt === FMT_IOS || classifySystemText(rest) === null)) {
      sender = rest.slice(0, -1).trim(); // "Name:" with the text starting on the next line
    }

    if (sender === '') {
      const t = rest.trim();
      systemEvents.push({ ts: r.ts, type: classifySystemText(t) ?? 'other', text: t });
      unparsed += countNonEmpty(r.extra);
      continue;
    }

    const body = r.extra === null ? first.trim() : (first + '\n' + r.extra.join('\n')).trim();
    const info = classifyBody(body);

    if (r.fmt === FMT_IOS) {
      if (r.lrm) sawLrm = true;
      // iPhone system lines are attributed to the chat name with a U+200E marker.
      if (info.kind === 'text') {
        const sysType = r.lrm ? classifySystemText(info.text) : null;
        if (sysType !== null || isStrongSystemText(info.text)) {
          systemEvents.push({ ts: r.ts, type: sysType ?? classifySystemText(info.text) ?? 'other', text: info.text });
          systemSenders.set(sender, (systemSenders.get(sender) ?? 0) + 1);
          continue;
        }
      }
    }

    messages.push(toMessage(r.ts, sender, info));
    lrmText.push(r.fmt === FMT_IOS && r.lrm && info.kind === 'text');
  }

  /*
   * iPhone: a "sender" that system lines were attributed to (the group name), or that matches the
   * file-name title, and whose every remaining message is an unrecognised U+200E-marked line
   * (or, in files where the marker was stripped, a recognisable system phrase) is not a person.
   * Turn those lines into 'other'/typed system events so the group name never becomes a sender.
   */
  if (fmt === FMT_IOS) {
    const candidates = new Set(systemSenders.keys());
    const fileTitle = titleFromFileName(opts.fileName);
    if (fileTitle !== undefined) candidates.add(fileTitle);
    if (candidates.size > 0) {
      const allSystemLike = new Map<string, boolean>();
      for (let i = 0; i < messages.length; i++) {
        const m = messages[i]!;
        if (!candidates.has(m.sender)) continue;
        const like =
          m.kind === 'text' && (lrmText[i] === true || (!sawLrm && classifySystemText(m.text) !== null));
        allSystemLike.set(m.sender, (allSystemLike.get(m.sender) ?? true) && like);
      }
      const pseudo = new Set<string>();
      for (const [name, all] of allSystemLike) if (all) pseudo.add(name);
      if (pseudo.size > 0) {
        const people: Message[] = [];
        for (const m of messages) {
          if (pseudo.has(m.sender)) {
            systemEvents.push({ ts: m.ts, type: classifySystemText(m.text) ?? 'other', text: m.text });
            systemSenders.set(m.sender, (systemSenders.get(m.sender) ?? 0) + 1);
          } else {
            people.push(m);
          }
        }
        messages = people;
      }
    }
  }

  sortByTsIfNeeded(messages);
  sortByTsIfNeeded(systemEvents);

  const chat: RawChat = {
    messages,
    systemEvents,
    senders: countSenders(messages),
    platform,
    dateOrder,
    ambiguousDateOrder: ambiguous,
    years: distinctYears(messages),
    diagnostics: { lines: lineCount, unparsedLines: unparsed },
  };
  const title = inferTitle(opts.fileName, systemSenders, systemEvents);
  if (title !== undefined) chat.title = title;
  return chat;
}
