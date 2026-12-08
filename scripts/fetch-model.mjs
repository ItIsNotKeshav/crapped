#!/usr/bin/env node
/**
 * Downloads the embedding model used by the in-browser AI (src/ai/worker.ts) into
 * public/models/<model id>/ so the site can serve it from its own origin
 * (CSP connect-src 'self'; the worker uses this origin as its only model host).
 *
 *   npm run fetch-model            # download missing files
 *   npm run fetch-model -- --force # re-download everything
 *
 * Optional env: MODEL_HOST (default https://huggingface.co), MODEL_REVISION (default main).
 * This only downloads public model files; it never sends any chat data anywhere.
 */
import { createWriteStream } from 'node:fs';
import { mkdir, rename, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';

const MODEL_ID = 'Xenova/paraphrase-multilingual-MiniLM-L12-v2';
const HOST = (process.env.MODEL_HOST || 'https://huggingface.co').replace(/\/+$/, '');
const REVISION = process.env.MODEL_REVISION || 'main';

/** Files transformers.js needs for AutoTokenizer + AutoModel with dtype 'q8'. */
const FILES = [
  { file: 'config.json', required: true },
  { file: 'tokenizer.json', required: true },
  { file: 'tokenizer_config.json', required: true },
  { file: 'special_tokens_map.json', required: false },
  { file: 'onnx/model_quantized.onnx', required: true },
];

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'public', 'models', ...MODEL_ID.split('/'));
const force = process.argv.includes('--force');
const isTTY = Boolean(process.stdout.isTTY);

function mb(bytes) {
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

async function exists(p) {
  try {
    const s = await stat(p);
    return s.isFile() && s.size > 0 ? s.size : 0;
  } catch {
    return 0;
  }
}

async function download({ file, required }) {
  const dest = path.join(outDir, ...file.split('/'));
  const have = await exists(dest);
  if (have && !force) {
    console.log(`  skip  ${file} (${mb(have)} already present)`);
    return have;
  }
  const url = `${HOST}/${MODEL_ID}/resolve/${encodeURIComponent(REVISION)}/${file}`;
  const res = await fetch(url, { headers: { 'User-Agent': 'model-fetch-script/1.0' }, redirect: 'follow' });
  if (!res.ok || !res.body) {
    if (!required && res.status === 404) {
      console.log(`  none  ${file} (not in this repo, optional)`);
      return 0;
    }
    throw new Error(`${file}: HTTP ${res.status} ${res.statusText}`);
  }
  const total = Number(res.headers.get('content-length')) || 0;
  await mkdir(path.dirname(dest), { recursive: true });
  const tmp = `${dest}.part`;
  let loaded = 0;
  let lastPrint = 0;
  let lastDecile = -1;
  const meter = new Transform({
    transform(chunk, _enc, cb) {
      loaded += chunk.length;
      const now = Date.now();
      if (isTTY && now - lastPrint > 200) {
        lastPrint = now;
        const pct = total ? ` ${((loaded / total) * 100).toFixed(1)}%` : '';
        process.stdout.write(`\r  get   ${file}${pct} ${mb(loaded)}${total ? ` / ${mb(total)}` : ''}   `);
      } else if (!isTTY && total) {
        const decile = Math.floor((loaded / total) * 10);
        if (decile !== lastDecile) {
          lastDecile = decile;
          console.log(`  get   ${file} ${decile * 10}% (${mb(loaded)} / ${mb(total)})`);
        }
      }
      cb(null, chunk);
    },
  });
  try {
    await pipeline(Readable.fromWeb(res.body), meter, createWriteStream(tmp));
  } catch (err) {
    await rm(tmp, { force: true });
    throw err;
  }
  if (total && loaded !== total) {
    await rm(tmp, { force: true });
    throw new Error(`${file}: expected ${total} bytes, got ${loaded}`);
  }
  await rename(tmp, dest);
  if (isTTY) process.stdout.write('\r');
  console.log(`  done  ${file} (${mb(loaded)})                    `);
  return loaded;
}

async function main() {
  console.log(`Fetching ${MODEL_ID} (${REVISION}) into ${path.relative(root, outDir)}`);
  let bytes = 0;
  for (const f of FILES) {
    bytes += await download(f);
  }
  console.log(`Model ready: ${mb(bytes)} in ${path.relative(root, outDir)}`);
}

main().catch((err) => {
  console.error(`fetch-model failed: ${err instanceof Error ? err.message : String(err)}`);
  process.exitCode = 1;
});
