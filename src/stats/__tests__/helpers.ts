import type { MediaType, MemberStats, Message, MessageKind, ParsedChat, SenderInfo } from '../../types';

export interface Row {
  /** 'YYYY-MM-DD HH:MM' or 'YYYY-MM-DD HH:MM:SS' (floating wall-clock). */
  t: string;
  s: string;
  text?: string;
  kind?: MessageKind;
  media?: MediaType;
  edited?: boolean;
  links?: number;
}

export function ts(t: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?$/.exec(t);
  if (!m) throw new Error(`bad test time: ${t}`);
  return Date.UTC(+m[1]!, +m[2]! - 1, +m[3]!, +(m[4] ?? 0), +(m[5] ?? 0), +(m[6] ?? 0));
}

export function msg(r: Row): Message {
  const kind = r.kind ?? 'text';
  const out: Message = { ts: ts(r.t), sender: r.s, text: kind === 'text' ? (r.text ?? 'hi') : '', kind };
  if (r.media) out.media = r.media;
  if (r.edited) out.edited = true;
  if (r.links) out.links = r.links;
  return out;
}

export interface ChatOpts {
  /** Extra/overriding sender info by id (displayName, isPhoneNumber). */
  senders?: Record<string, Partial<SenderInfo>>;
  title?: string;
  systemEvents?: number;
  year?: number;
}

export function chatFromMessages(messages: Message[], opts: ChatOpts = {}): ParsedChat {
  const counts = new Map<string, number>();
  for (const m of messages) counts.set(m.sender, (counts.get(m.sender) ?? 0) + 1);
  const senders: SenderInfo[] = [...counts].map(([id, messageCount]) => ({
    id,
    displayName: id,
    isPhoneNumber: /^\+?[\d\s-]+$/.test(id),
    messageCount,
    ...(opts.senders?.[id] ?? {}),
  }));
  senders.sort((a, b) => b.messageCount - a.messageCount);
  const year = opts.year ?? 2026;
  const chat: ParsedChat = {
    messages,
    systemEvents: Array.from({ length: opts.systemEvents ?? 0 }, (_, i) => ({
      ts: Date.UTC(year, 0, 1) + i,
      type: 'join' as const,
      text: 'X joined',
    })),
    senders,
    year,
    rangeStart: Date.UTC(year, 0, 1),
    rangeEnd: messages.length ? messages[messages.length - 1]!.ts : Date.UTC(year, 0, 1),
    dateOrder: 'DMY',
    ambiguousDateOrder: false,
    platform: 'android',
    isFallbackYear: false,
  };
  if (opts.title !== undefined) chat.title = opts.title;
  return chat;
}

/** Build a ParsedChat from compact rows, e.g. chat([{ t: '2026-01-01 09:00', s: 'Asha', text: 'hi' }]). */
export function chat(rows: Row[], opts: ChatOpts = {}): ParsedChat {
  return chatFromMessages(rows.map(msg), opts);
}

/** `count` rows by one sender starting at `start`, `stepMin` minutes apart. */
export function series(s: string, start: string, count: number, stepMin = 1, extra: Partial<Row> = {}): Row[] {
  const base = ts(start);
  const rows: Row[] = [];
  for (let i = 0; i < count; i++) {
    const d = new Date(base + i * stepMin * 60_000);
    const t = d.toISOString().slice(0, 19).replace('T', ' ');
    rows.push({ t, s, text: 'msg', ...extra });
  }
  return rows;
}

export function byName<T extends { name: string }>(list: T[], name: string): T {
  const found = list.find((m) => m.name === name);
  if (!found) throw new Error(`no member ${name}`);
  return found;
}

/** A complete MemberStats with neutral defaults, for title tests. */
export function fakeMember(id: string, overrides: Partial<MemberStats> = {}): MemberStats {
  const messages = overrides.messages ?? 100;
  const base: MemberStats = {
    id,
    name: id,
    messages,
    textMessages: messages,
    words: messages * 5,
    avgWords: 5,
    share: 0,
    rank: 1,
    activity: {
      hours: new Array<number>(24).fill(0),
      weekdays: new Array<number>(7).fill(0),
      months: new Array<number>(12).fill(0),
      busiestHour: 0,
      busiestWeekday: 0,
      busiestMonth: 0,
      busiestDay: null,
      activeDays: 0,
    },
    streak: { days: 0, start: null, end: null },
    night: { count: 0, share: 0 },
    starters: 0,
    killers: 0,
    reply: { medianMs: null, samples: 0 },
    bursts: { count: 0, longest: 0 },
    topWords: [],
    topEmojis: [],
    emojis: 0,
    swears: { count: 0, top: [] },
    laughs: 0,
    media: { total: 0, byType: {} },
    links: 0,
    deleted: 0,
    edited: 0,
    mentions: { made: 0, received: 0, topTarget: null },
    repliesMostTo: null,
    firstMessage: null,
    style: {
      avgChars: 20,
      avgWords: 5,
      emojiRate: 0,
      capsRatio: 0,
      punctuationRate: 0,
      questionRate: 0,
      laughRate: 0,
    },
  };
  return { ...base, ...overrides };
}

/** Assigns ranks by message count (desc, then name), like computeStats does. */
export function ranked(members: MemberStats[]): MemberStats[] {
  const total = members.reduce((s, m) => s + m.messages, 0);
  const sorted = members.slice().sort((a, b) => b.messages - a.messages || (a.name < b.name ? -1 : 1));
  return sorted.map((m, i) => ({ ...m, rank: i + 1, share: total ? m.messages / total : 0 }));
}
