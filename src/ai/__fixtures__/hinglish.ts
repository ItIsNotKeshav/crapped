/**
 * Test fixtures for src/ai: small inline content (independent of src/data/*.json) and
 * synthetic Hinglish group members with obvious vibes. All text here is made up.
 */
import type { AiInput, AiMemberInput, SongsFile, StyleVector, VibesFile } from '../../types';
import { cleanSample, countEmojis, tokenize } from '../text';

export const VIBES_FIXTURE: VibesFile = {
  version: 1,
  vibes: [
    {
      id: 'chaotic',
      label: 'Chaotic',
      emoji: '\u{1F32A}\u{FE0F}',
      description: 'Pure noise, zero context, maximum laughing emojis.',
      examples: [
        'bhai kya chal raha hai yahan \u{1F602}\u{1F602}',
        'hahaha what is even happening',
        'pagal ho gaye ho sab',
        'lmao ye group ek circus hai',
        'abe kuch bhi mat bol \u{1F923}',
        'random thought: what if we all just vanished lol',
        'koi mujhe batao ye scene kya hai \u{1F480}',
        'I am screaming \u{1F602}\u{1F602}\u{1F602}',
      ],
      keywords: ['bakwaas', 'pagal', 'lol', 'lmao', 'scene', 'abe', 'circus'],
      emojis: ['\u{1F602}', '\u{1F923}', '\u{1F480}', '\u{1F92A}'],
    },
    {
      id: 'wholesome',
      label: 'Wholesome',
      emoji: '\u{1F970}',
      description: 'Sends love, remembers birthdays, hypes everyone up.',
      examples: [
        'love you guys so much \u{2764}\u{FE0F}',
        'miss you yaar, come home soon',
        'so proud of you!!',
        'happy birthday, bohot saara pyaar \u{1F970}',
        'thank you for always being there',
        'take care, khayal rakhna \u{1F64F}',
        'you guys are the best thing that happened to me',
        'congrats! bohot khushi hui sunke',
      ],
      keywords: ['love', 'miss you', 'proud', 'thank you', 'pyaar', 'take care', 'congrats'],
      emojis: ['\u{2764}\u{FE0F}', '\u{1F970}', '\u{1F917}', '\u{1F64F}', '\u{1F979}'],
    },
    {
      id: 'dry',
      label: 'Dry',
      emoji: '\u{1F335}',
      description: 'One-word replies, zero enthusiasm.',
      examples: ['ok', 'hmm', 'k', 'acha', 'theek hai', 'haan', 'fine', 'cool'],
      keywords: ['ok', 'hmm', 'k', 'acha', 'theek hai', 'fine'],
      emojis: ['\u{1F44D}'],
    },
    {
      id: 'dramatic',
      label: 'Dramatic',
      emoji: '\u{1F3AD}',
      description: 'Every minor inconvenience is a tragedy.',
      examples: [
        'why does this always happen to me \u{1F62D}',
        'main mar jaungi yaar, worst day ever',
        'I literally cannot deal with this',
        'nobody understands me \u{1F494}',
        'ye sab mere saath hi kyun hota hai',
        'omg I am so done with everything',
      ],
      keywords: ['worst', 'literally', 'omg', 'kyun', 'never', 'dying'],
      emojis: ['\u{1F62D}', '\u{1F494}', '\u{1F629}', '\u{1F631}'],
    },
    {
      id: 'flirty',
      label: 'Flirty',
      emoji: '\u{1F60F}',
      description: 'Winks first, asks questions later.',
      examples: [
        'hey cutie \u{1F609}',
        'kya baat hai, looking hot today \u{1F525}',
        'miss me already? \u{1F60F}',
        'date pe chalein?',
        'tum itne cute kyun ho \u{1F618}',
        'babe call me tonight',
      ],
      keywords: ['cutie', 'date', 'babe', 'jaan', 'hot', 'handsome'],
      emojis: ['\u{1F618}', '\u{1F609}', '\u{1F60F}', '\u{1F60D}'],
    },
    {
      id: 'unhinged',
      label: 'Unhinged',
      emoji: '\u{1F921}',
      description: '3 AM thoughts with no filter.',
      examples: [
        'its 3am and I want to fight a goose',
        'kill me now',
        'I will commit crimes today',
        'raat ke 4 baje philosophy shuru',
        'WHY IS NOBODY AWAKE',
        'society if I was allowed to scream',
      ],
      keywords: ['wtf', 'kill', 'crime', '3am', 'insane'],
      emojis: ['\u{1F921}', '\u{1F52A}', '\u{1F608}'],
    },
    {
      id: 'nerdy',
      label: 'Nerdy',
      emoji: '\u{1F913}',
      description: 'Drops facts nobody asked for.',
      examples: [
        'actually, technically that is not how it works',
        'fun fact: octopuses have three hearts',
        'exam ka syllabus dekha? chapter 5 is hard',
        'I wrote a script to automate this',
        'according to the research paper, it is 42%',
        'the algorithm is O(n log n)',
      ],
      keywords: ['actually', 'technically', 'exam', 'research', 'code', 'algorithm'],
      emojis: ['\u{1F913}', '\u{1F4DA}', '\u{1F9E0}'],
    },
    {
      id: 'planner',
      label: 'Planner',
      emoji: '\u{1F4C5}',
      description: 'Makes the plan, books the table, chases RSVPs.',
      examples: [
        'kal 5 baje milte hain, sab confirm karo',
        'maine table book kar di hai',
        'saturday ka plan final karo guys',
        'tickets book ho gaye, paise bhej do',
        'reach by 7 pm sharp please',
        'location share kar raha hoon',
      ],
      keywords: ['plan', 'book', 'confirm', 'baje', 'tickets', 'reach', 'location'],
      emojis: ['\u{1F4C5}', '\u{1F4CD}', '\u{2705}'],
    },
  ],
};

