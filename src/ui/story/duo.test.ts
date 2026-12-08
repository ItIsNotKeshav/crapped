import { describe, expect, it } from 'vitest';
import { fakeMember } from '../../stats/__tests__/helpers';
import type { MemberStats, WrappedStats } from '../../types';
import { duoTitle, isDm, pairOf } from './duo';

const MIN = 60_000;

function dm(a: Partial<MemberStats>, b: Partial<MemberStats>, group: Record<string, unknown> = {}): WrappedStats {
  const x = fakeMember('a', { name: 'Asha', rank: 1, messages: 100, ...a });
  const y = fakeMember('b', { name: 'Bilal', rank: 2, messages: 100, ...b });
  const messages = x.messages + y.messages;
  return {
    members: [x, y],
    group: {
      totals: { messages, media: 0, laughs: 0 },
      streak: { days: 3 },
      avgWords: 5,
      ...group,
    },
  } as unknown as WrappedStats;
}

const label = (m: MemberStats) => m.name;

describe('pairOf', () => {
  it('only applies to two-person chats, viewer first', () => {
    const s = dm({ messages: 150 }, { messages: 50 });
    expect(isDm(s)).toBe(true);
    expect(pairOf(s, null)!.a.id).toBe('a');
    expect(pairOf(s, 'b')!.a.id).toBe('b');
    expect(pairOf({ members: [fakeMember('a'), fakeMember('b'), fakeMember('c')] } as unknown as WrappedStats, null)).toBeNull();
  });
});

describe('duoTitle', () => {
  const title = (s: WrappedStats) => duoTitle(s, pairOf(s, null)!, label).id;

  it('calls out a lopsided chat first', () => {
    const s = dm({ messages: 300 }, { messages: 60 });
    expect(title(s)).toBe('one-sided');
    expect(duoTitle(s, pairOf(s, null)!, label).line).toContain('Asha');
  });
  it('night shift', () => {
    expect(title(dm({ night: { count: 30, share: 0.3 } }, { night: { count: 20, share: 0.2 } }))).toBe('night-shift');
  });
  it('rapid fire needs both reply medians timed and fast', () => {
    const fast = { reply: { medianMs: 2 * MIN, samples: 20 } };
    expect(title(dm(fast, fast))).toBe('rapid-fire');
    expect(title(dm(fast, { reply: { medianMs: 2 * MIN, samples: 3 } }))).toBe('certified-duo');
  });
  it('daily ritual, meme exchange, comedy duo, pen pals, slow burn', () => {
    expect(title(dm({}, {}, { streak: { days: 45 } }))).toBe('daily-ritual');
    expect(title(dm({}, {}, { totals: { messages: 200, media: 60, laughs: 0 } }))).toBe('meme-exchange');
    expect(title(dm({}, {}, { totals: { messages: 200, media: 0, laughs: 40 } }))).toBe('comedy-duo');
    expect(title(dm({}, {}, { avgWords: 15 }))).toBe('pen-pals');
    expect(title(dm({ reply: { medianMs: 90 * MIN, samples: 12 } }, {}))).toBe('slow-burn');
  });
  it('falls back to a certified duo', () => {
    expect(title(dm({}, {}))).toBe('certified-duo');
  });
});
