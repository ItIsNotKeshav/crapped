import { describe, expect, it } from 'vitest';
import { fakeMember } from '../../stats/__tests__/helpers';
import type { MemberStats, WrappedStats } from '../../types';
import { relationsFor } from './relations';

const MIN = 60_000;

function chat(members: MemberStats[], topDuo: WrappedStats['group']['topDuo'] = null): WrappedStats {
  return {
    members,
    eligibleMemberIds: members.filter((m) => m.messages >= 50).map((m) => m.id),
    group: { topDuo },
  } as unknown as WrappedStats;
}

describe('relationsFor', () => {
  it('links replies, tags, fans and the duo by name', () => {
    const s = chat(
      [
        fakeMember('a', { name: 'Asha', messages: 120, repliesMostTo: { value: 'b', count: 40 }, mentions: { made: 9, received: 2, topTarget: { value: 'c', count: 7 } } }),
        fakeMember('b', { name: 'Bilal', messages: 90, repliesMostTo: { value: 'a', count: 31 } }),
        fakeMember('c', { name: 'Chen', messages: 60, repliesMostTo: { value: 'a', count: 12 } }),
      ],
      { a: 'a', b: 'b', aName: 'Asha', bName: 'Bilal', score: 1 },
    );
    const r = relationsFor(s, 'a');
    expect(r.repliesTo).toEqual({ id: 'b', name: 'Bilal', count: 40 });
    expect(r.tags).toEqual({ id: 'c', name: 'Chen', count: 7 });
    expect(r.fans.map((f) => f.name)).toEqual(['Bilal', 'Chen']);
    expect(r.duo).toBe('Bilal');
    expect(relationsFor(s, 'b').duo).toBe('Asha');
    expect(relationsFor(s, 'c').duo).toBeNull();
  });

  it('handles missing relations and unknown ids', () => {
    const s = chat([fakeMember('a', { messages: 80 }), fakeMember('b', { messages: 80 })]);
    const r = relationsFor(s, 'a');
    expect(r.repliesTo).toBeNull();
    expect(r.tags).toBeNull();
    expect(r.fans).toEqual([]);
    expect(relationsFor(s, 'zzz').standings).toBeNull();
  });

  it('does not rank members under the eligibility bar', () => {
    const s = chat([fakeMember('a', { messages: 49 }), fakeMember('b', { messages: 200 }), fakeMember('c', { messages: 100 })]);
    expect(relationsFor(s, 'a').standings).toBeNull();
    expect(relationsFor(s, 'c').standings?.find((x) => x.key === 'messages')).toMatchObject({ rank: 2, of: 2, leader: 'b' });
  });

  it('needs someone to compare with', () => {
    expect(relationsFor(chat([fakeMember('a', { messages: 300 }), fakeMember('b', { messages: 10 })]), 'a').standings).toBeNull();
  });

  it('ranks ties together and the fastest reply first', () => {
    const s = chat([
      fakeMember('a', { messages: 100, laughs: 5, reply: { medianMs: 2 * MIN, samples: 20 } }),
      fakeMember('b', { messages: 100, laughs: 9, reply: { medianMs: 30 * MIN, samples: 20 } }),
      fakeMember('c', { messages: 60, laughs: 5, reply: { medianMs: 1 * MIN, samples: 3 } }),
    ]);
    const st = (id: string, key: string) => relationsFor(s, id).standings?.find((x) => x.key === key);
    expect(st('a', 'messages')).toMatchObject({ rank: 1, leader: null });
    expect(st('b', 'messages')).toMatchObject({ rank: 1 });
    expect(st('a', 'laughs')).toMatchObject({ rank: 2, of: 3, leader: 'b' });
    expect(st('c', 'laughs')).toMatchObject({ rank: 2 });
    // c has too few reply samples: not ranked on speed, and not counted for others
    expect(st('a', 'reply')).toMatchObject({ rank: 1, of: 2, value: '2m' });
    expect(st('b', 'reply')).toMatchObject({ rank: 2, leader: 'a' });
    expect(st('c', 'reply')).toBeUndefined();
  });
});
