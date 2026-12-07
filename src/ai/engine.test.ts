import { describe, expect, it } from 'vitest';
import type { AiResults, SongsFile } from '../types';
import { VIBE_IDS } from '../types';
import { hinglishGroup, makeMember, SONGS_FIXTURE, VIBES_FIXTURE } from './__fixtures__/hinglish';
import { AiCancelledError, budgetSamples, computeModelAi, meaningMatrix, type EmbedFn } from './engine';
import { l2normalize } from './scoring';
import { hashString, tokenize } from './text';

const DIM = 96;

/** Deterministic bag-of-words + emoji hashing "embedder": lexical overlap stands in for meaning. */
function fakeEmbedder(log?: string[][]): EmbedFn {
  return async (texts) => {
    log?.push([...texts]);
    return texts.map((t) => {
      const v = new Float32Array(DIM);
      const feats = [...tokenize(t), ...(t.match(/\p{Extended_Pictographic}/gu) ?? [])];
      for (const f of feats) v[hashString(f) % DIM]! += 1;
      v[DIM - 1]! += 0.1; // never all-zero
      return l2normalize(v);
    });
  };
}

const CONTENT = { vibes: VIBES_FIXTURE, songs: SONGS_FIXTURE };

function checkResults(r: AiResults, ids: string[]) {
  expect(r.source).toBe('model');
  expect(Object.keys(r.members).sort()).toEqual([...ids].sort());
  for (const m of [...Object.values(r.members).map((x) => x.vibe), r.group.vibe]) {
    expect(VIBE_IDS.reduce((a, id) => a + m[id], 0)).toBe(100);
  }
  const songIds = [...Object.values(r.members).map((m) => m.song?.songId), r.group.song?.songId];
  expect(songIds.every(Boolean)).toBe(true);
  expect(new Set(songIds).size).toBe(songIds.length);
}

describe('computeModelAi (fake embedder)', () => {
  it('produces complete, valid model results', async () => {
    const input = hinglishGroup();
    const r = await computeModelAi(input, CONTENT, { embed: fakeEmbedder() });
    checkResults(
      r,
      input.members.map((m) => m.id),
    );
    for (const m of Object.values(r.members)) {
      expect(m.twin).not.toBeNull();
      expect(m.twin!.traits).toHaveLength(3);
    }
    // Two chaotic Hinglish night owls with near-identical texts are each other's twin.
    expect(r.members.rohan!.twin!.memberId).toBe('kabir');
  });

  it('batches embeddings and reports monotonic progress up to 1', async () => {
    const calls: string[][] = [];
    const progress: number[] = [];
    await computeModelAi(hinglishGroup(), CONTENT, {
      embed: fakeEmbedder(calls),
      batchSize: 16,
      onProgress: (p) => progress.push(p),
    });
    expect(calls.length).toBeGreaterThan(5);
    expect(calls.every((c) => c.length > 0 && c.length <= 16)).toBe(true);
    for (let i = 1; i < progress.length; i++) expect(progress[i]).toBeGreaterThanOrEqual(progress[i - 1]!);
    expect(progress.at(-1)).toBe(1);
  });

  it('can be cancelled between batches', async () => {
    const signal = { aborted: false };
    let n = 0;
    const embed: EmbedFn = async (texts) => {
      if (++n === 3) signal.aborted = true;
      return fakeEmbedder()(texts);
    };
    await expect(computeModelAi(hinglishGroup(), CONTENT, { embed, signal, batchSize: 8 })).rejects.toBeInstanceOf(
      AiCancelledError,
    );
  });

  it('propagates embedding failures (the client then falls back to rules)', async () => {
    const embed: EmbedFn = async () => {
      throw new Error('onnx exploded');
    };
    await expect(computeModelAi(hinglishGroup(), CONTENT, { embed })).rejects.toThrow('onnx exploded');
  });

  it('needs vibe examples to anchor on', async () => {
    const noExamples = { ...VIBES_FIXTURE, vibes: VIBES_FIXTURE.vibes.map((v) => ({ ...v, examples: [] })) };
    await expect(computeModelAi(hinglishGroup(), { vibes: noExamples, songs: SONGS_FIXTURE }, { embed: fakeEmbedder() })).rejects.toThrow();
  });

  it('only embeds song vibe lines that exist: tag + mood catalogue songs are still matched', async () => {
    const catalogue: SongsFile = {
      version: 1,
      songs: SONGS_FIXTURE.songs.map(({ vibe: _vibe, ...s }, i) => ({
        ...s,
        mood: { valence: (i % 5) / 4, energy: ((i * 3) % 7) / 6, danceability: 0.5 },
      })),
    };
    const calls: string[][] = [];
    const input = hinglishGroup();
    const r = await computeModelAi(input, { vibes: VIBES_FIXTURE, songs: catalogue }, { embed: fakeEmbedder(calls) });
    checkResults(
      r,
      input.members.map((m) => m.id),
    );
    const embedded = new Set(calls.flat());
    expect(SONGS_FIXTURE.songs.some((s) => embedded.has(s.vibe!))).toBe(false);
  });

  it('members without samples fall back to their rules vibe', async () => {
    const input = hinglishGroup();
    const silent = makeMember({ id: 'silent', name: 'Silent', messages: 60, texts: [], peakHour: 12 });
    input.members.push(silent);
    const r = await computeModelAi(input, CONTENT, { embed: fakeEmbedder() });
    expect(VIBE_IDS.reduce((a, id) => a + r.members.silent!.vibe[id], 0)).toBe(100);
    expect(r.members.silent!.song).not.toBeNull();
  });
});

describe('budgetSamples', () => {
  it('keeps everything under budget', () => {
    const s = [['a', 'b'], ['c']];
    expect(budgetSamples(s, 10, 1)).toEqual(s);
  });

  it('caps big groups evenly with a per-member floor', () => {
    const big = Array.from({ length: 10 }, (_, m) => Array.from({ length: 500 }, (_, i) => `${m}-${i}`));
    const out = budgetSamples(big, 2000, 120);
    expect(out.every((s) => s.length === 200)).toBe(true);
    expect(out[0]![0]).toBe('0-1');
    expect(out[0]!.at(-1)).toBe('0-498');
    const floor = budgetSamples(big, 500, 120);
    expect(floor.every((s) => s.length === 120)).toBe(true);
  });
});

describe('meaningMatrix', () => {
  it('rescales cosines to 0-1, mixing absolute and group-relative scales', () => {
    const a = l2normalize([1, 0, 0]);
    const b = l2normalize([1, 0.2, 0]);
    const c = l2normalize([0, 1, 0]);
    const m = meaningMatrix([a, b, c, null], [true, true, true, true]);
    expect(m[0]![1]).toBeGreaterThan(m[0]![2]!);
    expect(m[0]![1]).toBeLessThanOrEqual(1);
    expect(m[0]![2]).toBeGreaterThanOrEqual(0);
    expect(m[0]![3]).toBe(0.5); // no embedding: neutral
    expect(m[1]![0]).toBe(m[0]![1]);
  });
});
