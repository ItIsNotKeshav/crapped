import { describe, expect, it } from 'vitest';
import type { AiInput, VibeId, VibeMix } from '../types';
import { VIBE_IDS } from '../types';
import {
  hinglishGroup,
  makeMember,
  SONGS_FIXTURE,
  VIBES_FIXTURE,
  WHOLESOME_TEXTS,
} from './__fixtures__/hinglish';
import { habitContext } from './habits';
import { computeRulesAi } from './rules';
import { compileVibeRules, rulesVibeDistribution, sampleVibeEvidence } from './vibe';
import { sanitizeContent } from './content';
import { hindiShare, tokenize } from './text';

const DATA = { vibes: VIBES_FIXTURE, songs: SONGS_FIXTURE };

function topVibe(mix: VibeMix): VibeId {
  return VIBE_IDS.reduce((best, id) => (mix[id] > mix[best] ? id : best), VIBE_IDS[0]!);
}

function sum(mix: VibeMix): number {
  return VIBE_IDS.reduce((a, id) => a + mix[id], 0);
}

describe('rules vibe (Hinglish)', () => {
  const input = hinglishGroup();
  const res = computeRulesAi(input, DATA);

  it('is labelled as the rules source', () => {
    expect(res.source).toBe('rules');
  });

  it.each([
    ['rohan', 'chaotic'],
    ['priya', 'planner'],
    ['ananya', 'wholesome'],
    ['vikram', 'dry'],
    ['kabir', 'chaotic'],
  ] as const)('%s reads as %s', (id, vibe) => {
    const mix = res.members[id]!.vibe;
    expect(topVibe(mix)).toBe(vibe);
    // The obvious vibe clearly leads the runner-up.
    const sorted = VIBE_IDS.map((v) => mix[v]).sort((a, b) => b - a);
    expect(sorted[0]! - sorted[1]!).toBeGreaterThanOrEqual(30);
  });

  it('every mix is integers summing to 100, and nobody is 100% one vibe', () => {
    for (const m of Object.values(res.members)) {
      expect(sum(m.vibe)).toBe(100);
      expect(VIBE_IDS.every((id) => Number.isInteger(m.vibe[id]) && m.vibe[id] >= 0)).toBe(true);
      expect(Math.max(...VIBE_IDS.map((id) => m.vibe[id]))).toBeLessThan(100);
    }
    expect(sum(res.group.vibe)).toBe(100);
  });

  it('group vibe is message-weighted and led by the chaotic majority', () => {
    expect(topVibe(res.group.vibe)).toBe('chaotic');
  });

  it('habit nudges move the mix: heavy night texting adds unhinged', () => {
    const ctx = habitContext(input);
    const rules = compileVibeRules(sanitizeContent(DATA));
    const base = makeMember({ id: 'x', name: 'X', messages: 80, texts: WHOLESOME_TEXTS, peakHour: 20 });
    const owl = makeMember({ id: 'y', name: 'Y', messages: 80, texts: WHOLESOME_TEXTS, peakHour: 2, habits: { nightShare: 0.45 } });
    const a = rulesVibeDistribution(base, ctx, rules);
    const b = rulesVibeDistribution(owl, ctx, rules);
    expect(b.unhinged).toBeGreaterThan(a.unhinged + 0.05);
  });

  it('dry keywords only count in short replies', () => {
    const rules = compileVibeRules(sanitizeContent(DATA));
    expect(sampleVibeEvidence('hmm ok', rules).dry).toBeGreaterThan(0);
    expect(sampleVibeEvidence('ok so the plan is kal 5 baje sab reach karo', rules).dry).toBe(0);
    expect(sampleVibeEvidence('ok so the plan is kal 5 baje sab reach karo', rules).planner).toBeGreaterThan(1);
  });

  it('matches elongated spellings and emoji variants', () => {
    const rules = compileVibeRules(sanitizeContent(DATA));
    expect(sampleVibeEvidence('pagalllll ho kya', rules).chaotic).toBeGreaterThan(0);
    expect(sampleVibeEvidence('love you \u{2764}', rules).wholesome).toBeGreaterThan(0); // no variation selector
  });
});

describe('rules Text Twin', () => {
  const res = computeRulesAi(hinglishGroup(), DATA);

  it('pairs the two chaotic night owls', () => {
    expect(res.members.rohan!.twin!.memberId).toBe('kabir');
    expect(res.members.kabir!.twin!.memberId).toBe('rohan');
  });

  it('gives exactly 3 traits, a 0-100 match and an opposite that is not the twin', () => {
    for (const [id, m] of Object.entries(res.members)) {
      const t = m.twin!;
      expect(t).not.toBeNull();
      expect(t.traits).toHaveLength(3);
      expect(new Set(t.traits).size).toBe(3);
      expect(t.matchPct).toBeGreaterThanOrEqual(0);
      expect(t.matchPct).toBeLessThanOrEqual(100);
      expect(t.memberId).not.toBe(id);
      expect(t.opposite.memberId).not.toBe(id);
      expect(t.opposite.memberId).not.toBe(t.memberId);
      expect(t.opposite.matchPct).toBeLessThanOrEqual(t.matchPct);
    }
  });

  it('mentions a shared favourite emoji when there is one', () => {
    expect(res.members.rohan!.twin!.traits).toContain('Same \u{1F602} addiction');
  });

  it('is null for everyone with fewer than 3 eligible (>= 50 messages) members', () => {
    const input = hinglishGroup();
    input.members = input.members.map((m, i) => (i < 3 ? { ...m, messages: 49 } : m));
    const r = computeRulesAi(input, DATA);
    expect(Object.values(r.members).every((m) => m.twin === null)).toBe(true);
  });

  it('is null for ineligible members only, when 3+ are eligible', () => {
    const input = hinglishGroup();
    input.members[3] = { ...input.members[3]!, messages: 10 };
    const r = computeRulesAi(input, DATA);
    expect(r.members.vikram!.twin).toBeNull();
    expect(r.members.rohan!.twin).not.toBeNull();
    expect(Object.values(r.members).every((m) => m.twin?.memberId !== 'vikram')).toBe(true);
  });
});

