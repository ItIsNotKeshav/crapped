/**
 * A made-up Hinglish group chat for "Try a demo". Every name and line is fictional. It is a
 * real Android-format export string, so the demo runs through the exact same parser, stats
 * and AI pipeline as an upload.
 */

const E = {
  joy: '\u{1F602}',
  skull: '\u{1F480}',
  fire: '\u{1F525}',
  heart: '\u{2764}\u{FE0F}',
  pray: '\u{1F64F}',
  eyes: '\u{1F440}',
  sob: '\u{1F62D}',
  party: '\u{1F389}',
  sleep: '\u{1F634}',
  tea: '\u{2615}',
  cal: '\u{1F4C5}',
  moon: '\u{1F319}',
  sparkle: '\u{2728}',
  thumbs: '\u{1F44D}',
};

interface Persona {
  name: string;
  weight: number;
  /** Relative activity per hour band: [0-5, 5-9, 9-17, 17-21, 21-24]. */
  hours: [number, number, number, number, number];
  burst: number; // chance to keep talking
  media: number;
  deleted: number;
  lines: string[];
}

const PERSONAS: Persona[] = [
  {
    name: 'Aarav Mehta',
    weight: 9,
    hours: [1, 1, 5, 5, 4],
    burst: 0.62,
    media: 0.04,
    deleted: 0.01,
    lines: [
      'bhai', 'sun', 'arre sun na', 'ek kaam kar', 'ok wait', 'acha', 'haha', `lol ${E.joy}`, 'kya scene hai aaj',
      'chalo chai pe milte', 'koi free hai?', 'bro', 'nahi yaar', 'pakka', 'done', 'ruk', 'aa raha hu', 'traffic hai bc',
      `${E.joy}${E.joy}${E.joy}`, 'WAIT', 'what', 'kaun aa raha', 'guys', 'reply karo koi', 'hello??', 'seen kar ke chhod diya',
    ],
  },
  {
    name: 'Meera Iyer',
    weight: 6,
    hours: [7, 0, 1, 3, 6],
    burst: 0.35,
    media: 0.03,
    deleted: 0.01,
    lines: [
      `can't sleep ${E.moon}`, 'who is awake', 'guys existential crisis time', 'why is 3am so loud in my head',
      'ok one more episode then sleep', 'nobody: me at 2am: ordering maggi', `${E.sleep} nope not tired`,
      'raat ko hi dimaag chalta hai', 'someone talk to me', 'the stars are kinda pretty tonight ngl',
      'just finished the whole season again', 'good morning (i have not slept)', `${E.skull}${E.skull}`,
    ],
  },
  {
    name: 'Kabir Shah',
    weight: 4,
    hours: [0, 1, 4, 4, 2],
    burst: 0.15,
    media: 0.01,
    deleted: 0,
    lines: [
      'Okay so I have been thinking about this for a while and I genuinely believe we should plan the Goa trip in the second week of March because flights are cheaper, the weather is still decent and none of us have exams then.',
      'To be fair, the movie was not bad. The second half dragged a little but the background score carried it and the ending actually made sense if you think about the first scene.',
      'Quick update for everyone: I have made a sheet with the budget, the stay options and who owes what. Please fill your row before Friday so we can book.',
      'I read an article today about how group chats are basically the new living rooms, and honestly this chat is proof of that, for better or worse.',
      'Not to be dramatic but the canteen sandwich has gone downhill and someone needs to say it out loud.',
      'Fun fact: octopuses have three hearts and still handle their feelings better than we do.',
    ],
  },
  {
    name: 'Zoya Khan',
    weight: 5,
    hours: [1, 1, 3, 5, 4],
    burst: 0.4,
    media: 0.42,
    deleted: 0.01,
    lines: [
      `THIS ${E.joy}`, 'dekho ye', 'literally us', `send this to the group ${E.skull}`, 'meme of the day', 'tag yourself',
      `${E.joy}${E.joy}`, 'mai mar gayi', 'bhai ye dekh', 'reel bhej rahi hu dekho', 'no context needed', `lmaooo ${E.skull}`,
    ],
  },
  {
    name: 'Rohan Das',
    weight: 3,
    hours: [1, 0, 2, 3, 3],
    burst: 0.2,
    media: 0.03,
    deleted: 0.02,
    lines: [
      'hmm', 'ok', 'k', 'bc', 'wtf', 'sorry was busy', 'acha', 'damn', 'haan', 'dekhta hu', 'shit', 'busy hu yaar',
      'baad mein baat karte', 'what the hell', 'theek hai',
    ],
  },
  {
    name: 'Ishita',
    weight: 5,
    hours: [0, 3, 3, 4, 2],
    burst: 0.3,
    media: 0.06,
    deleted: 0,
    lines: [
      `good morning everyone ${E.sparkle}`, `so proud of you ${E.heart}`, `happy birthday!! ${E.party}${E.party}`,
      `you guys are the best ${E.heart}`, 'drink water pls', `aww ${E.sob}${E.heart}`, `hahaha ${E.joy}`,
      `miss you all ${E.pray}`, 'reached home safe?', `chai date soon ${E.tea}`, 'love this group honestly',
    ],
  },
  {
    name: 'Dev Malhotra',
    weight: 3,
    hours: [0, 3, 4, 3, 1],
    burst: 0.25,
    media: 0.02,
    deleted: 0.12,
    lines: [
      `Saturday 7pm, final. ${E.cal}`, 'Booking the table now', 'Who is in? Reply with yes or no', 'Reminder: payment due tomorrow',
      'Agenda: food, movie, home by 11', `Updated the plan ${E.thumbs}`, 'Cab at 6:30 sharp', 'Poll: dinner or brunch?',
    ],
  },
  {
    name: '+91 98765 43210',
    weight: 0.25,
    hours: [0, 1, 2, 2, 1],
    burst: 0,
    media: 0.2,
    deleted: 0,
    lines: ['hi', 'congrats', 'ok', `${E.thumbs}`, 'who is this group'],
  },
];

