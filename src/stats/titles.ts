import { TITLE_METRICS } from '../types';
import type { MemberStats, RoastVars, TitleAssignment, TitleId } from '../types';
import { MINUTE_MS, MORNING_END_HOUR, MORNING_START_HOUR, REPLY_AWARD_MIN_SAMPLES } from './constants';
import { formatDuration, formatNumber } from './format';
import { safeDiv } from './util';

export type ScoredTitleId = Exclude<TitleId, 'ghost' | 'npc'>;

/** Scored titles in priority order (the PRD table first, then the large-group fallbacks). Breaks exact z ties. */
export const SCORED_TITLE_IDS: readonly ScoredTitleId[] = Object.freeze(Object.keys(TITLE_METRICS) as ScoredTitleId[]);

export interface TitleRule {
  /** Raw metric, oriented so that higher = more deserving. null = no data (member skipped for this title). */
  score(m: MemberStats): number | null;
  /** Minimum raw thresholds so a tiny absolute value never wins a title just because the group is quiet. */
  qualifies(m: MemberStats): boolean;
  /** Title-specific roast vars: n (headline count), pct (integer percent), t (duration). */
  vars(m: MemberStats): RoastVars;
}

const pct = (share: number) => String(Math.round(share * 100));
const n = (x: number) => formatNumber(Math.round(x));

const weekendCount = (m: MemberStats) => (m.activity.weekdays[0] ?? 0) + (m.activity.weekdays[6] ?? 0);
const morningCount = (m: MemberStats) => {
  let c = 0;
  for (let h = MORNING_START_HOUR; h < MORNING_END_HOUR; h++) c += m.activity.hours[h] ?? 0;
  return c;
};

/**
 * Minimum raw thresholds (in addition to z > 0 and >= 50 messages):
 *
 *   unemployed       none (z on message count)
 *   night_owl        >= 10 night messages and night share >= 5%
 *   read_at_2019     >= 10 reply samples and median reply >= 2 minutes
 *   buzzkill         >= 3 kills
 *   hype_man         >= 3 starts
 *   machine_gun      >= 2 bursts
 *   gutter_mouth     >= 3 swears
 *   essayist         >= 20 text messages and >= 8 words per text message
 *   meme_dealer      >= 5 media
 *   coward           >= 2 deletions
 *   laugh_track      >= 5 laughs
 *   emoji_addict     >= 10 emojis
 *   the_tagger       >= 3 mentions made
 *   speed_demon      >= 10 reply samples and median reply <= 5 minutes
 *   link_lord        >= 3 links
 *   the_editor       >= 2 edits
 *   dry_texter       >= 20 text messages and <= 4 words per text message
 *   weekend_warrior  >= 10 weekend messages and weekend share >= 35% (uniform is 28.6%)
 *   early_bird       >= 10 messages 05:00-08:59 and morning share >= 10%
 */
export const TITLE_THRESHOLDS = {
  night_owl: { minCount: 10, minShare: 0.05 },
  read_at_2019: { minSamples: REPLY_AWARD_MIN_SAMPLES, minMedianMs: 2 * MINUTE_MS },
  buzzkill: { min: 3 },
  hype_man: { min: 3 },
  machine_gun: { min: 2 },
  gutter_mouth: { min: 3 },
  essayist: { minTextMessages: 20, minAvgWords: 8 },
  meme_dealer: { min: 5 },
  coward: { min: 2 },
  laugh_track: { min: 5 },
  emoji_addict: { min: 10 },
  the_tagger: { min: 3 },
  speed_demon: { minSamples: REPLY_AWARD_MIN_SAMPLES, maxMedianMs: 5 * MINUTE_MS },
  link_lord: { min: 3 },
  the_editor: { min: 2 },
  dry_texter: { minTextMessages: 20, maxAvgWords: 4 },
  weekend_warrior: { minCount: 10, minShare: 0.35 },
  early_bird: { minCount: 10, minShare: 0.1 },
} as const;

const T = TITLE_THRESHOLDS;

