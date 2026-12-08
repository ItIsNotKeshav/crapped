import { it } from 'vitest';
import { computeStats } from '../index';
import { makeChat } from './perfChat';
import { NO_VIBES, seasonsChat } from './eraFixtures';
it('explore', () => {
  for (const n of [40_000, 8_000, 2_000]) {
    const s = computeStats(makeChat(n));
    console.info(n, 'group', JSON.stringify(s.group.eras.map((e) => [e.start, e.end, e.traits.join('/'), e.topWord, Math.round(e.perDay)])));
    console.info(n, 'members', JSON.stringify(s.members.map((m) => m.eras?.length)));
  }
  const s = computeStats(seasonsChat(), { vibes: NO_VIBES, stopwords: new Set(), swears: [] });
  console.info('seasons', JSON.stringify(s.group.eras.map((e) => [e.start, e.end, e.traits, e.topWord])));
  console.info('seasons members', JSON.stringify(s.members.map((m) => m.eras?.map((e) => [e.start, e.traits.join('/')]))));
});
