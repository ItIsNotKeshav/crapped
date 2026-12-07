import { describe, expect, it } from 'vitest';
import type { MemberStats, TitleId } from '../../types';
import { assignTitles, SCORED_TITLE_IDS, TITLE_RULES } from '../index';
import { TITLE_METRICS } from '../../types';
import { fakeMember, ranked } from './helpers';

const MIN = 60_000;
const ids = (ms: MemberStats[]) => ms.map((m) => m.id);
const titleOf = (r: ReturnType<typeof assignTitles>) =>
  Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v.titleId])) as Record<string, TitleId>;

describe('assignTitles', () => {
  it('covers every scored title in TITLE_METRICS', () => {
    expect([...SCORED_TITLE_IDS].sort()).toEqual(Object.keys(TITLE_METRICS).sort());
    for (const id of SCORED_TITLE_IDS) expect(TITLE_RULES[id]).toBeDefined();
  });

  it('members outside eligibleIds are ghosts; a single eligible member is unemployed', () => {
    const ms = ranked([fakeMember('Asha', { messages: 120 }), fakeMember('Bilal', { messages: 49 })]);
    const r = assignTitles(ms, ['Asha'], 'Goa Trip');
    expect(r['Bilal']).toEqual({
      memberId: 'Bilal',
      titleId: 'ghost',
      z: 0,
      vars: { name: 'Bilal', rank: '2', total: '49', group: 'Goa Trip', n: '49' },
    });
    expect(r['Asha']).toMatchObject({ titleId: 'unemployed', z: 0, vars: { n: '120', pct: '71', rank: '1' } });
  });

  it('no eligible members -> everyone is a ghost', () => {
    const ms = ranked([fakeMember('Asha', { messages: 10 }), fakeMember('Bilal', { messages: 5 })]);
    expect(titleOf(assignTitles(ms, []))).toEqual({ Asha: 'ghost', Bilal: 'ghost' });
  });

  it('greedy: strongest z first, then the next free member takes the title', () => {
    // coward: A 0.1 deletions/msg vs 0 -> zA = 1.73; gutter: A .3, B .2, C/D 0 -> zA = 1.35, zB = 0.58
    const ms = ranked([
      fakeMember('A', { deleted: 10, swears: { count: 30, top: [] } }),
      fakeMember('B', { swears: { count: 20, top: [] } }),
      fakeMember('C'),
      fakeMember('D'),
    ]);
    const r = assignTitles(ms, ids(ms));
    expect(titleOf(r)).toEqual({ A: 'coward', B: 'gutter_mouth', C: 'npc', D: 'npc' });
    expect(r['A']!.z).toBeCloseTo(Math.sqrt(3));
    expect(r['B']!.z).toBeCloseTo(0.075 / Math.sqrt(0.0671875 / 4));
    expect(r['A']!.vars.n).toBe('10');
    expect(r['B']!.vars.n).toBe('20');
  });

  it('equal z: title priority (PRD order) then member rank', () => {
    // two members: every differing metric gives z = +-1
    const ms = ranked([
      fakeMember('A', { messages: 200, textMessages: 200, swears: { count: 10, top: [] } }),
      fakeMember('B', { messages: 100, textMessages: 100, deleted: 5 }),
    ]);
    const r = assignTitles(ms, ids(ms));
    expect(titleOf(r)).toEqual({ A: 'unemployed', B: 'coward' });
  });

  it('std 0 -> no candidates -> npc', () => {
    const ms = ranked([fakeMember('A'), fakeMember('B'), fakeMember('C')]);
    expect(titleOf(assignTitles(ms, ids(ms)))).toEqual({ A: 'npc', B: 'npc', C: 'npc' });
  });

  it('raw thresholds stop silly titles', () => {
    const ms = ranked([
      fakeMember('A', { deleted: 1 }), // 1 deletion < 2
      fakeMember('B', { swears: { count: 2, top: [] } }), // 2 swears < 3
      fakeMember('C'),
    ]);
    expect(titleOf(assignTitles(ms, ids(ms)))).toEqual({ A: 'npc', B: 'npc', C: 'npc' });
  });

  it('members with no reply samples are skipped for reply titles; t is filled', () => {
    const ms = ranked([
      fakeMember('A', { reply: { medianMs: 30 * MIN, samples: 20 } }),
      fakeMember('B', { reply: { medianMs: 1 * MIN, samples: 20 } }),
      fakeMember('C', { reply: { medianMs: null, samples: 0 } }),
    ]);
    const r = assignTitles(ms, ids(ms));
    expect(titleOf(r)).toEqual({ A: 'read_at_2019', B: 'speed_demon', C: 'npc' });
    expect(r['A']!.vars.t).toBe('30m');
    expect(r['B']!.vars.t).toBe('1m');
  });

  it('reply titles need 10 samples', () => {
    const ms = ranked([
      fakeMember('A', { reply: { medianMs: 30 * MIN, samples: 9 } }),
      fakeMember('B', { reply: { medianMs: 1 * MIN, samples: 9 } }),
    ]);
    expect(titleOf(assignTitles(ms, ids(ms)))).toEqual({ A: 'npc', B: 'npc' });
  });

  it('dry_texter (negated avg words) and share vars', () => {
    const ms = ranked([
      fakeMember('A', { avgWords: 12 }),
      fakeMember('B', { avgWords: 2 }),
      fakeMember('C', { avgWords: 6, night: { count: 40, share: 0.4 } }),
    ]);
    const r = assignTitles(ms, ids(ms));
    expect(r['B']).toMatchObject({ titleId: 'dry_texter', vars: { n: '2' } });
    expect(r['A']).toMatchObject({ titleId: 'essayist', vars: { n: '12' } });
    expect(r['C']).toMatchObject({ titleId: 'night_owl', vars: { n: '40', pct: '40' } });
  });

  it('weekend and early-bird shares come from the activity buckets', () => {
    const act = (weekend: number, morning: number) => {
      const m = fakeMember('x');
      const wd = (100 - weekend) / 5;
      const weekdays = [weekend / 2, wd, wd, wd, wd, wd, weekend / 2];
      const hours = new Array<number>(24).fill(0);
      hours[6] = morning;
      hours[13] = 100 - morning;
      return { ...m.activity, weekdays, hours };
    };
    const ms = ranked([
      fakeMember('A', { activity: act(60, 0) }),
      fakeMember('B', { activity: act(10, 40) }),
      fakeMember('C', { activity: act(10, 0) }),
    ]);
    const r = assignTitles(ms, ids(ms));
    expect(r['A']).toMatchObject({ titleId: 'weekend_warrior', vars: { n: '60', pct: '60' } });
    expect(r['B']).toMatchObject({ titleId: 'early_bird', vars: { n: '40', pct: '40' } });
  });

  it('scored titles are unique; npc may repeat; every member gets exactly one', () => {
    let seed = 42;
    const rand = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
    const members: MemberStats[] = [];
    for (let i = 0; i < 30; i++) {
      const messages = 50 + Math.floor(rand() * 2000);
      members.push(
        fakeMember(`m${i}`, {
          messages,
          textMessages: messages,
          avgWords: 1 + rand() * 12,
          killers: Math.floor(rand() * 40),
          starters: Math.floor(rand() * 40),
          deleted: Math.floor(rand() * 10),
          swears: { count: Math.floor(rand() * 50), top: [] },
          laughs: Math.floor(rand() * 100),
          emojis: Math.floor(rand() * 300),
          media: { total: Math.floor(rand() * 100), byType: {} },
          night: { count: 20, share: rand() * 0.4 },
        }),
      );
    }
    const ms = ranked(members);
    const r = assignTitles(ms, ids(ms).concat(['not-a-member']));
    expect(Object.keys(r).sort()).toEqual(ids(ms).sort());
    const scored = Object.values(r)
      .map((a) => a.titleId)
      .filter((t) => t !== 'npc');
    expect(new Set(scored).size).toBe(scored.length);
    expect(scored.length).toBeGreaterThan(5);
    for (const a of Object.values(r)) {
      if (a.titleId !== 'npc') expect(a.z).toBeGreaterThan(0);
    }
  });

  it('defaults group to "the group"', () => {
    const ms = ranked([fakeMember('A')]);
    expect(assignTitles(ms, ['A'])['A']!.vars.group).toBe('the group');
    expect(assignTitles(ms, ['A'], '   ')['A']!.vars.group).toBe('the group');
  });
});