const song = (
  id: string,
  title: string,
  artist: string,
  language: 'en' | 'hi',
  vibe: string,
  tags: SongsFile['songs'][number]['tags'],
) => ({ id, title, artist, language, vibe, tags });

export const SONGS_FIXTURE: SongsFile = {
  version: 1,
  songs: [
    song('chaos-anthem', 'Chaos Anthem', 'The Noise', 'en', 'Loud, messy and laughing at its own jokes.', ['chaotic', 'funny', 'party']),
    song('pagal-dil', 'Pagal Dil', 'Desi Beats', 'hi', 'A crazy, laugh-out-loud party track for mad friends.', ['chaotic', 'party', 'funny']),
    song('midnight-run', 'Midnight Run', 'Owl City Lights', 'en', 'Wide awake at 3 AM with zero regrets.', ['night-owl', 'unhinged']),
    song('raat-bhar', 'Raat Bhar', 'Neend Gayab', 'hi', 'Awake all night, thoughts spiralling.', ['night-owl', 'unhinged', 'sad']),
    song('warm-hug', 'Warm Hug', 'Sunny Days', 'en', 'Feels like a group hug from your favourite people.', ['wholesome', 'squad', 'nostalgic']),
    song('yaari', 'Yaari', 'Dosti Band', 'hi', 'A soft song about friends who feel like family.', ['wholesome', 'squad', 'nostalgic']),
    song('k-cool', 'K Cool', 'Minimal', 'en', 'Says very little, means even less. Calm and quiet.', ['dry', 'chill', 'quiet']),
    song('chup-chaap', 'Chup Chaap', 'Khamoshi', 'hi', 'Quiet, unbothered, replies with one word.', ['dry', 'quiet', 'chill']),
    song('tears-on-stage', 'Tears On Stage', 'Opera Queen', 'en', 'Every small problem becomes a heartbreaking tragedy.', ['dramatic', 'sad']),
    song('dil-toota', 'Dil Toota', 'Dard Express', 'hi', 'Big emotions, bigger drama, endless sighs.', ['dramatic', 'sad', 'romantic']),
    song('wink-wink', 'Wink Wink', 'Charmer', 'en', 'Smooth, flirty and a little too confident.', ['flirty', 'romantic', 'party']),
    song('nazar', 'Nazar', 'Ishq FM', 'hi', 'Stolen glances and cheesy pickup lines.', ['flirty', 'romantic']),
    song('big-brain', 'Big Brain', 'Lab Rats', 'en', 'Facts, logic and a little bit of showing off.', ['nerdy', 'chill']),
    song('the-itinerary', 'The Itinerary', 'Organised Chaos', 'en', 'Everything booked, everyone confirmed, on time.', ['planner', 'squad', 'hype']),
    song('chalo-chalein', 'Chalo Chalein', 'Road Trip', 'hi', 'The plan is set, tickets are booked, lets go together.', ['planner', 'squad', 'hype']),
    song('savage-mode', 'Savage Mode', 'No Filter', 'en', 'Roasts everyone and swears without blinking.', ['savage', 'unhinged', 'hype']),
  ],
};

