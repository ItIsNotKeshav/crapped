/**
 * Builds the AI worker input from the parsed chat + stats. Pure (no DOM): runs in the
 * stats/pipeline worker. Only the sampled message texts leave this function, and they only
 * ever travel to the on-device AI worker.
 */
import type { AiInput, AiMemberInput, MemberStats, Message, ParsedChat, WrappedStats } from '../types';
import { MAX_SAMPLES_PER_MEMBER } from './config';
import { cleanSample } from './text';

function isCandidate(m: Message): boolean {
  return m.kind === 'text' && m.text.length >= 3;
}

/**
 * `count` indices spread evenly over [0, n): the middle of each of `count` equal strides.
 * Returns all indices when n <= count.
 */
export function evenIndices(n: number, count: number): number[] {
  if (n <= 0 || count <= 0) return [];
  if (n <= count) return Array.from({ length: n }, (_, i) => i);
  const out: number[] = new Array(count);
  for (let i = 0; i < count; i++) out[i] = Math.min(n - 1, Math.floor(((i + 0.5) * n) / count));
  return out;
}

/**
 * Up to `max` cleaned samples from a member's chronological messages, spread evenly across
 * the list (so across the year). Skips media, deleted, link-only and very short messages.
 */
export function sampleMessages(messages: readonly Message[], max = MAX_SAMPLES_PER_MEMBER): string[] {
  // First pass: cheap filter, keeping only references.
  const pool: Message[] = [];
  for (const m of messages) if (isCandidate(m)) pool.push(m);
  // Stride over the pool. Some picks may still clean to nothing (e.g. link-only), so walk outward
  // from each pick to its neighbours inside the same stride before giving up on it.
  const out: string[] = [];
  if (pool.length <= max) {
    for (const m of pool) {
      const s = cleanSample(m.text, (m.links ?? 0) > 0);
      if (s !== null) out.push(s);
    }
    return out;
  }
  const stride = pool.length / max;
  for (let i = 0; i < max; i++) {
    const lo = Math.floor(i * stride);
    const hi = Math.min(pool.length, Math.floor((i + 1) * stride));
    const mid = Math.min(hi - 1, Math.floor((i + 0.5) * stride));
    for (let d = 0; d < 2 * (hi - lo); d++) {
      const j = d % 2 === 0 ? mid + d / 2 : mid - (d + 1) / 2;
      if (j < lo || j >= hi) continue;
      const m = pool[j] as Message;
      const s = cleanSample(m.text, (m.links ?? 0) > 0);
      if (s !== null) {
        out.push(s);
        break;
      }
    }
  }
  return out;
}

function rate(n: number, d: number): number {
  return d > 0 && Number.isFinite(n) ? n / d : 0;
}

export function memberHabits(m: MemberStats): AiMemberInput['habits'] {
  return {
    nightShare: m.night.share,
    swearRate: rate(m.swears.count, m.textMessages),
    laughRate: m.style.laughRate,
    emojiRate: m.style.emojiRate,
    avgWords: m.avgWords,
    mediaRate: rate(m.media.total, m.messages),
    /** Spam bursts (runs of 5+) per message, same basis as the machine_gun title metric. */
    burstRate: rate(m.bursts.count, m.messages),
    replyMedianMs: m.reply.medianMs,
  };
}

export function buildAiInput(chat: ParsedChat, stats: WrappedStats): AiInput {
  const bySender = new Map<string, Message[]>();
  for (const m of stats.members) bySender.set(m.id, []);
  for (const msg of chat.messages) {
    if (!isCandidate(msg)) continue;
    bySender.get(msg.sender)?.push(msg);
  }
  const members: AiMemberInput[] = stats.members.map((m) => ({
    id: m.id,
    name: m.name,
    messages: m.messages,
    samples: sampleMessages(bySender.get(m.id) ?? []),
    style: { ...m.style },
    hours: m.activity.hours.slice(0, 24),
    habits: memberHabits(m),
    topEmojis: m.topEmojis.map((c) => c.value),
  }));
  return { year: stats.year, members };
}
