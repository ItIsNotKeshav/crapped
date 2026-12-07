/**
 * Model-based AI pipeline. Environment-agnostic: it only needs an `embed` function returning
 * L2-normalised sentence embeddings, so it runs in the Web Worker (transformers.js + WASM),
 * in Node tests with the real model, and in unit tests with a fake embedder.
 */
import type { AiInput, AiResults, VibeId } from '../types';
import { VIBE_IDS } from '../types';
import { NEUTRAL_REFERENCE } from './calibration';
import {
  EMBED_BATCH_SIZE,
  MAX_SAMPLES_PER_MEMBER,
  MAX_TOTAL_MODEL_SAMPLES,
  MIN_MODEL_SAMPLES_PER_MEMBER,
  TWIN_WEIGHTS_MODEL,
} from './config';
import { sanitizeContent, vibeDef, type AiContent } from './content';
import { habitContext } from './habits';
import { evenIndices } from './input';
import { assembleResults, rulesVibeDistributions, songProfiles } from './rules';
import {
  blendVibeWeights,
  cosine,
  l2normalize,
  rankVibes,
  rescale,
  VecAccumulator,
  type VibeWeights,
} from './scoring';
import { assignSongs, songScores, type SongProfile } from './songs';
import { truncateText } from './text';
import { computeTwins, isEligible } from './twin';
import {
  anchorBaseline,
  anchorScores,
  groupVibeDistribution,
  MODEL_VIBE,
  VibeVoteAccumulator,
  type VibeAnchors,
} from './vibe';

/** Returns one L2-normalised embedding per input text, in order. */
export type EmbedFn = (texts: string[]) => Promise<Float32Array[]>;

export interface EngineOptions {
  embed: EmbedFn;
  /** 0-1, called after every batch. */
  onProgress?: (progress: number) => void;
  /** Cooperative cancellation, checked between batches. */
  signal?: { readonly aborted: boolean };
  batchSize?: number;
  maxTotalSamples?: number;
  minSamplesPerMember?: number;
}

/**
 * "Meaning" (cosine of mean message embeddings) -> 0-1. Half absolute (cosine window lo..hi),
 * half relative to the group's closest/furthest pairs, because people in one chat share a lot
 * of vocabulary and their raw cosines bunch up.
 */
export const MODEL_MEANING = { lo: 0.6, hi: 0.95, relativeWeight: 0.5 };

/**
 * Semantic song term (see SONG_WEIGHTS.semantic in ./songs.ts) = cosine(profile, vibe line) minus
 * the line's hubness: its mean cosine to one reference profile per vibe, so generic lines that sit
 * close to everything do not win for everyone. The profile vector mixes in the member's mean
 * message embedding with weight meanWeight.
 */
export const MODEL_SONG = { meanWeight: 0.2 };

export class AiCancelledError extends Error {
  constructor() {
    super('cancelled');
    this.name = 'AiCancelledError';
  }
}

/** Caps samples per member so the whole group stays within the run budget (spread kept even). */
export function budgetSamples(
  samples: readonly (readonly string[])[],
  maxTotal = MAX_TOTAL_MODEL_SAMPLES,
  minPer = MIN_MODEL_SAMPLES_PER_MEMBER,
): string[][] {
  const total = samples.reduce((a, s) => a + s.length, 0);
  const withSamples = samples.filter((s) => s.length > 0).length;
  let cap = MAX_SAMPLES_PER_MEMBER;
  if (total > maxTotal && withSamples > 0) cap = Math.max(minPer, Math.floor(maxTotal / withSamples));
  return samples.map((s) => evenIndices(s.length, Math.min(cap, MAX_SAMPLES_PER_MEMBER)).map((i) => s[i] as string));
}

class Progress {
  private done = 0;
  constructor(
    private readonly total: number,
    private readonly cb?: (p: number) => void,
  ) {}
  add(units: number) {
    this.done += units;
    this.cb?.(this.total > 0 ? Math.min(1, this.done / this.total) : 1);
  }
}

async function embedAll(
  texts: readonly string[],
  opts: EngineOptions,
  progress: Progress,
  onBatch?: (vecs: Float32Array[]) => void,
): Promise<Float32Array[]> {
  const size = Math.max(1, opts.batchSize ?? EMBED_BATCH_SIZE);
  const keep: Float32Array[] = [];
  for (let i = 0; i < texts.length; i += size) {
    if (opts.signal?.aborted) throw new AiCancelledError();
    const batch = texts.slice(i, i + size);
    const vecs = await opts.embed(batch);
    if (vecs.length !== batch.length) throw new Error('embedding count mismatch');
    if (onBatch) onBatch(vecs);
    else keep.push(...vecs);
    progress.add(batch.length);
  }
  if (opts.signal?.aborted) throw new AiCancelledError();
  return keep;
}

