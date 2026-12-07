/**
 * Built-in signals for the rule-based vibe fallback. These supplement the keywords/emojis in
 * src/data/vibes.json (which stay the main, editable vocabulary) with structural cues that a
 * word list cannot express (times, laughter runs, elongated words, caps, one-word replies) and a
 * compact English/Hinglish floor so the fallback still works if the content file is thin.
 */
import type { VibeId } from '../types';

export interface PatternSignal {
  re: RegExp;
  w: number;
  /** Test against the original text instead of the lowercased one (caps detection). */
  cased?: boolean;
}

export interface VibeLexicon {
  /** Weight 1 each. */
  strong: string[];
  /** Common words that only hint at the vibe (weight WEAK_WEIGHT). */
  weak: string[];
  emojis: string[];
  patterns: PatternSignal[];
}

export const WEAK_WEIGHT = 0.35;

export const BUILTIN_LEXICON: Record<VibeId, VibeLexicon> = {
  chaotic: {
    strong: ['bakwaas', 'bakwas', 'pagal', 'pagla', 'paagal', 'kya scene', 'lol', 'lmao', 'lmfao', 'rofl', 'abe', 'oye', 'kuch bhi', 'bhai kya', 'chal hat', 'ded', 'bruh'],
    weak: ['bhai', 'bro', 'scene', 'kya', 'yaar'],
    emojis: ['\u{1F602}', '\u{1F923}', '\u{1F480}', '\u{1F92A}', '\u{1F643}', '\u{1F606}'],
    patterns: [
      { re: /(?:ha|he|hi|ja){3,}/, w: 1 },
      { re: /(?:\u{1F602}|\u{1F923}|\u{1F480}){2,}/u, w: 0.8 },
      { re: /\?!|!\?/, w: 0.4 },
    ],
  },
  wholesome: {
    strong: ['love you', 'love u', 'luv u', 'miss you', 'miss u', 'proud of', 'thank you', 'thanks', 'thank u', 'thanku', 'congrats', 'congratulations', 'happy birthday', 'hbd', 'take care', 'god bless', 'bless you', 'bestie', 'best friend', 'grateful', 'khayal rakhna', 'dhyan rakhna', 'pyaar', 'pyar', 'shukriya', 'badhai', 'mubarak', 'hugs', 'so sweet', 'love you guys', 'you guys are the best'],
    weak: ['love', 'miss', 'sweet', 'happy', 'blessed', 'cute'],
    emojis: ['\u{2764}\u{FE0F}', '\u{1F970}', '\u{1F917}', '\u{1FAF6}', '\u{1F495}', '\u{1F496}', '\u{1F60A}', '\u{1F64F}', '\u{1F979}', '\u{263A}\u{FE0F}', '\u{1F49B}', '\u{1F499}', '\u{1F49C}', '\u{1F90D}', '\u{1F497}'],
    patterns: [],
  },
  dry: {
    strong: ['hmm', 'okay', 'acha', 'achha', 'accha', 'theek hai', 'thik hai', 'noted', 'fine', 'k', 'kk', 'ok'],
    weak: ['haan', 'ha', 'ya', 'yeah', 'yep', 'nope', 'cool', 'sure', 'done', 'oh', 'hn', 'right', 'theek', 'thik'],
    emojis: ['\u{1F44D}', '\u{1F642}', '\u{1F610}', '\u{1F611}'],
    patterns: [
      {
        re: /^(?:ok+|okay+|k+|hm+|acha+|achha|accha|theek(?: hai)?|thik(?: hai)?|haan?|ha+|ya+|yeah|yep|nope|cool|fine|sure|done|noted|right|oh+|hn|nice|good|great|same|true|lol)[.!]?$/,
        w: 1.5,
      },
    ],
  },
  dramatic: {
    strong: ['why me', 'seriously', 'literally', 'worst', 'omg', 'oh my god', "i can't", 'i cant', 'dying', 'crying', 'mar gaya', 'mar gayi', 'mar jaunga', 'dil toot', 'betrayal', 'nafrat', 'kabhi nahi', 'how could', 'drama', 'hai ram', 'uff', 'ugh', 'never again', 'heartbroken', 'rona', 'ro raha', 'ro rahi'],
    weak: ['kyun', 'kyu', 'never', 'hate', 'whyy', 'sad'],
    emojis: ['\u{1F62D}', '\u{1F494}', '\u{1F629}', '\u{1F624}', '\u{1F631}', '\u{1F97A}', '\u{1F622}', '\u{1F62B}', '\u{1F644}'],
    patterns: [
      { re: /[!?]{3,}/, w: 0.8 },
      { re: /\.{3,}/, w: 0.4 },
      // Elongated vowels: "nooooo", "whyyyy", "yaaaar" (not "hmmmm", which is dry).
      { re: /([aeiouy])\1{3,}/, w: 0.6 },
    ],
  },
  flirty: {
    strong: ['babe', 'baby', 'jaan', 'jaanu', 'cutie', 'hottie', 'handsome', 'gorgeous', 'sexy', 'date', 'kiss', 'crush', 'miss me', 'shona', 'babu', 'sweetheart', 'darling', 'looking hot', 'single'],
    weak: ['hot', 'beautiful', 'wink', 'cute'],
    emojis: ['\u{1F618}', '\u{1F609}', '\u{1F60F}', '\u{1F60D}', '\u{1F48B}', '\u{1F975}', '\u{1F61C}', '\u{1F339}', '\u{1F498}', '\u{1F61A}'],
    patterns: [],
  },
  unhinged: {
    strong: ['wtf', 'kill', 'die', 'murder', 'psycho', 'insane', 'unhinged', 'bc', 'mc', 'bkl', 'bsdk', 'chutiya', 'maa ki', 'jail', 'maarunga', 'fuck', 'fucking', 'shit', 'chaos', '3am', '3 am', 'feral', 'crime', 'arson'],
    weak: ['crazy', 'damn', 'fight', 'maar'],
    emojis: ['\u{1F921}', '\u{1F52A}', '\u{1F608}', '\u{1F479}', '\u{1F92C}', '\u{1FAE0}', '\u{1F642}\u{200D}\u{2195}\u{FE0F}'],
    patterns: [
      { re: /\b[A-Z]{5,}\b/, w: 0.6, cased: true },
      { re: /!{4,}/, w: 0.5 },
    ],
  },
  nerdy: {
    strong: ['actually', 'technically', 'theory', 'research', 'paper', 'exam', 'study', 'code', 'coding', 'bug', 'deploy', 'server', 'algorithm', 'physics', 'chemistry', 'maths', 'math', 'science', 'fun fact', 'according to', 'statistically', 'hypothesis', 'assignment', 'lecture', 'syllabus', 'python', 'javascript', 'github', 'linux', 'chatgpt', 'dataset', 'quantum', 'wikipedia', 'formula'],
    weak: ['basically', 'data', 'fact', 'logic', 'study', 'book', 'learn'],
    emojis: ['\u{1F913}', '\u{1F4DA}', '\u{1F9E0}', '\u{1F4BB}', '\u{1F52C}', '\u{1F9EA}', '\u{1F4C8}'],
    patterns: [
      { re: /\d+(?:\.\d+)?\s?%/, w: 0.5 },
      { re: /\p{L}{13,}/u, w: 0.3 },
    ],
  },
  planner: {
    strong: ['plan', 'planning', 'schedule', 'book', 'booked', 'booking', 'confirm', 'confirmed', 'reservation', 'tickets', 'ticket', 'venue', 'pickup', 'pick up', 'split', 'bill', 'budget', 'itinerary', 'milte hain', 'milte', 'milenge', 'kitne baje', 'location', 'address', 'agenda', 'rsvp', 'deadline', 'remind', 'reminder', 'table', 'reach', 'cab', 'train', 'flight', 'sab aa rahe', 'final kar'],
    weak: ['kal', 'parso', 'tomorrow', 'tonight', 'weekend', 'saturday', 'sunday', 'friday', 'meet', 'kab', 'kahan', 'aaj'],
    emojis: ['\u{1F4C5}', '\u{1F5D3}\u{FE0F}', '\u{23F0}', '\u{1F4CD}', '\u{2705}', '\u{1F4DD}'],
    patterns: [
      { re: /\b\d{1,2}(?::\d{2})?\s?(?:am|pm|baje|bje)\b/, w: 1 },
      { re: /\b\d{1,2}(?:st|nd|rd|th)?\s?(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/, w: 0.6 },
    ],
  },
};
