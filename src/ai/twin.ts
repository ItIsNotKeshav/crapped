/**
 * Text Twin: the most similar eligible member, three shared traits and the "opposite twin".
 * Score = meaning (model only) + style + active hours, weights from config.
 */
import type { AiInput, AiMemberInput, TextTwin } from '../types';
import { ELIGIBLE_MIN_MESSAGES, MIN_ELIGIBLE_FOR_TWIN, type TwinWeights } from './config';
import {
  clamp01,
  hourSimilarity,
  smoothHours,
  styleRanges,
  styleSimilarity,
  toMatchPct,
  twinScore,
} from './scoring';

export interface TwinOptions {
  weights: TwinWeights;
  /**
   * Meaning similarity in [0, 1] between input.members[i] and input.members[j]
   * (model only; omit for the rules fallback).
   */
  meaning?: (i: number, j: number) => number;
}

export function isEligible(m: AiMemberInput): boolean {
  return m.messages >= ELIGIBLE_MIN_MESSAGES;
}

/* ------------------------------------------------------------------ */
/* Shared traits                                                       */
/* ------------------------------------------------------------------ */

interface TraitCandidate {
  phrase: string;
  score: number;
  order: number;
}

function fmtHour(h: number): string {
  const hh = ((h % 24) + 24) % 24;
  if (hh === 0) return 'midnight';
  if (hh === 12) return 'noon';
  return hh < 12 ? `${hh} AM` : `${hh - 12} PM`;
}

function peakHour(hours: readonly number[]): number | null {
  const sm = smoothHours(hours);
  let best = -1;
  let idx: number | null = null;
  sm.forEach((v, i) => {
    if (v > best) {
      best = v;
      idx = i;
    }
  });
  return best > 0 ? idx : null;
}

interface LevelDim {
  key: string;
  value: (m: AiMemberInput) => number | null;
  /** Floor for the normalising range. */
  minRange: number;
  high?: { at: number; phrase: string | ((a: AiMemberInput, b: AiMemberInput) => string) };
  low?: { at: number; phrase: string };
  generic?: string;
}

const log1p = (x: number) => Math.log1p(Math.max(0, x));

const LEVEL_DIMS: LevelDim[] = [
  {
    key: 'night',
    value: (m) => m.habits.nightShare,
    minRange: 0.12,
    high: { at: 0.12, phrase: 'Both text after midnight' },
    low: { at: 0.02, phrase: 'Both asleep by midnight' },
    generic: 'Same bedtime',
  },
  {
    key: 'length',
    value: (m) => log1p(m.habits.avgWords),
    minRange: 0.8,
    high: { at: log1p(12), phrase: 'Both write essays' },
    low: { at: log1p(3.5), phrase: 'Equally dry replies' },
    generic: 'Same message length',
  },
  {
    key: 'emoji',
    value: (m) => m.habits.emojiRate,
    minRange: 0.6,
    high: { at: 1, phrase: 'Equally emoji-happy' },
    low: { at: 0.08, phrase: 'Both emoji-free' },
    generic: 'Similar emoji game',
  },
  {
    key: 'laugh',
    value: (m) => m.habits.laughRate,
    minRange: 0.3,
    high: { at: 0.3, phrase: 'Both laugh at everything' },
    low: { at: 0.03, phrase: 'Both stone-faced' },
    generic: 'Same sense of humour',
  },
  {
    key: 'caps',
    value: (m) => m.style.capsRatio,
    minRange: 0.15,
    high: { at: 0.25, phrase: 'BOTH LOVE CAPS LOCK' },
    low: { at: 0.02, phrase: 'Both allergic to caps' },
  },
  {
    key: 'punct',
    value: (m) => m.style.punctuationRate,
    minRange: 0.6,
    high: { at: 1, phrase: 'Both abuse !!! and ???' },
    low: { at: 0.08, phrase: 'Punctuation is optional' },
  },
  {
    key: 'questions',
    value: (m) => m.style.questionRate,
    minRange: 0.2,
    high: { at: 0.25, phrase: 'Both ask way too many questions' },
  },
  {
    key: 'swear',
    value: (m) => m.habits.swearRate,
    minRange: 0.05,
    high: { at: 0.04, phrase: 'Matching gutter mouths' },
    low: { at: 0.002, phrase: 'Both keep it clean' },
  },
  {
    key: 'media',
    value: (m) => m.habits.mediaRate,
    minRange: 0.15,
    high: { at: 0.15, phrase: 'Both meme dealers' },
  },
  {
    key: 'spam',
    value: (m) => m.habits.burstRate,
    minRange: 0.03,
    high: { at: 0.03, phrase: 'Both spam in bursts' },
  },
  {
    key: 'reply',
    value: (m) => (m.habits.replyMedianMs === null ? null : Math.log10(Math.max(1000, m.habits.replyMedianMs))),
    minRange: 0.8,
    high: { at: Math.log10(45 * 60_000), phrase: 'Both leave people on read' },
    low: { at: Math.log10(2 * 60_000), phrase: 'Both reply instantly' },
    generic: 'Same reply speed',
  },
  {
    key: 'volume',
    value: (m) => Math.log10(Math.max(1, m.messages)),
    minRange: 0.3,
    generic: 'Same yap volume',
  },
];

const EXTREME_BONUS = 1.5;
const GENERIC_WEIGHT = 0.7;

