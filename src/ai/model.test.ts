/**
 * Loads the real embedding model in Node (onnxruntime-node) from public/models and checks the
 * Hinglish synthetic members get sensible vibes. Skipped when the model has not been fetched
 * (npm run fetch-model). Logs only vibe percentages, never message text.
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { env } from '@huggingface/transformers';
import { beforeAll, describe, expect, it } from 'vitest';
import type { AiResults, VibeId, VibeMix, VibesFile } from '../types';
import { VIBE_IDS } from '../types';
import {
  CHAOTIC_TEXTS,
  hinglishGroup,
  makeMember,
  PLANNER_TEXTS,
  SONGS_FIXTURE,
  VIBES_FIXTURE,
  WHOLESOME_TEXTS,
} from './__fixtures__/hinglish';
import { MODEL_ID } from './config';
import { loadEmbedder, type Embedder } from './embedder';
import { computeModelAi } from './engine';

const MODELS_DIR = path.resolve(__dirname, '../../public/models');
const MODEL_FILE = path.join(MODELS_DIR, ...MODEL_ID.split('/'), 'onnx', 'model_quantized.onnx');
const HAS_MODEL = existsSync(MODEL_FILE);
const REAL_VIBES = path.resolve(__dirname, '../data/vibes.json');

function top(mix: VibeMix): VibeId {
  return VIBE_IDS.reduce((best, id) => (mix[id] > mix[best] ? id : best), VIBE_IDS[0]!);
}

function summary(r: AiResults): string {
  return Object.entries(r.members)
    .map(([id, m]) => {
      const parts = VIBE_IDS.map((v) => [v, m.vibe[v]] as const)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([v, p]) => `${v} ${p}%`);
      return `${id}: ${parts.join(', ')} | twin ${m.twin?.name ?? '-'} ${m.twin?.matchPct ?? ''} | song ${m.song?.songId ?? '-'}`;
    })
    .join('\n');
}

const NEUTRAL_TEXTS = [
  'office mein meeting thi aaj',
  'kya chal raha hai',
  'ghar aa gaya main',
  'dinner ho gaya?',
  'kal wali movie achi thi',
  'it is raining here',
  'metro late thi',
  'thodi der mein aata hoon',
];

describe.skipIf(!HAS_MODEL)('real model (Xenova/paraphrase-multilingual-MiniLM-L12-v2, q8)', () => {
  let embedder: Embedder;

  beforeAll(async () => {
    env.allowRemoteModels = false; // never download in tests
    env.allowLocalModels = true;
    env.localModelPath = MODELS_DIR + path.sep;
    embedder = await loadEmbedder();
  }, 120_000);

  it('embeddings are normalised 384-d vectors and paraphrases are closer than unrelated text', async () => {
    const [a, b, c] = await embedder.embed(['kal 5 baje milte hain', 'see you tomorrow at 5', 'I love pizza with extra cheese']);
    expect(a).toHaveLength(384);
    const dot = (x: Float32Array, y: Float32Array) => x.reduce((s, v, i) => s + v * y[i]!, 0);
    expect(dot(a!, a!)).toBeCloseTo(1, 4);
    expect(dot(a!, b!)).toBeGreaterThan(dot(a!, c!));
  });

  it('Hinglish members get the obvious top vibe (fixture content)', async () => {
    const input = hinglishGroup();
    const r = await computeModelAi(input, { vibes: VIBES_FIXTURE, songs: SONGS_FIXTURE }, { embed: embedder.embed });
    console.log(`[model test] fixture content\n${summary(r)}`);
    expect(r.source).toBe('model');
    expect(top(r.members.rohan!.vibe)).toBe('chaotic');
    expect(top(r.members.kabir!.vibe)).toBe('chaotic');
    expect(top(r.members.priya!.vibe)).toBe('planner');
    expect(top(r.members.ananya!.vibe)).toBe('wholesome');
    expect(top(r.members.vikram!.vibe)).toBe('dry');
    // Not flat: the obvious vibe clearly leads.
    for (const id of ['rohan', 'priya', 'ananya', 'vikram']) {
      const sorted = VIBE_IDS.map((v) => r.members[id]!.vibe[v]).sort((a, b) => b - a);
      expect(sorted[0]! - sorted[1]!).toBeGreaterThanOrEqual(25);
    }
    expect(r.members.rohan!.twin!.memberId).toBe('kabir');
    const songIds = [...Object.values(r.members).map((m) => m.song!.songId), r.group.song!.songId];
    expect(new Set(songIds).size).toBe(songIds.length);
  }, 120_000);

  it('a mixed texter gets a mixed (not flat, not one-note) vibe', async () => {
    const input = hinglishGroup();
    const texts = [...CHAOTIC_TEXTS.slice(0, 4), ...WHOLESOME_TEXTS.slice(0, 4), ...PLANNER_TEXTS.slice(0, 3), ...NEUTRAL_TEXTS];
    input.members.push(makeMember({ id: 'mixed', name: 'Mixed', messages: 90, texts, peakHour: 18 }));
    const r = await computeModelAi(input, { vibes: VIBES_FIXTURE, songs: SONGS_FIXTURE }, { embed: embedder.embed });
    const mix = r.members.mixed!.vibe;
    console.log(`[model test] mixed member: ${JSON.stringify(mix)}`);
    const sorted = VIBE_IDS.map((v) => mix[v]).sort((a, b) => b - a);
    expect(sorted[0]!).toBeLessThan(70);
    expect(sorted[0]! - sorted[3]!).toBeGreaterThan(10);
    expect(mix.chaotic + mix.wholesome + mix.planner).toBeGreaterThan(55);
  }, 120_000);

  it.skipIf(!existsSync(REAL_VIBES))('Hinglish members get sensible vibes with the real vibes.json', async () => {
    const vibes = JSON.parse(readFileSync(REAL_VIBES, 'utf8')) as VibesFile;
    const r = await computeModelAi(hinglishGroup(), { vibes, songs: SONGS_FIXTURE }, { embed: embedder.embed });
    console.log(`[model test] real vibes.json\n${summary(r)}`);
    expect(top(r.members.rohan!.vibe)).toBe('chaotic');
    expect(top(r.members.priya!.vibe)).toBe('planner');
    expect(top(r.members.ananya!.vibe)).toBe('wholesome');
    expect(top(r.members.vikram!.vibe)).toBe('dry');
  }, 120_000);
});
