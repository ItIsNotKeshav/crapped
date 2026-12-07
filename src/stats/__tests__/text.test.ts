import { afterEach, describe, expect, it } from 'vitest';
import {
  __setSegmenterDisabled,
  buildSwearMatcher,
  createEmojiExtractor,
  extractEmojis,
  isLaughToken,
  mentionKey,
  stripMentions,
  stripUrls,
  styleCounts,
  tokenize,
} from '../text';
import { createMentionResolver, phoneDigitsOf } from '../mentions';

describe('tokenize', () => {
  it('lowercases, keeps inner apostrophes, drops pure numbers', () => {
    expect(tokenize("Don't STOP me now 2026 at 9pm 'quoted'")).toEqual([
      "don't",
      'stop',
      'me',
      'now',
      'at',
      '9pm',
      'quoted',
    ]);
  });

  it('folds curly apostrophes so don’t == don\'t', () => {
    expect(tokenize('don’t')).toEqual(["don't"]);
  });

  it('keeps Devanagari words whole (matras, virama, anusvara)', () => {
    expect(tokenize('नमस्ते दोस्तों, क्या हाल है? १२३')).toEqual(['नमस्ते', 'दोस्तों', 'क्या', 'हाल', 'है']);
  });

  it('handles Hinglish mixed with emoji and punctuation', () => {
    expect(tokenize('yaar kya scene hai😂😂... bhai!!')).toEqual(['yaar', 'kya', 'scene', 'hai', 'bhai']);
  });

  it('strips URLs and mentions before tokenising', () => {
    expect(tokenize('see https://example.com/a?b=c and youtu.be/xyz @Rohit ok')).toEqual(['see', 'and', 'ok']);
    expect(tokenize('mail me at asha.s@gmail.com')).toEqual(['mail', 'me', 'at']);
  });
});

describe('stripUrls', () => {
  it('removes scheme, www and bare-domain links but keeps abbreviations', () => {
    expect(stripUrls('go www.site.org now').trim().split(/\s+/)).toEqual(['go', 'now']);
    expect(stripUrls('e.g. this')).toBe('e.g. this');
  });
});

describe('mentions', () => {
  it('extracts mention keys (plain, phone, isolate) and ignores e-mails and short numbers', () => {
    const keys: string[] = [];
    const out = stripMentions('hey @Asha, @919876543210 and @\u{2068}Rohit Kumar\u{2069} x@y.com @5pm', (k) => keys.push(k));
    // '@5pm' yields a raw key but never resolves to a member, so it is never counted
    expect(keys).toEqual(['n:asha', 'p:919876543210', 'i:rohit kumar', 'n:5pm']);
    expect(out).not.toContain('@Asha');
    expect(mentionKey('2026', false)).toBeNull();
  });

  it('resolves by exact name, first name, prefix and phone digits', () => {
    const resolve = createMentionResolver([
      { index: 0, id: 'Asha Sharma', name: 'Asha Sharma', phoneDigits: null },
      { index: 1, id: 'Rohit', name: 'Rohit', phoneDigits: null },
      { index: 2, id: '+91 98765 43210', name: '+91 98•••••210', phoneDigits: phoneDigitsOf('+91 98765 43210', '+91 98•••••210', true) },
      { index: 3, id: 'Raj Kumar', name: 'Raj Kumar', phoneDigits: null },
      { index: 4, id: 'Rajesh', name: 'Rajesh', phoneDigits: null },
    ]);
    expect(resolve('n:asha')).toBe(0); // first name
    expect(resolve('i:asha sharma')).toBe(0); // exact
    expect(resolve('n:roh')).toBe(1); // prefix
    expect(resolve('p:919876543210')).toBe(2); // phone, same digits
    expect(resolve('p:9876543210')).toBe(2); // phone, suffix match without country code
    expect(resolve('p:911111111111')).toBe(-1); // tag of a non-member: still a mention
    expect(resolve('n:raj')).toBe(3); // first-name match beats the ambiguous prefix (Raj Kumar / Rajesh)
    expect(resolve('n:ra')).toBeNull(); // ambiguous prefix
    expect(resolve('n:home')).toBeNull(); // "@home" is not a tag
    expect(resolve('i:someone who left')).toBe(-1);
    expect(resolve("n:asha's")).toBe(0);
  });
});

