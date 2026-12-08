/**
 * How one member relates to the rest of the chat, derived from the computed stats (no extra
 * passes over messages): who they reply to and tag most, who treats them as their go-to reply,
 * and where they rank among eligible members on a few headline measures.
 */
import { ELIGIBLE_MIN_MESSAGES, REPLY_AWARD_MIN_SAMPLES } from '../../stats/constants';
import type { MemberStats, WrappedStats } from '../../types';
import { formatDuration, formatNumber, formatPct } from '../format';

export interface Link {
  id: string;
  name: string;
  count: number;
}

export interface Standing {
  key: 'messages' | 'laughs' | 'night' | 'reply' | 'words';
  label: string;
  /** 1-based, competition ranking (ties share a rank). */
  rank: number;
  /** How many members were ranked on this measure. */
  of: number;
  /** The member's own value, display-ready. */
  value: string;
  /** 0-1 for a bar: how close the member is to the leader on this measure. */
  pct: number;
  /** Name of the #1 member when it is someone else. */
  leader: string | null;
}

export interface Relations {
  /** Who this member most often replies right after. */
  repliesTo: Link | null;
  /** Who this member @-mentions most. */
  tags: Link | null;
  /** Members whose most-replied-to person is this member, most replies first. */
  fans: Link[];
  /** The other half of the group's top duo, if this member is in it. */
  duo: string | null;
  /** Null when the member has fewer than ELIGIBLE_MIN_MESSAGES or there is no one to compare with. */
  standings: Standing[] | null;
}

interface Measure {
  key: Standing['key'];
  label: string;
  /** Higher is better. null = not ranked on this measure. */
  score: (m: MemberStats) => number | null;
  value: (m: MemberStats) => string;
}

export function relationsFor(stats: WrappedStats, memberId: string): Relations {
  const byId = new Map(stats.members.map((m) => [m.id, m]));
  const me = byId.get(memberId);
  if (!me) return { repliesTo: null, tags: null, fans: [], duo: null, standings: null };

  const link = (id: string | undefined, count: number): Link | null => {
    const m = id === undefined || id === memberId ? undefined : byId.get(id);
    return m ? { id: m.id, name: m.name, count } : null;
  };

  const fans = stats.members
    .filter((m) => m.id !== memberId && m.repliesMostTo?.value === memberId)
    .map((m) => ({ id: m.id, name: m.name, count: m.repliesMostTo!.count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

  const d = stats.group.topDuo;
  const duo = d ? (d.a === memberId ? d.bName : d.b === memberId ? d.aName : null) : null;

  return {
    repliesTo: link(me.repliesMostTo?.value, me.repliesMostTo?.count ?? 0),
    tags: link(me.mentions.topTarget?.value, me.mentions.topTarget?.count ?? 0),
    fans,
    duo,
    standings: standingsFor(stats, me),
  };
}

function standingsFor(stats: WrappedStats, me: MemberStats): Standing[] | null {
  if (me.messages < ELIGIBLE_MIN_MESSAGES) return null;
  const eligible = new Set(stats.eligibleMemberIds);
  const pool = stats.members.filter((m) => eligible.has(m.id));
  if (pool.length < 2) return null;
  const out: Standing[] = [];
  for (const ms of MEASURES) {
    const mine = ms.score(me);
    if (mine === null) continue;
    const scored = pool.map((m) => ({ m, s: ms.score(m) })).filter((x): x is { m: MemberStats; s: number } => x.s !== null);
    if (scored.length < 2) continue;
    const rank = 1 + scored.filter((x) => x.s > mine).length;
    const best = scored.reduce((a, b) => (b.s > a.s ? b : a));
    const worst = Math.min(...scored.map((x) => x.s));
    const pct = best.s === worst ? 1 : (mine - worst) / (best.s - worst);
    out.push({
      key: ms.key,
      label: ms.label,
      rank,
      of: scored.length,
      value: ms.value(me),
      pct: 0.08 + 0.92 * pct,
      leader: rank === 1 ? null : best.m.name,
    });
  }
  return out.length ? out : null;
}

/** Reply speed only counts with enough samples (the same bar the reply awards use). Faster = higher. */
const replyScore = (m: MemberStats): number | null =>
  m.reply.samples >= REPLY_AWARD_MIN_SAMPLES && m.reply.medianMs !== null ? -m.reply.medianMs : null;

const MEASURES: Measure[] = [
  { key: 'messages', label: 'Messages', score: (m) => m.messages, value: (m) => formatNumber(m.messages) },
  { key: 'laughs', label: 'Laughs', score: (m) => m.laughs, value: (m) => formatNumber(m.laughs) },
  { key: 'night', label: 'After midnight', score: (m) => m.night.share, value: (m) => formatPct(m.night.share) },
  { key: 'reply', label: 'Reply speed', score: replyScore, value: (m) => (m.reply.medianMs === null ? '' : formatDuration(m.reply.medianMs)) },
  { key: 'words', label: 'Words per text', score: (m) => (m.textMessages ? m.avgWords : null), value: (m) => m.avgWords.toFixed(1) },
];
