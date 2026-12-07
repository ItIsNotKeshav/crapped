import { it } from 'vitest';
import path from 'node:path';
import { readFileSync } from 'node:fs';
import { env } from '@huggingface/transformers';
import { loadEmbedder } from '../embedder';
import { computeRulesAi } from '../rules';
import { anchorScores, anchorBaseline, sampleVote } from '../vibe';
import { l2normalize, VecAccumulator } from '../scoring';
import { NEUTRAL_REFERENCE } from '../calibration';
import { VIBE_IDS, type VibesFile, type VibeId } from '../../types';
import { hinglishGroup, CHAOTIC_TEXTS, SONGS_FIXTURE } from '../__fixtures__/hinglish';
it('peek real', async () => {
  env.allowRemoteModels = false; env.allowLocalModels = true;
  env.localModelPath = path.resolve('public/models') + '/';
  const vibes = JSON.parse(readFileSync('src/data/vibes.json', 'utf8')) as VibesFile;
  const r = computeRulesAi(hinglishGroup(), { vibes, songs: SONGS_FIXTURE });
  for (const [id, m] of Object.entries(r.members)) console.log('rules', id, Object.entries(m.vibe).sort((a, b) => b[1] - a[1]).slice(0, 3).join(' '));
  const emb = await loadEmbedder();
  const examples = {} as Record<VibeId, Float32Array[]>; const centroids = {} as Record<VibeId, Float32Array | null>;
  for (const v of vibes.vibes) { examples[v.id] = await emb.embed(v.examples); const acc = new VecAccumulator(384); examples[v.id].forEach((e) => acc.add(e)); centroids[v.id] = l2normalize(acc.mean()); }
  const baseline = anchorBaseline(await emb.embed([...NEUTRAL_REFERENCE]), { centroids, examples });
  console.log('baseline', VIBE_IDS.map((id) => id.slice(0, 4) + ' ' + baseline[id].toFixed(3)).join(' '));
  const vecs = await emb.embed(CHAOTIC_TEXTS);
  vecs.forEach((v, i) => {
    const s = anchorScores(v, { centroids, examples });
    const { vote, weight } = sampleVote(s, baseline);
    const top = VIBE_IDS.map((id) => [id, vote[id], s[id] - baseline[id]] as const).sort((a, b) => b[1] - a[1]).slice(0, 3);
    console.log(`#${i} w=${weight.toFixed(2)}`, top.map(([id, p, d]) => `${id.slice(0, 5)} ${p.toFixed(2)} (${d.toFixed(3)})`).join(' | '));
  });
}, 300000);