export const TITLE_RULES: Record<ScoredTitleId, TitleRule> = {
  unemployed: {
    score: (m) => m.messages,
    qualifies: () => true,
    vars: (m) => ({ n: n(m.messages), pct: pct(m.share) }),
  },
  night_owl: {
    score: (m) => m.night.share,
    qualifies: (m) => m.night.count >= T.night_owl.minCount && m.night.share >= T.night_owl.minShare,
    vars: (m) => ({ n: n(m.night.count), pct: pct(m.night.share) }),
  },
  read_at_2019: {
    score: (m) => m.reply.medianMs,
    qualifies: (m) =>
      m.reply.samples >= T.read_at_2019.minSamples && (m.reply.medianMs ?? 0) >= T.read_at_2019.minMedianMs,
    vars: (m) => (m.reply.medianMs === null ? {} : { t: formatDuration(m.reply.medianMs) }),
  },
  buzzkill: {
    score: (m) => safeDiv(m.killers, m.messages),
    qualifies: (m) => m.killers >= T.buzzkill.min,
    vars: (m) => ({ n: n(m.killers) }),
  },
  hype_man: {
    score: (m) => safeDiv(m.starters, m.messages),
    qualifies: (m) => m.starters >= T.hype_man.min,
    vars: (m) => ({ n: n(m.starters) }),
  },
  machine_gun: {
    score: (m) => safeDiv(m.bursts.count, m.messages),
    qualifies: (m) => m.bursts.count >= T.machine_gun.min,
    vars: (m) => ({ n: n(m.bursts.count) }),
  },
  gutter_mouth: {
    score: (m) => safeDiv(m.swears.count, m.textMessages),
    qualifies: (m) => m.swears.count >= T.gutter_mouth.min,
    vars: (m) => ({ n: n(m.swears.count) }),
  },
  essayist: {
    score: (m) => m.avgWords,
    qualifies: (m) => m.textMessages >= T.essayist.minTextMessages && m.avgWords >= T.essayist.minAvgWords,
    vars: (m) => ({ n: n(m.avgWords) }),
  },
  meme_dealer: {
    score: (m) => safeDiv(m.media.total, m.messages),
    qualifies: (m) => m.media.total >= T.meme_dealer.min,
    vars: (m) => ({ n: n(m.media.total) }),
  },
  coward: {
    score: (m) => safeDiv(m.deleted, m.messages),
    qualifies: (m) => m.deleted >= T.coward.min,
    vars: (m) => ({ n: n(m.deleted) }),
  },
  laugh_track: {
    score: (m) => safeDiv(m.laughs, m.textMessages),
    qualifies: (m) => m.laughs >= T.laugh_track.min,
    vars: (m) => ({ n: n(m.laughs) }),
  },
  emoji_addict: {
    score: (m) => safeDiv(m.emojis, m.textMessages),
    qualifies: (m) => m.emojis >= T.emoji_addict.min,
    vars: (m) => ({ n: n(m.emojis) }),
  },
  the_tagger: {
    score: (m) => safeDiv(m.mentions.made, m.messages),
    qualifies: (m) => m.mentions.made >= T.the_tagger.min,
    vars: (m) => ({ n: n(m.mentions.made) }),
  },
  speed_demon: {
    score: (m) => (m.reply.medianMs === null ? null : -m.reply.medianMs),
    qualifies: (m) =>
      m.reply.samples >= T.speed_demon.minSamples &&
      m.reply.medianMs !== null &&
      m.reply.medianMs <= T.speed_demon.maxMedianMs,
    vars: (m) => (m.reply.medianMs === null ? {} : { t: formatDuration(m.reply.medianMs) }),
  },
  link_lord: {
    score: (m) => safeDiv(m.links, m.messages),
    qualifies: (m) => m.links >= T.link_lord.min,
    vars: (m) => ({ n: n(m.links) }),
  },
  the_editor: {
    score: (m) => safeDiv(m.edited, m.messages),
    qualifies: (m) => m.edited >= T.the_editor.min,
    vars: (m) => ({ n: n(m.edited) }),
  },
  dry_texter: {
    score: (m) => -m.avgWords,
    qualifies: (m) => m.textMessages >= T.dry_texter.minTextMessages && m.avgWords <= T.dry_texter.maxAvgWords,
    vars: (m) => ({ n: n(m.avgWords) }),
  },
  weekend_warrior: {
    score: (m) => safeDiv(weekendCount(m), m.messages),
    qualifies: (m) =>
      weekendCount(m) >= T.weekend_warrior.minCount &&
      safeDiv(weekendCount(m), m.messages) >= T.weekend_warrior.minShare,
    vars: (m) => ({ n: n(weekendCount(m)), pct: pct(safeDiv(weekendCount(m), m.messages)) }),
  },
  early_bird: {
    score: (m) => safeDiv(morningCount(m), m.messages),
    qualifies: (m) =>
      morningCount(m) >= T.early_bird.minCount && safeDiv(morningCount(m), m.messages) >= T.early_bird.minShare,
    vars: (m) => ({ n: n(morningCount(m)), pct: pct(safeDiv(morningCount(m), m.messages)) }),
  },
};