function exampleTexts(content: AiContent): { texts: string[]; owner: VibeId[] } {
  const texts: string[] = [];
  const owner: VibeId[] = [];
  for (const v of content.vibes.vibes) {
    for (const ex of v.examples) {
      texts.push(truncateText(ex, 200));
      owner.push(v.id);
    }
  }
  return { texts, owner };
}

async function buildAnchors(content: AiContent, opts: EngineOptions, progress: Progress): Promise<VibeAnchors> {
  const { texts, owner } = exampleTexts(content);
  if (texts.length === 0) throw new Error('no vibe examples to anchor on');
  const vecs = await embedAll([...texts, ...NEUTRAL_REFERENCE], opts, progress);
  const examples = {} as VibeAnchors['examples'];
  const centroids = {} as VibeAnchors['centroids'];
  for (const id of VIBE_IDS) examples[id] = [];
  vecs.slice(0, texts.length).forEach((v, i) => examples[owner[i] as VibeId].push(v));
  for (const id of VIBE_IDS) {
    const ex = examples[id];
    if (ex.length === 0) {
      centroids[id] = null;
      continue;
    }
    const acc = new VecAccumulator(ex[0]!.length);
    for (const e of ex) acc.add(e);
    centroids[id] = l2normalize(acc.mean());
  }
  const baseline = anchorBaseline(vecs.slice(texts.length), { centroids, examples });
  return { examples, centroids, baseline };
}

/** Short descriptive text for the song-profile embedding: vibe words, habits, a few samples. */
export function profileText(p: SongProfile, content: AiContent, samples: readonly string[]): string {
  const [v1, v2] = rankVibes(p.dist) as [VibeId, VibeId];
  const d1 = vibeDef(content, v1);
  const d2 = vibeDef(content, v2);
  const parts = [p.dist[v2] >= 0.15 ? `${d1.label} and ${d2.label} energy.` : `${d1.label} energy.`];
  if (d1.description) parts.push(d1.description);
  const habits = p.signals
    .filter((s) => s.strength >= 0.35)
    .slice(0, 3)
    .map((s) => s.phrase);
  if (habits.length) parts.push(`Known for ${habits.join(', ')}.`);
  if (p.isGroup) parts.push('A whole friend group together.');
  const picks = evenIndices(samples.length, 3).map((i) => truncateText(samples[i] as string, 80));
  if (picks.length) parts.push(picks.join(' / '));
  return parts.join(' ');
}

/** One reference profile per vibe: the "universe" songs are compared against for hubness. */
function referenceProfileTexts(content: AiContent): string[] {
  return VIBE_IDS.map((id) => {
    const d = vibeDef(content, id);
    return `${d.label} energy. ${d.description}`.trim();
  });
}

/** Pairwise meaning similarity among members with embeddings, hybrid absolute/relative rescale. */
export function meaningMatrix(means: readonly (Float32Array | null)[], include: readonly boolean[]): number[][] {
  const n = means.length;
  const cos: number[][] = Array.from({ length: n }, () => new Array<number>(n).fill(NaN));
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const a = means[i];
      const b = means[j];
      if (!a || !b) continue;
      const c = cosine(a, b);
      cos[i]![j] = c;
      cos[j]![i] = c;
      if (include[i] && include[j]) {
        lo = Math.min(lo, c);
        hi = Math.max(hi, c);
      }
    }
  }
  const w = MODEL_MEANING.relativeWeight;
  return cos.map((row) =>
    row.map((c) => {
      if (!Number.isFinite(c)) return 0.5;
      const abs = rescale(c, MODEL_MEANING.lo, MODEL_MEANING.hi);
      const rel = Number.isFinite(lo) && hi > lo ? rescale(c, lo, hi) : abs;
      return (1 - w) * abs + w * rel;
    }),
  );
}

