/**
 * Loads the sentence-embedding model with transformers.js and exposes it as an EmbedFn
 * (mean pooling + L2 normalisation, the same as the feature-extraction pipeline).
 *
 * We use AutoTokenizer/AutoModel directly instead of pipeline(): pipeline() with a
 * progress_callback first issues extra full GETs of every file just to read sizes, which
 * would double-request the ~113 MB model. Callers configure `env` before calling this.
 */
import { AutoModel, AutoTokenizer, mean_pooling, type ProgressInfo, type Tensor } from '@huggingface/transformers';
import { MODEL_DTYPE, MODEL_ID } from './config';
import type { EmbedFn } from './engine';

export interface Embedder {
  embed: EmbedFn;
  dispose(): Promise<void>;
}

export interface LoadEmbedderOptions {
  onProgress?: (info: ProgressInfo) => void;
  /** 'wasm' in the browser worker; omit in Node to use the default (onnxruntime-node CPU). */
  device?: 'wasm' | 'cpu';
  modelId?: string;
}

type TokenizerFn = (
  texts: string[],
  opts: { padding: boolean; truncation: boolean; max_length?: number },
) => { input_ids: Tensor; attention_mask: Tensor } & Record<string, Tensor>;
type ModelFn = ((inputs: Record<string, Tensor>) => Promise<{ last_hidden_state: Tensor }>) & {
  dispose?: () => Promise<unknown>;
};

/** Max tokens per text: samples are <= 200 chars, profiles a little longer. */
const MAX_TOKENS = 128;

export async function loadEmbedder(opts: LoadEmbedderOptions = {}): Promise<Embedder> {
  const modelId = opts.modelId ?? MODEL_ID;
  const progress_callback = opts.onProgress;
  const [tokenizer, model] = await Promise.all([
    AutoTokenizer.from_pretrained(modelId, { progress_callback }),
    AutoModel.from_pretrained(modelId, {
      dtype: MODEL_DTYPE,
      ...(opts.device ? { device: opts.device } : {}),
      progress_callback,
    }),
  ]);
  const tok = tokenizer as unknown as TokenizerFn;
  const mdl = model as unknown as ModelFn;

  const embed: EmbedFn = async (texts) => {
    if (texts.length === 0) return [];
    const inputs = tok(texts, { padding: true, truncation: true, max_length: MAX_TOKENS });
    const out = await mdl(inputs);
    const pooled = mean_pooling(out.last_hidden_state, inputs.attention_mask).normalize(2, -1);
    const data = pooled.data as Float32Array;
    const dim = pooled.dims[1] ?? 0;
    const vecs: Float32Array[] = [];
    for (let i = 0; i < texts.length; i++) vecs.push(data.slice(i * dim, (i + 1) * dim));
    for (const t of [pooled, out.last_hidden_state, ...Object.values(inputs)]) {
      try {
        (t as { dispose?: () => void }).dispose?.();
      } catch {
        /* CPU tensors may not need disposal */
      }
    }
    return vecs;
  };

  return {
    embed,
    async dispose() {
      try {
        await mdl.dispose?.();
      } catch {
        /* ignore */
      }
    },
  };
}
