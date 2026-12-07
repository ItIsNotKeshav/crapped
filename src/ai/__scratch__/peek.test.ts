import { it } from 'vitest';
import { computeRulesAi } from '../rules';
import { hinglishGroup, VIBES_FIXTURE, SONGS_FIXTURE } from '../__fixtures__/hinglish';
it('peek', () => {
  const r = computeRulesAi(hinglishGroup(), { vibes: VIBES_FIXTURE, songs: SONGS_FIXTURE });
  for (const [id, m] of Object.entries(r.members)) {
    const top = Object.entries(m.vibe).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, v]) => `${k}:${v}`).join(' ');
    console.log(id.padEnd(8), top, '| twin', m.twin?.name, m.twin?.matchPct, JSON.stringify(m.twin?.traits), 'opp', m.twin?.opposite.name, m.twin?.opposite.matchPct, '| song', m.song?.title, '-', m.song?.reason);
  }
  console.log('group', JSON.stringify(r.group.vibe), r.group.song?.title, '-', r.group.song?.reason);
});
