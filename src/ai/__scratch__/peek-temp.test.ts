import { it } from 'vitest';
import path from 'node:path';
import { env } from '@huggingface/transformers';
import { loadEmbedder } from '../embedder';
import { computeModelAi } from '../engine';
import { MODEL_VIBE } from '../vibe';
import { hinglishGroup, makeMember, CHAOTIC_TEXTS, WHOLESOME_TEXTS, PLANNER_TEXTS, VIBES_FIXTURE, SONGS_FIXTURE } from '../__fixtures__/hinglish';
const NEUTRAL = ['office mein meeting thi aaj', 'kya chal raha hai', 'ghar aa gaya main', 'dinner ho gaya?', 'kal wali movie achi thi', 'it is raining here', 'metro late thi', 'thodi der mein aata hoon', 'naya season aa gaya', 'photos bhej do kal wali'];
it('peek temp', async () => {
  env.allowRemoteModels = false; env.allowLocalModels = true;
  env.localModelPath = path.resolve('public/models') + '/';
  const emb = await loadEmbedder();
  const input = hinglishGroup();
  const mixedTexts = [...CHAOTIC_TEXTS.slice(0, 4), ...WHOLESOME_TEXTS.slice(0, 3), ...NEUTRAL, ...PLANNER_TEXTS.slice(0, 2)];
  input.members.push(makeMember({ id: 'mixed', name: 'Mixed', messages: 90, texts: mixedTexts, peakHour: 18 }));
  input.members.push(makeMember({ id: 'neutral', name: 'Neutral', messages: 90, texts: NEUTRAL, peakHour: 18 }));
  const T0 = MODEL_VIBE.temperature;
  for (const T of [0.04, 0.05, 0.07]) {
    for (const full of [0.15, 0.2]) {
      MODEL_VIBE.temperature = T; MODEL_VIBE.full = full;
      const r = await computeModelAi(input, { vibes: VIBES_FIXTURE, songs: SONGS_FIXTURE }, { embed: emb.embed });
      console.log(`T=${T} full=${full} ` + Object.entries(r.members).map(([id, m]) => id + ':' + Object.entries(m.vibe).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `${k.slice(0, 4)}${v}`).join(',')).join(' | '));
      if (T === T0 && full === 0.2) {
        for (const [id, m] of Object.entries(r.members)) console.log('   ', id, '| twin', m.twin?.name, m.twin?.matchPct, JSON.stringify(m.twin?.traits), 'opp', m.twin?.opposite.name, m.twin?.opposite.matchPct, '| song', m.song?.title, '|', m.song?.reason);
        console.log('    group', r.group.song?.title, '|', r.group.song?.reason);
      }
    }
  }
}, 300000);