export async function computeModelAi(input: AiInput, contentIn: AiContent, opts: EngineOptions): Promise<AiResults> {
  const content = sanitizeContent(contentIn);
  const ctx = habitContext(input);
  const members = input.members;
  const rulesDists = rulesVibeDistributions(input, content);
  const samples = budgetSamples(
    members.map((m) => m.samples),
    opts.maxTotalSamples,
    opts.minSamplesPerMember,
  );
  const songs = content.songs.songs;
  // Only songs with a vibe line get a semantic term (catalogue songs have tags/mood only).
  const lineIdx = songs.flatMap((s, i) => (s.vibe ? [i] : []));
  const songTexts = lineIdx.map((i) => songs[i]!.vibe as string);
  const refTexts = referenceProfileTexts(content);
  const semantic = songTexts.length > 0 && members.length > 0;

  const anchorCount = exampleTexts(content).texts.length + NEUTRAL_REFERENCE.length;
  const sampleCount = samples.reduce((a, s) => a + s.length, 0);
  const profileCount = members.length > 0 ? members.length + 1 : 0;
  const songCount = semantic ? songTexts.length + refTexts.length + profileCount : 0;
  const progress = new Progress(anchorCount + sampleCount + songCount, opts.onProgress);

  // 1. Vibe anchors from the example sentences, plus the neutral baseline.
  const anchors = await buildAnchors(content, opts, progress);
  const dim = (Object.values(anchors.centroids).find((c) => c) as Float32Array).length;

  // 2. Member samples, batched; only running aggregates are kept (memory stays flat).
  const dists: VibeWeights[] = [];
  const means: (Float32Array | null)[] = [];
  for (let mi = 0; mi < members.length; mi++) {
    const texts = [...(samples[mi] as string[])].sort((a, b) => a.length - b.length); // less padding per batch
    const votes = new VibeVoteAccumulator(anchors.baseline);
    const mean = new VecAccumulator(dim);
    await embedAll(texts, opts, progress, (vecs) => {
      for (const v of vecs) {
        votes.add(anchorScores(v, anchors));
        mean.add(v);
      }
    });
    const modelDist = votes.distribution();
    const rules = rulesDists[mi] as VibeWeights;
    dists.push(modelDist ? blendVibeWeights(modelDist, rules, MODEL_VIBE.rulesBlend) : rules);
    means.push(mean.count > 0 ? l2normalize(mean.mean()) : null);
  }
  const groupDist = groupVibeDistribution(
    dists,
    members.map((m) => m.messages),
  );

  // 3. Text Twin: meaning from the mean embeddings.
  const meaning = meaningMatrix(
    means,
    members.map((m) => isEligible(m)),
  );
  const twins = computeTwins(input, { weights: TWIN_WEIGHTS_MODEL, meaning: (i, j) => meaning[i]?.[j] ?? 0.5 });

  // 4. Songs. Tags + mood (+ language, popularity) for every song; the model adds a semantic
  //    term (profile vs. vibe line, hub-corrected) for songs that have a vibe line.
  const profiles = songProfiles(input, dists, groupDist, ctx);
  let sem: (number | null)[][] | undefined;
  if (semantic) {
    const lineAndRefVecs = await embedAll([...songTexts, ...refTexts], opts, progress);
    const lineVecs = lineAndRefVecs.slice(0, songTexts.length);
    const refVecs = lineAndRefVecs.slice(songTexts.length);
    const hub = lineVecs.map((s) => refVecs.reduce((a, r) => a + cosine(s, r), 0) / Math.max(1, refVecs.length));
    const profileSamples = profiles.map((p, i) => (p.isGroup ? [] : (samples[i] as string[])));
    const profileVecs = await embedAll(
      profiles.map((p, i) => profileText(p, content, profileSamples[i] as string[])),
      opts,
      progress,
    );
    const groupAcc = new VecAccumulator(dim);
    means.forEach((m, i) => m && groupAcc.add(m, Math.max(1, members[i]!.messages)));
    const groupMean = groupAcc.count > 0 ? l2normalize(groupAcc.mean()) : null;
    sem = profiles.map((p, pi) => {
      const mean = p.isGroup ? groupMean : (means[pi] ?? null);
      const base = profileVecs[pi] as Float32Array;
      let vec = base;
      if (mean) {
        const mixed = new Float32Array(base.length);
        for (let k = 0; k < base.length; k++) {
          mixed[k] = (1 - MODEL_SONG.meanWeight) * (base[k] as number) + MODEL_SONG.meanWeight * (mean[k] as number);
        }
        vec = l2normalize(mixed);
      }
      const row: (number | null)[] = songs.map(() => null);
      lineIdx.forEach((si, li) => (row[si] = cosine(vec, lineVecs[li] as Float32Array) - (hub[li] as number)));
      return row;
    });
  }
  const scores = profiles.map((p, pi) => songScores(p, songs, sem?.[pi]));
  const picks = assignSongs(profiles, scores, content);

  return assembleResults('model', input, dists, groupDist, twins, picks);
}