/** Z ties closer than this are treated as equal (then title priority, then member rank decide). */
const Z_EPS = 1e-9;

export function baseVars(m: MemberStats, group: string): RoastVars {
  return { name: m.name, rank: String(m.rank), total: formatNumber(m.messages), group };
}

/**
 * One title per member.
 *  - Not eligible (not in eligibleIds, i.e. < 50 messages) -> 'ghost'.
 *  - Exactly one eligible member -> 'unemployed'.
 *  - Otherwise: for every scored title, z = (x - mean) / std over eligible members with a
 *    non-null metric (population std; std 0 -> no candidates). Candidates need z > 0 and
 *    the title's raw thresholds. Greedy: sort by z desc (ties -> title priority, then rank),
 *    assign when both member and title are still free. Leftovers -> 'npc' (may repeat).
 */
export function assignTitles(
  members: MemberStats[],
  eligibleIds: string[],
  groupTitle?: string,
): Record<string, TitleAssignment> {
  const group = groupTitle?.trim() || 'the group';
  const eligibleSet = new Set(eligibleIds);
  const eligible = members.filter((m) => eligibleSet.has(m.id)).sort((a, b) => a.rank - b.rank);
  const result: Record<string, TitleAssignment> = {};

  const assign = (m: MemberStats, titleId: TitleId, z: number, extra: RoastVars) => {
    result[m.id] = { memberId: m.id, titleId, z, vars: { ...baseVars(m, group), ...extra } };
  };

  if (eligible.length === 1) {
    const only = eligible[0]!;
    assign(only, 'unemployed', 0, TITLE_RULES.unemployed.vars(only));
  } else if (eligible.length > 1) {
    interface Candidate {
      member: MemberStats;
      title: ScoredTitleId;
      priority: number;
      z: number;
    }
    const candidates: Candidate[] = [];
    SCORED_TITLE_IDS.forEach((title, priority) => {
      const rule = TITLE_RULES[title];
      const scored: { member: MemberStats; x: number }[] = [];
      for (const member of eligible) {
        const x = rule.score(member);
        if (x !== null && Number.isFinite(x)) scored.push({ member, x });
      }
      if (scored.length < 2) return;
      const mean = scored.reduce((s, c) => s + c.x, 0) / scored.length;
      const variance = scored.reduce((s, c) => s + (c.x - mean) ** 2, 0) / scored.length;
      const std = Math.sqrt(variance);
      if (!(std > 1e-12 * Math.max(1, Math.abs(mean)))) return; // std 0 -> nobody stands out
      for (const { member, x } of scored) {
        const z = (x - mean) / std;
        if (z > Z_EPS && rule.qualifies(member)) candidates.push({ member, title, priority, z });
      }
    });

    candidates.sort((a, b) =>
      Math.abs(a.z - b.z) > Z_EPS ? b.z - a.z : a.priority - b.priority || a.member.rank - b.member.rank,
    );

    const takenTitles = new Set<ScoredTitleId>();
    for (const c of candidates) {
      if (takenTitles.has(c.title) || result[c.member.id]) continue;
      takenTitles.add(c.title);
      assign(c.member, c.title, c.z, TITLE_RULES[c.title].vars(c.member));
    }
    for (const m of eligible) {
      if (!result[m.id]) assign(m, 'npc', 0, { n: formatNumber(m.messages) });
    }
  }

  for (const m of members) {
    if (!result[m.id]) assign(m, 'ghost', 0, { n: formatNumber(m.messages) });
  }

  // stable key order: members order
  const ordered: Record<string, TitleAssignment> = {};
  for (const m of members) ordered[m.id] = result[m.id]!;
  return ordered;
}
