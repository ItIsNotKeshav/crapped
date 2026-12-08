/**
 * One-on-one chats (exactly two people). The pair is ordered viewer-first when the viewer said
 * who they are, otherwise by message count. The duo title is a deterministic read of the stats:
 * first matching rule wins.
 */
import { MINUTE_MS, REPLY_AWARD_MIN_SAMPLES } from '../../stats/constants';
import type { MemberStats, WrappedStats } from '../../types';
import { formatDuration, formatNumber, formatPct } from '../format';

export interface Pair {
  a: MemberStats;
  b: MemberStats;
}

export function isDm(stats: WrappedStats): boolean {
  return stats.members.length === 2;
}

export function pairOf(stats: WrappedStats, meId: string | null): Pair | null {
  if (!isDm(stats)) return null;
  const [x, y] = [...stats.members].sort((p, q) => p.rank - q.rank) as [MemberStats, MemberStats];
  return meId === y.id ? { a: y, b: x } : { a: x, b: y };
}

export interface DuoTitle {
  id: string;
  name: string;
  emoji: string;
  line: string;
}

const timed = (m: MemberStats) => m.reply.samples >= REPLY_AWARD_MIN_SAMPLES && m.reply.medianMs !== null;

/** `label` names a member as the viewer sees them ("You" or a first name). */
export function duoTitle(stats: WrappedStats, pair: Pair, label: (m: MemberStats) => string): DuoTitle {
  const { a, b } = pair;
  const t = stats.group.totals;
  const total = Math.max(1, t.messages);
  const heavy = a.messages >= b.messages ? a : b;
  const light = heavy === a ? b : a;
  const heavyShare = heavy.messages / Math.max(1, a.messages + b.messages);
  const night = (a.night.count + b.night.count) / total;
  const bothTimed = timed(a) && timed(b);
  const medians = [a.reply.medianMs ?? 0, b.reply.medianMs ?? 0];

  if (heavyShare >= 0.72)
    return {
      id: 'one-sided',
      name: 'The One-Sided Chat',
      emoji: '\u{1F4E2}',
      line: `${formatPct(heavyShare)} of the messages are from ${label(heavy)}. ${label(light)}: mostly read receipts.`,
    };
  if (night >= 0.2)
    return { id: 'night-shift', name: 'Night Shift', emoji: '\u{1F319}', line: `${formatPct(night)} of this chat happens after midnight. Sleep is optional.` };
  if (bothTimed && Math.max(...medians) <= 3 * MINUTE_MS)
    return {
      id: 'rapid-fire',
      name: 'Rapid Fire',
      emoji: '\u{26A1}',
      line: `Typical reply: ${label(a)} ${formatDuration(medians[0]!)}, ${label(b)} ${formatDuration(medians[1]!)}. Nothing sits on read.`,
    };
  if (stats.group.streak.days >= 30)
    return { id: 'daily-ritual', name: 'Daily Ritual', emoji: '\u{1F4C6}', line: `${stats.group.streak.days} days in a row without skipping one. This chat has a pulse.` };
  if (t.media / total >= 0.2)
    return { id: 'meme-exchange', name: 'Meme Exchange Program', emoji: '\u{1F5BC}\u{FE0F}', line: `${formatNumber(t.media)} files traded. Words are optional.` };
  if (t.laughs / total >= 0.15)
    return { id: 'comedy-duo', name: 'Comedy Duo', emoji: '\u{1F602}', line: `${formatNumber(t.laughs)} laughs between you. Someone here is funny.` };
  if (stats.group.avgWords >= 12)
    return { id: 'pen-pals', name: 'Pen Pals', emoji: '\u{2709}\u{FE0F}', line: `${stats.group.avgWords.toFixed(1)} words a text. Paragraphs, in a chat app.` };
  if ((timed(a) || timed(b)) && Math.max(...medians) >= 60 * MINUTE_MS)
    return { id: 'slow-burn', name: 'Slow Burn', emoji: '\u{1F56F}\u{FE0F}', line: 'Replies take hours and nobody minds.' };
  return { id: 'certified-duo', name: 'Certified Duo', emoji: '\u{1F91D}', line: 'Balanced, steady and very much each other’s person.' };
}
