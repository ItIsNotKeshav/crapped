/**
 * Main-thread entry point for the AI features.
 *
 *   const ctrl = new AbortController();
 *   const results = await runAi(aiInput, { onStatus: setAiStatus, signal: ctrl.signal });
 *   // "Skip" button: ctrl.abort()  -> status 'skipped' with rules results
 *
 * runAi never rejects. Status flow: downloading(progress) -> running(progress) -> done(results),
 * or skipped / failed with the rule-based results, so the story always has something to show.
 */
import type { AiInput, AiResults } from '../types';
import { MODEL_CACHE_NAME, modelFileUrl } from './assets';
import { runAiWith, safeRulesAi, type RunAiOptions } from './client-core';
import type { AiContent } from './content';
import { AI_VIBES } from './data';
import { loadSongCatalogue } from './songs';

export type { RunAiOptions } from './client-core';

/** Vibes + the merged song catalogue. Never rejects (an unloadable catalogue means no songs). */
export async function loadAiContent(): Promise<AiContent> {
  const songs = await loadSongCatalogue().catch(() => []);
  return { vibes: AI_VIBES, songs: { version: 1, songs } };
}

export async function runAi(input: AiInput, opts: RunAiOptions): Promise<AiResults> {
  const content = await loadAiContent();
  return runAiWith(
    {
      content,
      createWorker: () => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module', name: 'ai' }),
    },
    input,
    opts,
  );
}

/** Rule-based results only (no model), e.g. to show something before/without runAi. Never rejects. */
export async function computeFallbackAi(input: AiInput): Promise<AiResults> {
  return safeRulesAi(input, await loadAiContent());
}

interface NetworkInfo {
  saveData?: boolean;
  type?: string;
  effectiveType?: string;
}

/**
 * True when the ~130 MB model download should wait for a tap: data saver, mobile data, a slow
 * connection, or a touch device with no network info (iOS has no Network Information API).
 * Never asks when the model is already cached.
 */
export async function modelNeedsConsent(): Promise<boolean> {
  if (await isModelCached()) return false;
  const c = (navigator as Navigator & { connection?: NetworkInfo }).connection;
  if (c?.saveData) return true;
  if (c?.type === 'cellular' || /(^|-)(2g|3g)$/.test(c?.effectiveType ?? '')) return true;
  if (c?.type === 'wifi' || c?.type === 'ethernet') return false;
  return typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
}

/** True when the model is already in the browser cache (UI can say "no download needed"). */
export async function isModelCached(): Promise<boolean> {
  try {
    if (typeof caches === 'undefined' || !(await caches.has(MODEL_CACHE_NAME))) return false;
    const cache = await caches.open(MODEL_CACHE_NAME);
    return Boolean(await cache.match(modelFileUrl('onnx/model_quantized.onnx', location.origin)));
  } catch {
    return false;
  }
}
