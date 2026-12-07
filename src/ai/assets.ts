/**
 * Same-origin URLs for the model and the ONNX Runtime files (public/models, public/ort).
 * Respects Vite's BASE_URL so the site can live under a sub-path.
 */
import { MODEL_ID, ORT_WASM_FILES } from './config';

/** Cache API bucket transformers.js stores model files in (env.cacheKey default). Model files only. */
export const MODEL_CACHE_NAME = 'transformers-cache';

function baseUrl(): string {
  let base = '/';
  try {
    base = import.meta.env?.BASE_URL || '/';
  } catch {
    /* not running under Vite */
  }
  return base.endsWith('/') ? base : `${base}/`;
}

/** Absolute URL of a file under the site's public root, e.g. assetUrl('models/', origin). */
export function assetUrl(path: string, origin: string): string {
  return new URL(baseUrl() + path.replace(/^\/+/, ''), origin).href;
}

export function modelRootUrl(origin: string): string {
  return assetUrl('models/', origin);
}

export function modelFileUrl(file: string, origin: string): string {
  return assetUrl(`models/${MODEL_ID}/${file}`, origin);
}

export function ortWasmPaths(origin: string): { mjs: string; wasm: string } {
  return { mjs: assetUrl(`ort/${ORT_WASM_FILES.mjs}`, origin), wasm: assetUrl(`ort/${ORT_WASM_FILES.wasm}`, origin) };
}
