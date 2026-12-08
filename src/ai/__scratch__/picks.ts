// Scratch: print rules-mode song picks for a Hinglish and an English group with the real catalogue.
import type { AiInput } from '../../types';
import { CHAOTIC_TEXTS, CHAOTIC_TEXTS_2, hinglishGroup, makeMember, PLANNER_TEXTS } from '../__fixtures__/hinglish';
import { AI_VIBES } from '../data';
import { computeRulesAi } from '../rules';
import { loadSongCatalogue } from '../songs';

const songs = await loadSongCatalogue();
const byId = new Map(songs.map((s) => [s.id, s]));
const rep = (t: readonly string[], n: number) => Array.from({ length: n }, (_, i) => t[i % t.length] as string);

function show(label: string, input: AiInput) {
  const res = computeRulesAi(input, { vibes: AI_VIBES, songs: { version: 1, songs } });
  console.log(`\n== ${label}`);
  const rows: [string, string | undefined][] = [...Object.entries(res.members).map(([id, m]) => [id, m.song?.songId] as [string, string | undefined]), ['GROUP', res.group.song?.songId]];
  for (const [who, id] of rows) {
    const s = id ? byId.get(id) : undefined;
    console.log(`${who.padEnd(8)} ${s?.language ?? '-'}  ${s?.title} - ${s?.artist}  [${s?.tags.join(',')}]${s?.vibe ? ' (manual)' : ''}`);
  }
}

show('fixture Hinglish group', hinglishGroup());
show('all-Hinglish group', {
  year: 2026,
  members: [
    makeMember({ id: 'a', name: 'A', messages: 120, texts: rep(CHAOTIC_TEXTS, 120), peakHour: 23, habits: { nightShare: 0.2 } }),
    makeMember({ id: 'b', name: 'B', messages: 90, texts: rep(PLANNER_TEXTS, 90), peakHour: 11 }),
    makeMember({ id: 'c', name: 'C', messages: 80, texts: rep(['love you yaar, tum sab meri family ho', 'bohot proud hai tum pe yaar', 'happy birthday bhai, bohot saara pyaar'], 80), peakHour: 20 }),
    makeMember({ id: 'd', name: 'D', messages: 70, texts: rep(['haan theek hai', 'acha thik hai', 'hmm ok bhai', 'theek hai yaar'], 70), peakHour: 14 }),
    makeMember({ id: 'e', name: 'E', messages: 100, texts: rep(CHAOTIC_TEXTS_2, 100), peakHour: 1, habits: { nightShare: 0.4 } }),
  ],
});
show('English group', {
  year: 2026,
  members: [
    makeMember({ id: 'a', name: 'A', messages: 120, texts: rep(['lmao what is even happening', 'this group is a circus lol', 'im literally screaming', 'bro you are insane'], 120), peakHour: 23, habits: { nightShare: 0.2 } }),
    makeMember({ id: 'b', name: 'B', messages: 90, texts: rep(['meeting at 5 pm tomorrow, everyone confirm please', 'I booked the table for 8', 'cab is booked for 6:30'], 90), peakHour: 11 }),
    makeMember({ id: 'c', name: 'C', messages: 80, texts: rep(['love you guys', 'so proud of you!!', 'thank you for always being there'], 80), peakHour: 20 }),
    makeMember({ id: 'd', name: 'D', messages: 70, texts: rep(['ok', 'hmm', 'fine', 'sure', 'noted', 'cool'], 70), peakHour: 14 }),
  ],
});
