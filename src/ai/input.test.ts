import { describe, expect, it } from 'vitest';
import type { MemberStats, Message, ParsedChat, WrappedStats } from '../types';
import { buildAiInput, evenIndices, sampleMessages } from './input';
import { cleanSample, truncateText } from './text';

const YEAR = 2026;
const DAY = 86_400_000;
const start = Date.UTC(YEAR, 0, 1);

function msg(i: number, sender: string, text: string, extra: Partial<Message> = {}): Message {
  return { ts: start + i * (DAY / 4), sender, text, kind: 'text', ...extra };
}

function fakeMember(id: string, over: Partial<MemberStats> = {}): MemberStats {
  return {
    id,
    name: id.toUpperCase(),
    messages: 100,
    textMessages: 90,
    words: 500,
    avgWords: 5.5,
    share: 0.5,
    rank: 1,
    activity: {
      hours: Array.from({ length: 24 }, (_, h) => h),
      weekdays: new Array(7).fill(0),
      months: new Array(12).fill(0),
      busiestHour: 23,
      busiestWeekday: 0,
      busiestMonth: 0,
      busiestDay: null,
      activeDays: 10,
    },
    streak: { days: 0, start: null, end: null },
    night: { count: 10, share: 0.1 },
    starters: 0,
    killers: 0,
    reply: { medianMs: 120_000, samples: 20 },
    bursts: { count: 5, longest: 7 },
    topWords: [],
    topEmojis: [
      { value: '\u{1F602}', count: 10 },
      { value: '\u{1F480}', count: 4 },
    ],
    emojis: 20,
    swears: { count: 9, top: [] },
    laughs: 12,
    media: { total: 10, byType: {} },
    links: 0,
    deleted: 0,
    edited: 0,
    mentions: { made: 0, received: 0, topTarget: null },
    repliesMostTo: null,
    firstMessage: null,
    style: {
      avgChars: 25,
      avgWords: 5.5,
      emojiRate: 0.3,
      capsRatio: 0.05,
      punctuationRate: 0.2,
      questionRate: 0.1,
      laughRate: 0.15,
    },
    ...over,
  };
}

function fakeChat(messages: Message[]): ParsedChat {
  return {
    messages,
    systemEvents: [],
    senders: [],
    year: YEAR,
    rangeStart: start,
    rangeEnd: messages.at(-1)?.ts ?? start,
    dateOrder: 'DMY',
    ambiguousDateOrder: false,
    platform: 'android',
    isFallbackYear: false,
  };
}

function fakeStats(members: MemberStats[]): WrappedStats {
  return {
    year: YEAR,
    rangeStart: start,
    rangeEnd: start + 364 * DAY,
    members,
    group: {} as WrappedStats['group'],
    titles: {},
    eligibleMemberIds: members.filter((m) => m.messages >= 50).map((m) => m.id),
  };
}

describe('evenIndices', () => {
  it('returns everything when n <= count', () => {
    expect(evenIndices(3, 5)).toEqual([0, 1, 2]);
    expect(evenIndices(0, 5)).toEqual([]);
  });

  it('spreads picks across the whole range', () => {
    const idx = evenIndices(1000, 500);
    expect(idx).toHaveLength(500);
    expect(idx[0]).toBeLessThanOrEqual(1);
    expect(idx.at(-1)).toBeGreaterThanOrEqual(998);
    for (let i = 1; i < idx.length; i++) expect(idx[i]! - idx[i - 1]!).toBe(2);
  });
});

describe('cleanSample', () => {
  it('drops very short and link-only messages, strips URLs from mixed ones', () => {
    expect(cleanSample('ok')).toBeNull();
    expect(cleanSample('  k ')).toBeNull();
    expect(cleanSample('https://example.com/x?y=1', true)).toBeNull();
    expect(cleanSample('dekh ye https://example.com/x lol', true)).toBe('dekh ye lol');
    expect(cleanSample('line one\n\nline   two')).toBe('line one line two');
  });

  it('truncates to 200 chars without splitting an emoji', () => {
    const long = 'a'.repeat(199) + '\u{1F602}\u{1F602}';
    const out = cleanSample(long)!;
    expect(out.length).toBeLessThanOrEqual(200);
    expect(out).toBe('a'.repeat(199));
    expect(truncateText('ab\u{1F602}', 3)).toBe('ab');
  });
});

