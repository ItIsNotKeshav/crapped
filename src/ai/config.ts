/**
 * Constants for the in-browser AI (vibe mix, Text Twin, song match).
 * Pure data: safe to import from any worker or the main thread.
 */

/** Embedding model, served same-origin from `${BASE_URL}models/<MODEL_ID>/` (see scripts/fetch-model.mjs). */
export const MODEL_ID = 'Xenova/paraphrase-multilingual-MiniLM-L12-v2';
/** Quantized weights: onnx/model_quantized.onnx. */
export const MODEL_DTYPE = 'q8' as const;
/** Rough download size (model + tokenizer), used until real Content-Length totals are known. */
export const MODEL_EXPECTED_BYTES = 135_400_000;

/**
 * ONNX Runtime Web files copied into `${BASE_URL}ort/` by scripts/copy-ort.mjs.
 * Plain single-threaded SIMD build: we only use the 'wasm' execution provider with numThreads = 1.
 */
export const ORT_WASM_FILES = {
  mjs: 'ort-wasm-simd-threaded.mjs',
  wasm: 'ort-wasm-simd-threaded.wasm',
} as const;

/* Sampling (buildAiInput) */
export const MAX_SAMPLES_PER_MEMBER = 500;
export const SAMPLE_MIN_CHARS = 3;
export const SAMPLE_MAX_CHARS = 200;

/* Eligibility (mirrors WrappedStats.eligibleMemberIds: >= 50 messages) */
export const ELIGIBLE_MIN_MESSAGES = 50;
export const MIN_ELIGIBLE_FOR_TWIN = 3;

/* Model run budget: keeps big groups from taking minutes on a phone (WASM, one thread). */
export const EMBED_BATCH_SIZE = 32;
export const MAX_TOTAL_MODEL_SAMPLES = 4000;
export const MIN_MODEL_SAMPLES_PER_MEMBER = 120;

/* Text Twin weights (PRD): meaning / style / active hours. Rules fallback drops meaning and reweights. */
export interface TwinWeights {
  meaning: number;
  style: number;
  hours: number;
}
export const TWIN_WEIGHTS_MODEL: TwinWeights = { meaning: 0.5, style: 0.3, hours: 0.2 };
export const TWIN_WEIGHTS_RULES: TwinWeights = { meaning: 0, style: 0.6, hours: 0.4 };

export const SPOTIFY_SEARCH_BASE = 'https://open.spotify.com/search/';
