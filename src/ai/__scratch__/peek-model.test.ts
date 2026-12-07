import { it } from 'vitest';
import path from 'node:path';
import { env } from '@huggingface/transformers';
import { loadEmbedder } from '../embedder';
import { computeModelAi } from '../engine';
import { computeRulesAi } from '../rules';
import { hinglishGroup, VIBES_FIXTURE, SONGS_FIXTURE } from '../__fixtures__/hinglish';
import type { AiResults } from '../../types';
function show(label: string, r: AiResults) {
  console.log('==', label, r.source);
  for (const [id, m] of Object.entries(r.members)) {
    const top = Object.entries(m.vibe).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `${k}:${v}`).join(' ');
    console.log(id.padEnd(8), top.padEnd(36), '| twin', m.twin?.name, m.twin?.matchPct, 'opp', m.twin?.opposite.name, m.twin?.opposite.matchPct, '| song', m.song?.title, '|', m.song?.reason);
  }
  console.log('group   ', JSON.stringify(r.group.vibe), '|', r.group.song?.title, '|', r.group.song?.reason);
}
it('peek model', async () => {
  env.allowRemoteModels = false; env.allowLocalModels = true;
  env.localModelPath = path.resolve('public/models') + '/';
  const emb = await loadEmbedder();
  const input = hinglishGroup();
  show('rules', computeRulesAi(input, { vibes: VIBES_FIXTURE, songs: SONGS_FIXTURE }));
  show('model', await computeModelAi(input, { vibes: VIBES_FIXTURE, songs: SONGS_FIXTURE }, { embed: emb.embed }));
}, 300000);