describe('rules song match', () => {
  const input = hinglishGroup();
  const res = computeRulesAi(input, DATA);
  const picks = [...Object.values(res.members).map((m) => m.song!), res.group.song!];

  it('gives every member and the group a song, all unique within the group', () => {
    expect(picks.every(Boolean)).toBe(true);
    expect(new Set(picks.map((p) => p.songId)).size).toBe(picks.length);
  });

  it('matches songs to the vibe', () => {
    const tagsOf = (songId: string) => SONGS_FIXTURE.songs.find((s) => s.id === songId)!.tags;
    expect(tagsOf(res.members.priya!.song!.songId)).toContain('planner');
    expect(tagsOf(res.members.ananya!.song!.songId)).toContain('wholesome');
    expect(tagsOf(res.members.vikram!.song!.songId)).toContain('dry');
  });

  it('builds a Spotify search link only and a reason without chat text', () => {
    for (const p of picks) {
      expect(p.spotifyUrl).toBe(`https://open.spotify.com/search/${encodeURIComponent(`${p.title} ${p.artist}`)}`);
      expect(p.reason.length).toBeGreaterThan(10);
    }
    const allSamples = input.members.flatMap((m) => m.samples);
    for (const p of picks) {
      for (const s of allSamples) if (s.length >= 8) expect(p.reason.toLowerCase()).not.toContain(s.toLowerCase());
      for (const w of ['bakwaas', 'pagal', 'baje', 'yaar', 'hmm']) expect(p.reason.toLowerCase()).not.toContain(w);
    }
  });

  it('reuses songs only when the group outnumbers the catalogue', () => {
    const tiny = { vibes: VIBES_FIXTURE, songs: { version: 1 as const, songs: SONGS_FIXTURE.songs.slice(0, 3) } };
    const r = computeRulesAi(input, tiny);
    const ids = [...Object.values(r.members).map((m) => m.song!.songId), r.group.song!.songId];
    expect(ids.every(Boolean)).toBe(true);
    expect(new Set(ids).size).toBe(3);
  });
});

describe('rules robustness', () => {
  it('works with empty content (no songs, no vibe vocabulary)', () => {
    const r = computeRulesAi(hinglishGroup(), { vibes: { version: 1, vibes: [] }, songs: { version: 1, songs: [] } });
    for (const m of Object.values(r.members)) {
      expect(sum(m.vibe)).toBe(100);
      expect(m.song).toBeNull();
    }
    // Built-in lexicon still recognises the obvious ones.
    expect(topVibe(r.members.priya!.vibe)).toBe('planner');
    expect(topVibe(r.members.vikram!.vibe)).toBe('dry');
  });

  it('handles members without samples and empty groups', () => {
    const silent = makeMember({ id: 's', name: 'S', messages: 60, texts: [], peakHour: 12 });
    silent.habits.avgWords = 0;
    const r = computeRulesAi({ year: 2026, members: [silent] }, DATA);
    expect(sum(r.members.s!.vibe)).toBe(100);
    expect(r.members.s!.twin).toBeNull();
    expect(r.members.s!.song).not.toBeNull();

    const empty: AiInput = { year: 2026, members: [] };
    const e = computeRulesAi(empty, DATA);
    expect(e.members).toEqual({});
    expect(sum(e.group.vibe)).toBe(100);
    expect(e.group.song).toBeNull();
  });

  it('ignores malformed content entries', () => {
    const bad = {
      vibes: { version: 1, vibes: [{ id: 'nope' }, null, { ...VIBES_FIXTURE.vibes[0], keywords: 'x' }] },
      songs: { version: 1, songs: [{ id: 'a' }, { id: 'b', title: 'B', artist: 'C', tags: ['party', 'bogus'] }] },
    } as unknown as Parameters<typeof computeRulesAi>[1];
    const r = computeRulesAi(hinglishGroup(), bad);
    expect(Object.values(r.members).every((m) => sum(m.vibe) === 100)).toBe(true);
    expect(r.group.song?.songId ?? Object.values(r.members)[0]!.song?.songId).toBe('b');
  });
});

describe('text helpers', () => {
  it('tokenizes Devanagari with combining marks', () => {
    expect(tokenize('\u{915}\u{94D}\u{92F}\u{93E} \u{92C}\u{93E}\u{924} \u{939}\u{948}')).toEqual(['\u{915}\u{94D}\u{92F}\u{93E}', '\u{92C}\u{93E}\u{924}', '\u{939}\u{948}']);
  });

  it('estimates the Hinglish share', () => {
    expect(hindiShare(['kal 5 baje milte hain', 'bhai kya scene hai', 'see you tomorrow'])).toBeCloseTo(2 / 3, 5);
    expect(hindiShare(['\u{915}\u{94D}\u{92F}\u{93E} \u{92C}\u{93E}\u{924} \u{939}\u{948}'])).toBe(1);
    expect(hindiShare([])).toBe(0);
  });
});