const BANDS: [number, number][] = [
  [0, 5],
  [5, 9],
  [9, 17],
  [17, 21],
  [21, 24],
];

const pad = (n: number) => String(n).padStart(2, '0');

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(r: () => number, items: T[], weight: (t: T) => number): T {
  const total = items.reduce((s, t) => s + weight(t), 0);
  let x = r() * total;
  for (const t of items) {
    x -= weight(t);
    if (x <= 0) return t;
  }
  return items[items.length - 1]!;
}

function line(ts: number, sender: string, text: string): string {
  const d = new Date(ts);
  const h = d.getUTCHours();
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}/${pad(d.getUTCFullYear() % 100)}, ${h12}:${pad(d.getUTCMinutes())} ${h < 12 ? 'am' : 'pm'} - ${sender}: ${text}`;
}

export const DEMO_FILE_NAME = 'WhatsApp Chat with Chai & Chaos.txt';

export const DEMO_DM_FILE_NAME = 'WhatsApp Chat with Meera Iyer.txt';

/** Builds the demo group export for `year`, ending yesterday (or 6 Dec for past years). */
export function buildDemoChat(year = new Date().getFullYear()): string {
  return buildChat(year, PERSONAS, 2026, 'Aarav Mehta created group "Chai & Chaos"');
}

/** A one-on-one demo between two of the personas (no group system line). */
export function buildDemoDm(year = new Date().getFullYear()): string {
  return buildChat(year, PERSONAS.slice(0, 2), 77, null);
}

function buildChat(year: number, people: Persona[], seed: number, systemLine: string | null): string {
  const r = rng(seed);
  const out: string[] = [];
  const startDay = Date.UTC(year, 0, 1);
  const now = new Date();
  const endDay = year === now.getFullYear() ? Date.UTC(year, now.getMonth(), Math.max(1, now.getDate() - 1)) : Date.UTC(year, 11, 6);
  if (systemLine) out.push(`${line(startDay, 'x', 'x').split(' - ')[0]} - ${systemLine}`);
  let lastEnd = startDay + 60_000;
  for (let day = startDay; day <= endDay; day += 86_400_000) {
    const dow = new Date(day).getUTCDay();
    const sessions = 1 + Math.floor(r() * (dow === 0 || dow === 6 ? 5 : 3.5));
    for (let s = 0; s < sessions; s++) {
      const opener = pick(r, people, (p) => p.weight);
      const band = BANDS[pick(r, [0, 1, 2, 3, 4], (i) => opener.hours[i]!)]!;
      let ts = day + (band[0] * 60 + Math.floor(r() * (band[1] - band[0]) * 60)) * 60_000;
      if (ts < lastEnd) ts = lastEnd + Math.floor((0.5 + r() * 7) * 60 * 60_000);
      if (ts >= day + 86_400_000) break;
      const n = 4 + Math.floor(r() * r() * 46);
      let who = opener;
      for (let i = 0; i < n; i++) {
        let text: string;
        const x = r();
        if (x < who.media) text = '<Media omitted>';
        else if (x < who.media + who.deleted) text = 'This message was deleted';
        else text = who.lines[Math.floor(r() * who.lines.length)]!;
        if (text !== '<Media omitted>' && text !== 'This message was deleted' && r() < 0.015) text += ' <This message was edited>';
        out.push(line(ts, who.name, text));
        ts += Math.floor((0.3 + r() * r() * 8) * 60_000);
        if (r() > who.burst) {
          const hourIdx = BANDS.findIndex(([a, b]) => new Date(ts).getUTCHours() >= a && new Date(ts).getUTCHours() < b);
          who = pick(r, people, (p) => (p === who ? 0 : p.weight * (0.3 + (p.hours[hourIdx] ?? 1))));
        }
      }
      lastEnd = ts;
    }
  }
  return out.join('\n') + '\n';
}

export function demoFile(): File {
  return new File([buildDemoChat()], DEMO_FILE_NAME, { type: 'text/plain' });
}

export function demoDmFile(): File {
  return new File([buildDemoDm()], DEMO_DM_FILE_NAME, { type: 'text/plain' });
}
