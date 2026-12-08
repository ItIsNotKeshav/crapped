// Scratch benchmark: rules-mode AI with the real catalogue for large groups (main-thread cost).
import { performance } from 'node:perf_hooks';
import type { AiInput } from '../../types';
import { CHAOTIC_TEXTS, DRY_TEXTS, makeMember, PLANNER_TEXTS, WHOLESOME_TEXTS } from '../__fixtures__/hinglish';
import { AI_VIBES } from '../data';
import { computeRulesAi } from '../rules';
import { loadSongCatalogue } from '../songs';

const pools = [CHAOTIC_TEXTS, PLANNER_TEXTS, WHOLESOME_TEXTS, DRY_TEXTS];
function group(n: number): AiInput {
  return {
    year: 2026,
    members: Array.from({ length: n }, (_, i) =>
      makeMember({ id: `m${i}`, name: `M${i}`, messages: 60 + i, texts: Array.from({ length: 100 }, (_, j) => pools[i % 4]![j % pools[i % 4]!.length]!), peakHour: (i * 5) % 24 }),
    ),
  };
}

const songs = await loadSongCatalogue();
console.log('catalogue', songs.length);
for (const n of [5, 20, 50, 100, 200]) {
  const input = group(n);
  const t0 = performance.now();
  computeRulesAi(input, { vibes: AI_VIBES, songs: { version: 1, songs } });
  const t1 = performance.now();
  computeRulesAi(input, { vibes: AI_VIBES, songs: { version: 1, songs } });
  const t2 = performance.now();
  console.log(`members ${n}: ${(t1 - t0).toFixed(0)} ms (warm ${(t2 - t1).toFixed(0)} ms)`);
}
const t3 = performance.now();
structuredClone({ version: 1, songs });
console.log(`structuredClone of catalogue: ${(performance.now() - t3).toFixed(1)} ms`);
