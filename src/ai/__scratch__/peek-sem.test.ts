import { it } from 'vitest';
import path from 'node:path';
import { env } from '@huggingface/transformers';
import { loadEmbedder } from '../embedder';
import { profileText } from '../engine';
import { cosine, l2normalize } from '../scoring';
import { moodSimilarity, normalizedTagScores, songMood, languageAffinity } from '../songs';
import { habitContext } from '../habits';
import { rulesVibeDistributions, songProfiles } from '../rules';
import { groupVibeDistribution } from '../vibe';
import { sanitizeContent, vibeDef } from '../content';
import { VIBE_IDS } from '../../types';
import { hinglishGroup, VIBES_FIXTURE, SONGS_FIXTURE } from '../__fixtures__/hinglish';
it('peek sem', async () => {
  env.allowRemoteModels = false; env.allowLocalModels = true;
  env.localModelPath = path.resolve('public/models') + '/';
  const emb = await loadEmbedder();
  const content = sanitizeContent({ vibes: VIBES_FIXTURE, songs: SONGS_FIXTURE });
  const input = hinglishGroup();
  const ctx = habitContext(input);
  const dists = rulesVibeDistributions(input, content);
  const profiles = songProfiles(input, dists, groupVibeDistribution(dists, input.members.map(m=>m.messages)), ctx);
  const songs = content.songs.songs;
  const lineVecs = await emb.embed(songs.map((s) => s.vibe!));
  const refVecs = await emb.embed(VIBE_IDS.map((id) => { const d = vibeDef(content, id); return `${d.label} energy. ${d.description}`; }));
  const hub = lineVecs.map((s) => refVecs.reduce((a, r) => a + cosine(s, r), 0) / refVecs.length);
  for (const pi of [0, 4]) {
    const p = profiles[pi]!;
    const [v] = await emb.embed([profileText(p, content, input.members[pi]!.samples)]);
    const tag = normalizedTagScores(p, songs);
    const rows = songs.map((s, si) => ({ id: s.id, sem: cosine(v!, lineVecs[si]!) - hub[si]!, raw: cosine(v!, lineVecs[si]!), t: tag[si]!, m: moodSimilarity(p.mood, songMood(s)), l: languageAffinity(p.langs, s) }));
    rows.sort((a, b) => b.sem - a.sem);
    console.log(p.key, JSON.stringify(p.langs), 'mood', JSON.stringify(p.mood));
    for (const r of rows) console.log('   ', r.id.padEnd(16), 'raw', r.raw.toFixed(2), 'sem', r.sem.toFixed(2), 'tag', r.t.toFixed(2), 'mood', r.m.toFixed(2), 'lang', r.l.toFixed(2));
  }
}, 300000);