/** Exactly three short shared-trait phrases for the pair (a, b), most telling first. */
export function sharedTraits(
  a: AiMemberInput,
  b: AiMemberInput,
  group: readonly AiMemberInput[],
  meaning?: number,
): string[] {
  const cands: TraitCandidate[] = [];
  let order = 0;

  // Shared favourite emoji.
  const topA = a.topEmojis.slice(0, 3);
  const shared = topA.find((e) => b.topEmojis.slice(0, 3).includes(e));
  if (shared) cands.push({ phrase: `Same ${shared} addiction`, score: 1.6, order: order++ });

  // Peak hour.
  const pa = peakHour(a.hours);
  const pb = peakHour(b.hours);
  if (pa !== null && pb !== null) {
    const d = Math.min(Math.abs(pa - pb), 24 - Math.abs(pa - pb));
    if (d <= 1) cands.push({ phrase: `Both peak around ${fmtHour(d === 0 ? pa : Math.min(pa, pb))}`, score: d === 0 ? 1.3 : 1.05, order: order++ });
  }

  // Talk about the same things (model only).
  if (meaning !== undefined && meaning >= 0.7) {
    cands.push({ phrase: 'Talk about the same stuff', score: 1 + meaning * 0.5, order: order++ });
  }

  for (const dim of LEVEL_DIMS) {
    const va = dim.value(a);
    const vb = dim.value(b);
    const o = order++;
    if (va === null || vb === null) continue;
    let lo = Infinity;
    let hi = -Infinity;
    for (const m of group) {
      const v = dim.value(m);
      if (v === null) continue;
      lo = Math.min(lo, v);
      hi = Math.max(hi, v);
    }
    const range = Math.max(Number.isFinite(hi - lo) ? hi - lo : 0, dim.minRange);
    const closeness = clamp01(1 - Math.abs(va - vb) / range);
    if (dim.high && va >= dim.high.at && vb >= dim.high.at) {
      const p = typeof dim.high.phrase === 'function' ? dim.high.phrase(a, b) : dim.high.phrase;
      cands.push({ phrase: p, score: closeness * EXTREME_BONUS, order: o });
    } else if (dim.low && va <= dim.low.at && vb <= dim.low.at) {
      cands.push({ phrase: dim.low.phrase, score: closeness * EXTREME_BONUS, order: o });
    } else if (dim.generic) {
      cands.push({ phrase: dim.generic, score: closeness * GENERIC_WEIGHT, order: o });
    }
  }

  cands.sort((x, y) => y.score - x.score || x.order - y.order);
  const out: string[] = [];
  for (const c of cands) {
    if (!out.includes(c.phrase)) out.push(c.phrase);
    if (out.length === 3) break;
  }
  // Defensive: LEVEL_DIMS always yields >= 3 generic/extreme phrases, but never return fewer than 3.
  for (const filler of ['Same group chat energy', 'Both in it for the memes', 'Both never leave the chat']) {
    if (out.length >= 3) break;
    if (!out.includes(filler)) out.push(filler);
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Twins                                                               */
/* ------------------------------------------------------------------ */

/**
 * Twin for every member: null unless there are >= MIN_ELIGIBLE_FOR_TWIN eligible members
 * (>= ELIGIBLE_MIN_MESSAGES messages) and the member is one of them.
 */
export function computeTwins(input: AiInput, opts: TwinOptions): Record<string, TextTwin | null> {
  const out: Record<string, TextTwin | null> = {};
  for (const m of input.members) out[m.id] = null;
  const elig = input.members.map((m, i) => ({ m, i })).filter(({ m }) => isEligible(m));
  if (elig.length < MIN_ELIGIBLE_FOR_TWIN) return out;

  const ranges = styleRanges(elig.map(({ m }) => m.style));
  const weights = opts.meaning ? opts.weights : { ...opts.weights, meaning: 0 };
  const n = elig.length;
  const score: number[][] = Array.from({ length: n }, () => new Array<number>(n).fill(0));
  const meaningM: number[][] = Array.from({ length: n }, () => new Array<number>(n).fill(0));
  for (let x = 0; x < n; x++) {
    for (let y = x + 1; y < n; y++) {
      const A = elig[x]!;
      const B = elig[y]!;
      const meaning = opts.meaning ? clamp01(opts.meaning(A.i, B.i)) : 0;
      const s = twinScore(
        { meaning, style: styleSimilarity(A.m.style, B.m.style, ranges), hours: hourSimilarity(A.m.hours, B.m.hours) },
        weights,
      );
      score[x]![y] = s;
      score[y]![x] = s;
      meaningM[x]![y] = meaning;
      meaningM[y]![x] = meaning;
    }
  }

  const group = elig.map(({ m }) => m);
  for (let x = 0; x < n; x++) {
    let best = -1;
    let worst = -1;
    for (let y = 0; y < n; y++) {
      if (y === x) continue;
      if (best < 0 || score[x]![y]! > score[x]![best]!) best = y;
    }
    // Opposite: lowest score among the others (never the twin itself; n >= 3 guarantees one).
    for (let y = 0; y < n; y++) {
      if (y === x || y === best) continue;
      if (worst < 0 || score[x]![y]! < score[x]![worst]!) worst = y;
    }
    if (best < 0 || worst < 0) continue;
    const me = elig[x]!.m;
    const twin = elig[best]!.m;
    const opp = elig[worst]!.m;
    out[me.id] = {
      memberId: twin.id,
      name: twin.name,
      matchPct: toMatchPct(score[x]![best]!),
      traits: sharedTraits(me, twin, group, opts.meaning ? meaningM[x]![best]! : undefined),
      opposite: { memberId: opp.id, name: opp.name, matchPct: toMatchPct(score[x]![worst]!) },
    };
  }
  return out;
}