describe('emojis (grapheme-aware)', () => {
  afterEach(() => __setSegmenterDisabled(false));

  const cases = (label: string) => {
    it(`${label}: ZWJ family is one emoji`, () => {
      expect(extractEmojis('👨‍👩‍👧‍👦')).toEqual(['👨‍👩‍👧‍👦']);
    });
    it(`${label}: flags are one emoji each`, () => {
      expect(extractEmojis('🇮🇳🇺🇸 go')).toEqual(['🇮🇳', '🇺🇸']);
    });
    it(`${label}: skin tones and FE0F are stripped for identity`, () => {
      expect(extractEmojis('👍🏽👍🏻👍 ❤️❤')).toEqual(['👍', '👍', '👍', '❤', '❤']);
    });
    it(`${label}: skin tones inside ZWJ sequences`, () => {
      expect(extractEmojis('🧑🏽‍🤝‍🧑🏻')).toEqual(['🧑‍🤝‍🧑']);
    });
    it(`${label}: no emoji in plain text`, () => {
      expect(extractEmojis('hello 123 नमस्ते')).toEqual([]);
    });
  };
  cases('Intl.Segmenter');

  it('run-based extractor (engine fast path) matches whole-message segmentation', () => {
    const samples = [
      '👨‍👩‍👧‍👦 family and 🇮🇳🇺🇸 flags',
      'ok 👍🏽👍🏻👍 ❤️❤ done',
      '🧑🏽‍🤝‍🧑🏻 text 😂😂😂',
      'नमस्ते 🙏🏼 भाई 🔥',
      'keycap 1️⃣ and © and ™',
      '🏴󠁧󠁢󠁥󠁮󠁧󠁿 tag flag, 🇮 lone indicator',
      'no emoji here',
      'a\u{200D}😂 joined to a letter',
    ];
    const extract = createEmojiExtractor();
    for (const s of samples) {
      const fast: string[] = [];
      extract(s, (e) => fast.push(e));
      expect(fast, s).toEqual(extractEmojis(s));
      // second call hits the cache
      const again: string[] = [];
      extract(s, (e) => again.push(e));
      expect(again, s).toEqual(fast);
    }
  });
  describe('regex fallback', () => {
    it('is used when Intl.Segmenter is unavailable', () => {
      __setSegmenterDisabled(true);
      expect(extractEmojis('👨‍👩‍👧‍👦 🇮🇳 👍🏽😂😂')).toEqual(['👨‍👩‍👧‍👦', '🇮🇳', '👍', '😂', '😂']);
    });
  });
});

describe('laughter tokens', () => {
  it('matches lol/lmao/haha/hehe variants and nothing else', () => {
    for (const t of ['lol', 'lool', 'lolll', 'lolol', 'lmao', 'lmaooo', 'lmfao', 'rofl', 'haha', 'hahaha', 'hahah', 'ahaha', 'hehe', 'hehehe']) {
      expect(isLaughToken(t), t).toBe(true);
    }
    for (const t of ['lo', 'ha', 'aha', 'he', 'hello', 'lollipop', 'hah', 'hehh']) {
      expect(isLaughToken(t), t).toBe(false);
    }
  });
});

describe('swear matcher', () => {
  const isSwear = buildSwearMatcher(['fuck*', 'bc', 'Shit*', 'two words', '*', '  ']);
  it('prefix entries match the stem and any extension', () => {
    expect(isSwear('fuck')).toBe(true);
    expect(isSwear('fucking')).toBe(true);
    expect(isSwear('shitty')).toBe(true);
    expect(isSwear('afuck')).toBe(false);
  });
  it('plain entries match whole tokens only', () => {
    expect(isSwear('bc')).toBe(true);
    expect(isSwear('bcd')).toBe(false);
    expect(isSwear('abc')).toBe(false);
  });
  it('ignores multi-word and wildcard-only entries', () => {
    expect(isSwear('two')).toBe(false);
    expect(isSwear('anything')).toBe(false);
  });
});

describe('styleCounts', () => {
  it('counts code points, caps, ! and ?', () => {
    expect(styleCounts('OK ok?! 😂')).toEqual({ chars: 9, upper: 2, letters: 4, punct: 2, hasQuestion: true });
    expect(styleCounts('क्या')).toMatchObject({ letters: 2, upper: 0 }); // matras/virama are marks, not letters
  });
});
