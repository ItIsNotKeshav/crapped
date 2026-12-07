#!/usr/bin/env node
/**
 * Copies the ONNX Runtime Web WebAssembly runtime that the installed
 * @huggingface/transformers version uses into public/ort/, so the AI worker can load
 * it from the site's own origin instead of a CDN (CSP script-src/connect-src 'self').
 *
 * Wired as the `predev` and `prebuild` npm scripts. public/ort/ is gitignored.
 *
 * We ship the plain single-threaded SIMD build (ort-wasm-simd-threaded.{mjs,wasm}),
 * ~14 MB: the worker only uses the 'wasm' (CPU) execution provider with numThreads = 1,
 * which this build supports. Keep ORT_FILES in sync with ORT_WASM_FILES in src/ai/config.ts.
 */
import { copyFile, mkdir, stat } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ORT_FILES = ['ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm'];

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'public', 'ort');

function findOrtDist() {
  // Resolve onnxruntime-web the way @huggingface/transformers does (handles nested installs).
  const require = createRequire(path.join(root, 'package.json'));
  const transformersEntry = require.resolve('@huggingface/transformers');
  const fromTransformers = createRequire(transformersEntry);
  // The package does not export ./package.json; resolve a known wasm export instead.
  const wasmPath = fromTransformers.resolve(`onnxruntime-web/${ORT_FILES[1]}`);
  return path.dirname(wasmPath);
}

async function sameFile(src, dest) {
  try {
    const [a, b] = await Promise.all([stat(src), stat(dest)]);
    return a.size === b.size && b.mtimeMs >= a.mtimeMs;
  } catch {
    return false;
  }
}

async function main() {
  const dist = findOrtDist();
  await mkdir(outDir, { recursive: true });
  let copied = 0;
  for (const name of ORT_FILES) {
    const src = path.join(dist, name);
    const dest = path.join(outDir, name);
    if (await sameFile(src, dest)) continue;
    await copyFile(src, dest);
    copied++;
  }
  const rel = path.relative(root, outDir);
  console.log(copied ? `copy-ort: copied ${copied} file(s) to ${rel}` : `copy-ort: ${rel} up to date`);
}

main().catch((err) => {
  console.error(`copy-ort failed: ${err instanceof Error ? err.message : String(err)}`);
  process.exitCode = 1;
});