/* ------------------------------------------------------------------ */
/* Members                                                             */
/* ------------------------------------------------------------------ */

const LAUGH_RE = /(?:ha){2,}|\blol\b|\blmao\b|\u{1F602}|\u{1F923}|\u{1F480}/giu;

export function styleOf(texts: readonly string[]): StyleVector {
  const n = texts.length || 1;
  let chars = 0;
  let words = 0;
  let emojis = 0;
  let upper = 0;
  let letters = 0;
  let punct = 0;
  let questions = 0;
  let laughs = 0;
  for (const t of texts) {
    chars += t.length;
    words += tokenize(t).length;
    emojis += countEmojis(t);
    for (const ch of t) {
      if (/\p{L}/u.test(ch)) {
        letters++;
        if (ch !== ch.toLowerCase()) upper++;
      }
      if (ch === '!' || ch === '?') punct++;
    }
    if (t.includes('?')) questions++;
    laughs += (t.match(LAUGH_RE) ?? []).length;
  }
  return {
    avgChars: chars / n,
    avgWords: words / n,
    emojiRate: emojis / n,
    capsRatio: letters ? upper / letters : 0,
    punctuationRate: punct / n,
    questionRate: questions / n,
    laughRate: laughs / n,
  };
}

/** Deterministic 24-bucket histogram peaking at `peak` (hours), spread +-`width`. */
export function hoursAround(peak: number, total: number, width = 2): number[] {
  const out = new Array<number>(24).fill(0);
  const weights: number[] = [];
  for (let d = -width; d <= width; d++) weights.push(width + 1 - Math.abs(d));
  const wsum = weights.reduce((a, b) => a + b, 0);
  let left = total;
  weights.forEach((w, k) => {
    const h = (((peak + k - width) % 24) + 24) % 24;
    const c = k === weights.length - 1 ? left : Math.round((total * w) / wsum);
    out[h] = (out[h] as number) + c;
    left -= c;
  });
  return out;
}

function repeatTo(templates: readonly string[], count: number): string[] {
  return Array.from({ length: count }, (_, i) => templates[i % templates.length] as string);
}

export interface MemberSpec {
  id: string;
  name: string;
  messages: number;
  texts: string[];
  peakHour: number;
  habits?: Partial<AiMemberInput['habits']>;
  topEmojis?: string[];
}

export function makeMember(spec: MemberSpec): AiMemberInput {
  const style = styleOf(spec.texts);
  const samples = spec.texts.map((t) => cleanSample(t)).filter((s): s is string => s !== null);
  const nightHours = spec.habits?.nightShare;
  return {
    id: spec.id,
    name: spec.name,
    messages: spec.messages,
    samples,
    style,
    hours: hoursAround(spec.peakHour, spec.messages),
    habits: {
      nightShare: nightHours ?? 0.02,
      swearRate: 0,
      laughRate: style.laughRate,
      emojiRate: style.emojiRate,
      avgWords: style.avgWords,
      mediaRate: 0.05,
      burstRate: 0.005,
      replyMedianMs: 5 * 60_000,
      ...spec.habits,
    },
    topEmojis: spec.topEmojis ?? [],
  };
}

export const CHAOTIC_TEXTS = [
  'bhai kya bakwaas chal raha hai \u{1F602}\u{1F602} pagal ho gaye sab',
  'hahaha abe ye kya tha \u{1F480}',
  'lol bhai tu pagal hai kya \u{1F602}',
  'kya scene hai aaj raat ka \u{1F923}\u{1F923}',
  'abe chup kar bakwaas mat kar \u{1F602}',
  'sab pagal hai is group mein lmao',
  'bhai mera dimag kharab ho gaya \u{1F602}\u{1F602}\u{1F602}',
  'oye kuch bhi bolta hai tu \u{1F923}',
  'hahahaha marr gaya main \u{1F480}\u{1F480}',
  'ye group ek circus hai bhai \u{1F602}',
];