describe('sampleMessages', () => {
  it('caps at 500 and spreads samples across the year', () => {
    // 1460 messages over the year (4 a day), each tagged with its month.
    const messages = Array.from({ length: 1460 }, (_, i) => {
      const month = new Date(start + i * (DAY / 4)).getUTCMonth();
      return msg(i, 'a', `message number ${i} in month ${month}`);
    });
    const samples = sampleMessages(messages);
    expect(samples).toHaveLength(500);
    const months = new Set(samples.map((s) => Number(/month (\d+)/.exec(s)![1])));
    expect(months.size).toBe(12);
    expect(samples[0]).toMatch(/month 0$/);
    expect(samples.at(-1)).toMatch(/month 11$/);
  });

  it('skips media, deleted, link-only and very short messages', () => {
    const messages: Message[] = [
      msg(0, 'a', 'kal milte hain'),
      msg(1, 'a', '', { kind: 'media', media: 'photo' }),
      msg(2, 'a', '', { kind: 'deleted' }),
      msg(3, 'a', 'https://example.com/reel/123', { links: 1 }),
      msg(4, 'a', 'ok'),
      msg(5, 'a', 'k'),
      msg(6, 'a', 'hmm'),
      msg(7, 'a', 'dekho https://example.com bhai', { links: 1 }),
    ];
    expect(sampleMessages(messages)).toEqual(['kal milte hain', 'hmm', 'dekho bhai']);
  });

  it('still fills the cap when some picks clean to nothing', () => {
    const messages = Array.from({ length: 2000 }, (_, i) =>
      i % 2 === 0 ? msg(i, 'a', `https://example.com/${i}`, { links: 1 }) : msg(i, 'a', `real text ${i}`),
    );
    const samples = sampleMessages(messages);
    expect(samples).toHaveLength(500);
    expect(samples.every((s) => s.startsWith('real text'))).toBe(true);
  });
});

describe('buildAiInput', () => {
  it('builds per-member samples, habits and hours from stats', () => {
    const messages = [
      msg(0, 'a', 'bhai kya scene hai'),
      msg(1, 'b', 'kal 5 baje milte hain'),
      msg(2, 'a', '', { kind: 'media', media: 'sticker' }),
      msg(3, 'b', 'ok'),
      msg(4, 'a', 'pagal hai kya'),
    ];
    const a = fakeMember('a');
    const b = fakeMember('b', { messages: 40, textMessages: 0, avgWords: 1, reply: { medianMs: null, samples: 0 } });
    const input = buildAiInput(fakeChat(messages), fakeStats([a, b]));

    expect(input.year).toBe(YEAR);
    expect(input.members.map((m) => m.id)).toEqual(['a', 'b']);
    const ma = input.members[0]!;
    expect(ma.samples).toEqual(['bhai kya scene hai', 'pagal hai kya']);
    expect(ma.name).toBe('A');
    expect(ma.messages).toBe(100);
    expect(ma.hours).toHaveLength(24);
    expect(ma.topEmojis).toEqual(['\u{1F602}', '\u{1F480}']);
    expect(ma.habits).toEqual({
      nightShare: 0.1,
      swearRate: 9 / 90,
      laughRate: 0.15,
      emojiRate: 0.3,
      avgWords: 5.5,
      mediaRate: 10 / 100,
      burstRate: 5 / 100,
      replyMedianMs: 120_000,
    });
    const mb = input.members[1]!;
    expect(mb.samples).toEqual(['kal 5 baje milte hain']);
    expect(mb.habits.swearRate).toBe(0); // no division by zero
    expect(mb.habits.replyMedianMs).toBeNull();
  });

  it('does not mutate stats (style copied)', () => {
    const a = fakeMember('a');
    const input = buildAiInput(fakeChat([msg(0, 'a', 'hello there')]), fakeStats([a]));
    input.members[0]!.style.avgChars = 999;
    input.members[0]!.hours[0] = 999;
    expect(a.style.avgChars).toBe(25);
    expect(a.activity.hours[0]).toBe(0);
  });
});
