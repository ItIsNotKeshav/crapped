import { describe, expect, it } from 'vitest';
import type { TitleAssignment, TitleDef, TitlesFile } from '../../types';
import { pickTitleDef, renderRoast } from '../index';

const def: TitleDef = {
  id: 'unemployed',
  name: 'The Unemployed',
  emoji: '💼',
  trigger: 'Most messages in the group',
  vars: ['n', 'pct', 'name', 'group', 'rank'],
  roasts: {
    savage: ['{n} messages. Get a job.', '{name} is rank {rank} in {group}.', '{pct}% of {group} is you.'],
    mild: [],
  },
};

const assignment: TitleAssignment = {
  memberId: 'Asha',
  titleId: 'unemployed',
  z: 1.2,
  vars: { name: 'Asha', rank: '1', total: '1,234', group: 'Goa Trip', n: '1,234', pct: '42' },
};

describe('renderRoast', () => {
  it('fills placeholders from vars and picks the template by seed', () => {
    expect(renderRoast(def, assignment, 'savage', 0)).toBe('1,234 messages. Get a job.');
    expect(renderRoast(def, assignment, 'savage', 1)).toBe('Asha is rank 1 in Goa Trip.');
    expect(renderRoast(def, assignment, 'savage', 5)).toBe('42% of Goa Trip is you.');
    expect(renderRoast(def, assignment, 'savage', -1)).toBe('42% of Goa Trip is you.');
  });

  it('default seed is deterministic per member + title', () => {
    const a = renderRoast(def, assignment, 'savage');
    expect(renderRoast(def, assignment, 'savage')).toBe(a);
    expect(def.roasts.savage.length).toBe(3);
    expect(a).not.toMatch(/[{}]/);
  });

  it('falls back to the other level when one is empty', () => {
    expect(renderRoast(def, assignment, 'mild', 0)).toBe('1,234 messages. Get a job.');
    const mildOnly: TitleDef = { ...def, roasts: { savage: [], mild: ['Hi {name}.'] } };
    expect(renderRoast(mildOnly, assignment, 'savage')).toBe('Hi Asha.');
  });

  it('uses the trigger when no templates exist at all', () => {
    expect(renderRoast({ ...def, roasts: { savage: [], mild: [] } }, assignment, 'savage')).toBe(
      'Most messages in the group',
    );
  });

  it('replaces missing vars sensibly and never leaves a placeholder', () => {
    const bare: TitleAssignment = { memberId: 'x', titleId: 'npc', z: 0, vars: { name: 'Asha' } };
    const t: TitleDef = {
      ...def,
      roasts: { savage: ['{t} to reply. {name} sent {n} texts, {pct}% of {group}. Rank {rank}, {total} total.'], mild: [] },
    };
    const out = renderRoast(t, bare, 'savage');
    expect(out).toBe('Forever to reply. Asha sent so many texts, way too much of the group. Rank top, so many total.');
    expect(out).not.toMatch(/[{}]/);
  });

  it('removes unknown placeholders and tidies spacing', () => {
    const t: TitleDef = { ...def, roasts: { savage: ['You {foo} are {bar}, {name}!'], mild: [] } };
    expect(renderRoast(t, assignment, 'savage')).toBe('You are, Asha!');
  });

  it('does not re-expand placeholders that appear inside values', () => {
    const weird: TitleAssignment = { ...assignment, vars: { ...assignment.vars, name: '{n}' } };
    expect(renderRoast(def, weird, 'savage', 1)).toBe('{n} is rank 1 in Goa Trip.');
  });
});

describe('pickTitleDef', () => {
  it('finds a definition by id', () => {
    const file: TitlesFile = { version: 1, titles: [def, { ...def, id: 'ghost', name: 'The Ghost' }] };
    expect(pickTitleDef(file, 'ghost')?.name).toBe('The Ghost');
    expect(pickTitleDef(file, 'coward')).toBeUndefined();
  });
});