export const CHAOTIC_TEXTS_2 = [
  'abe yaar ye kya bakwaas hai \u{1F602}',
  'lmao sab pagal ho \u{1F923}',
  'hahaha bhai kuch bhi \u{1F602}\u{1F602}',
  'kya scene hai bhai \u{1F480}',
  'pagal log hai sab yahan lol',
  'oye hasa hasa ke maar dala \u{1F602}',
  'bhai ye circus band karo \u{1F923}\u{1F923}',
  'hahaha kya bakwaas chal rahi hai \u{1F602}',
];

export const PLANNER_TEXTS = [
  'kal 5 baje milte hain, sab confirm karo, maine table book kar di',
  'sunday ko plan final karo, 7 pm tak sab reach karna',
  'maine tickets book kar diye, sab apna share bhej do',
  'location bhej raha hoon, 8 baje tak pahunchna',
  'bill split kar lete hain, 450 per head',
  'reminder: kal 10 am meeting hai, sab confirm karo',
  'cab book kar di hai 6:30 ke liye',
  'weekend trip ka itinerary bana diya hai, check karo',
  'saturday ko kaun kaun aa raha hai? confirm karo please',
  'hotel booking ho gayi, check-in 2 pm',
];

export const WHOLESOME_TEXTS = [
  'love you guys \u{2764}\u{FE0F} miss you yaar',
  'happy birthday yaar \u{1F970} bohot saara pyaar',
  'so proud of you yaar \u{2764}\u{FE0F}',
  'thank you sab ko, you guys are the best \u{1F917}',
  'miss you all so much \u{2764}\u{FE0F}',
  'take care yaar, khayal rakhna \u{1F64F}',
  'congrats bhai, bohot khushi hui \u{2764}\u{FE0F}',
  'aww so sweet \u{1F979} love you',
  'tum log meri family ho \u{2764}\u{FE0F}',
  'thank you for always being there \u{1F917}',
];

/** Includes "ok"/"k" which sampling drops (< 3 chars); the rest are short dry replies. */
export const DRY_TEXTS = ['ok', 'hmm', 'k', 'acha', 'theek hai', 'haan', 'okay', 'hmm ok', 'achha', 'thik hai', 'k', 'ok', 'fine', 'noted'];

export function hinglishGroup(): AiInput {
  return {
    year: 2026,
    members: [
      makeMember({
        id: 'rohan',
        name: 'Rohan',
        messages: 120,
        texts: repeatTo(CHAOTIC_TEXTS, 120),
        peakHour: 23,
        habits: { nightShare: 0.18, burstRate: 0.04 },
        topEmojis: ['\u{1F602}', '\u{1F480}', '\u{1F923}'],
      }),
      makeMember({
        id: 'priya',
        name: 'Priya',
        messages: 90,
        texts: repeatTo(PLANNER_TEXTS, 90),
        peakHour: 11,
        topEmojis: ['\u{2705}', '\u{1F4CD}'],
      }),
      makeMember({
        id: 'ananya',
        name: 'Ananya',
        messages: 80,
        texts: repeatTo(WHOLESOME_TEXTS, 80),
        peakHour: 20,
        topEmojis: ['\u{2764}\u{FE0F}', '\u{1F970}', '\u{1F917}'],
      }),
      makeMember({
        id: 'vikram',
        name: 'Vikram',
        messages: 70,
        texts: repeatTo(DRY_TEXTS, 70),
        peakHour: 14,
        habits: { replyMedianMs: 90 * 60_000 },
        topEmojis: ['\u{1F44D}'],
      }),
      makeMember({
        id: 'kabir',
        name: 'Kabir',
        messages: 100,
        texts: repeatTo(CHAOTIC_TEXTS_2, 100),
        peakHour: 23,
        habits: { nightShare: 0.16, burstRate: 0.035 },
        topEmojis: ['\u{1F602}', '\u{1F923}'],
      }),
    ],
  };
}
