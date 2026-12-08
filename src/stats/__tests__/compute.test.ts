import { describe, expect, it } from 'vitest';
import { computeStats } from '../index';
import { byName, chat, chatFromMessages, msg, series, type Row } from './helpers';

const NO_STOP = new Set<string>();
const MIN = 60_000;

describe('volume and rank', () => {
  const stats = computeStats(
    chat([
      { t: '2026-01-01 10:00', s: 'Asha', text: 'hello there friend' },
      { t: '2026-01-01 10:01', s: 'Bilal', text: 'yo' },
      { t: '2026-01-01 10:02', s: 'Asha', text: 'how are you 123' },
      { t: '2026-01-01 10:03', s: 'Asha', kind: 'media', media: 'photo' },
      { t: '2026-01-01 10:04', s: 'Chen', text: 'ok' },
      { t: '2026-01-01 10:05', s: 'Bilal', kind: 'deleted' },
    ]),
    { stopwords: NO_STOP, swears: [] },
  );

  it('counts all kinds for messages and text only for words', () => {
    const asha = byName(stats.members, 'Asha');
    expect(asha.messages).toBe(3);
    expect(asha.textMessages).toBe(2);
    expect(asha.words).toBe(6); // "123" is a pure number and dropped
    expect(asha.avgWords).toBe(3);
    expect(asha.share).toBe(0.5);
  });

  it('ranks by message count and sorts members by rank', () => {
    expect(stats.members.map((m) => [m.name, m.rank])).toEqual([
      ['Asha', 1],
      ['Bilal', 2],
      ['Chen', 3],
    ]);
    expect(stats.group.leaderboard.map((l) => l.memberId)).toEqual(['Asha', 'Bilal', 'Chen']);
  });

  it('fills group totals', () => {
    expect(stats.group.totals).toMatchObject({
      messages: 6,
      textMessages: 4,
      words: 8,
      members: 3,
      media: 1,
      mediaByType: { photo: 1 },
      deleted: 1,
    });
    expect(stats.group.avgWords).toBe(2);
  });

  it('breaks rank ties alphabetically', () => {
    const s = computeStats(
      chat([
        { t: '2026-01-01 10:00', s: 'Zed' },
        { t: '2026-01-01 10:01', s: 'amy' },
        { t: '2026-01-01 10:02', s: 'Zed' },
        { t: '2026-01-01 10:03', s: 'amy' },
      ]),
    );
    expect(s.members.map((m) => m.name)).toEqual(['amy', 'Zed']);
  });
});

describe('night texting (00:00:00-04:59:59)', () => {
  it('includes 00:00 and 04:59:59, excludes 05:00 and 23:59:59', () => {
    const s = computeStats(
      chat([
        { t: '2026-01-02 00:00:00', s: 'Asha' },
        { t: '2026-01-03 04:59:59', s: 'Asha' },
        { t: '2026-01-04 05:00:00', s: 'Asha' },
        { t: '2026-01-05 23:59:59', s: 'Asha' },
      ]),
    );
    const asha = s.members[0]!;
    expect(asha.night).toEqual({ count: 2, share: 0.5 });
    expect(asha.activity.hours[0]).toBe(1);
    expect(asha.activity.hours[4]).toBe(1);
    expect(asha.activity.hours[5]).toBe(1);
    expect(asha.activity.hours[23]).toBe(1);
  });
});

describe('starters and killers (silence >= 6h)', () => {
  it('uses the 6h boundary: 5:59:59 is not silence, 6:00:00 is', () => {
    const s = computeStats(
      chat([
        { t: '2026-01-01 10:00:00', s: 'Asha' }, // first message: starter
        { t: '2026-01-01 15:59:59', s: 'Bilal' }, // gap 5:59:59
        { t: '2026-01-01 21:59:59', s: 'Asha' }, // gap 6:00:00 -> Asha starts, Bilal killed it
        { t: '2026-01-01 22:00:00', s: 'Bilal' }, // last message: not a killer
      ]),
    );
    const asha = byName(s.members, 'Asha');
    const bilal = byName(s.members, 'Bilal');
    expect([asha.starters, asha.killers]).toEqual([2, 0]);
    expect([bilal.starters, bilal.killers]).toEqual([0, 1]);
  });

  it('a lone sender can kill and restart their own conversation', () => {
    const s = computeStats(
      chat([
        { t: '2026-01-01 10:00', s: 'Asha' },
        { t: '2026-01-01 17:00', s: 'Asha' },
      ]),
    );
    expect(s.members[0]).toMatchObject({ starters: 2, killers: 1 });
  });

  it('the only message is a starter and not a killer', () => {
    const s = computeStats(chat([{ t: '2026-01-01 10:00', s: 'Asha' }]));
    expect(s.members[0]).toMatchObject({ starters: 1, killers: 0 });
  });
});

describe('reply time', () => {
  const s = computeStats(
    chat([
      { t: '2026-01-01 10:00:00', s: 'Asha' },
      { t: '2026-01-01 10:02:00', s: 'Bilal' }, // Bilal 2m
      { t: '2026-01-01 10:03:00', s: 'Bilal' }, // same sender: no sample
      { t: '2026-01-01 10:10:00', s: 'Asha' }, // Asha 7m
      { t: '2026-01-01 16:10:01', s: 'Bilal' }, // 6h00m01s: ignored
      { t: '2026-01-01 22:10:01', s: 'Asha' }, // exactly 6h: counted
      { t: '2026-01-01 22:11:01', s: 'Bilal' }, // Bilal 1m
      { t: '2026-01-01 22:12:01', s: 'Asha' }, // Asha 1m
      { t: '2026-01-01 22:20:01', s: 'Bilal' }, // Bilal 8m
    ]),
  );

  it('records gaps after another sender, includes exactly 6h, ignores > 6h', () => {
    const asha = byName(s.members, 'Asha');
    const bilal = byName(s.members, 'Bilal');
    expect(asha.reply).toEqual({ medianMs: 7 * MIN, samples: 3 }); // 7m, 6h, 1m
    expect(bilal.reply).toEqual({ medianMs: 2 * MIN, samples: 3 }); // 2m, 1m, 8m
  });

  it('averages the middle pair for an even number of samples, null without samples', () => {
    const t = computeStats(
      chat([
        { t: '2026-01-01 10:00', s: 'Asha' },
        { t: '2026-01-01 10:01', s: 'Bilal' },
        { t: '2026-01-01 10:04', s: 'Asha' },
        { t: '2026-01-01 10:07', s: 'Bilal' },
        { t: '2026-01-01 10:08', s: 'Chen' },
      ]),
    );
    expect(byName(t.members, 'Bilal').reply).toEqual({ medianMs: 2 * MIN, samples: 2 }); // 1m, 3m
    const solo = computeStats(chat([{ t: '2026-01-01 10:00', s: 'Asha' }]));
    expect(solo.members[0]!.reply).toEqual({ medianMs: null, samples: 0 });
  });
});

describe('spam bursts (5+ in a row, broken by silence)', () => {
  const run = (rows: Row[]) => computeStats(chat(rows)).members.find((m) => m.name === 'Asha')!.bursts;

  it('4 in a row is not a burst, 5 is', () => {
    expect(run(series('Asha', '2026-01-01 10:00', 4))).toEqual({ count: 0, longest: 0 });
    expect(run(series('Asha', '2026-01-01 10:00', 5))).toEqual({ count: 1, longest: 5 });
  });

  it('counts separate runs and the longest', () => {
    const rows = [
      ...series('Asha', '2026-01-01 10:00', 5),
      { t: '2026-01-01 10:10', s: 'Bilal' },
      ...series('Asha', '2026-01-01 10:20', 7),
    ];
    expect(run(rows)).toEqual({ count: 2, longest: 7 });
  });

  it('a run broken by 6h of silence is two runs', () => {
    const rows = [...series('Asha', '2026-01-01 10:00', 3), ...series('Asha', '2026-01-01 16:02', 2)];
    expect(run(rows)).toEqual({ count: 0, longest: 0 });
    const almost = [...series('Asha', '2026-01-01 10:00', 3), ...series('Asha', '2026-01-01 16:01:59', 2)];
    expect(run(almost)).toEqual({ count: 1, longest: 5 }); // last gap 5:59:59
  });
});

describe('activity and streaks', () => {
  it('finds the streak across a month boundary', () => {
    const days = ['2026-01-30', '2026-01-31', '2026-02-01', '2026-02-02', '2026-02-10', '2026-02-11'];
    const s = computeStats(chat(days.map((d) => ({ t: `${d} 12:00`, s: 'Asha' }))));
    const asha = s.members[0]!;
    expect(asha.streak).toEqual({ days: 4, start: '2026-01-30', end: '2026-02-02' });
    expect(asha.activity.activeDays).toBe(6);
  });

  it('keeps the earliest streak on ties', () => {
    const days = ['2026-01-01', '2026-01-02', '2026-01-05', '2026-01-06'];
    const s = computeStats(chat(days.map((d) => ({ t: `${d} 12:00`, s: 'Asha' }))));
    expect(s.members[0]!.streak).toEqual({ days: 2, start: '2026-01-01', end: '2026-01-02' });
  });

  it('group streak counts anyone; member streaks only their own days', () => {
    const s = computeStats(
      chat([
        { t: '2026-01-01 12:00', s: 'Asha' },
        { t: '2026-01-02 12:00', s: 'Bilal' },
        { t: '2026-01-03 12:00', s: 'Asha' },
      ]),
    );
    expect(s.group.streak).toEqual({ days: 3, start: '2026-01-01', end: '2026-01-03' });
    expect(byName(s.members, 'Asha').streak.days).toBe(1);
  });

  it('breaks bucket ties to the lowest index and day ties to the earliest date', () => {
    const s = computeStats(
      chat([
        { t: '2026-01-03 09:00', s: 'Asha' }, // Saturday
        { t: '2026-01-03 14:00', s: 'Asha' },
        { t: '2026-01-04 09:30', s: 'Asha' }, // Sunday
        { t: '2026-01-04 14:30', s: 'Asha' },
        { t: '2026-03-10 20:00', s: 'Asha' },
        { t: '2026-03-11 21:00', s: 'Asha' },
      ]),
    );
    const a = s.group.activity;
    expect(a.weekdays[6]).toBe(2);
    expect(a.weekdays[0]).toBe(2);
    expect(a.busiestWeekday).toBe(0); // Sunday (0) vs Saturday (6): lowest index
    expect(a.busiestHour).toBe(9); // 9 and 14 tie
    expect(a.months[0]).toBe(4);
    expect(a.months[2]).toBe(2);
    expect(a.busiestMonth).toBe(0);
    expect(a.busiestDay).toEqual({ date: '2026-01-03', count: 2 });
    expect(a.activeDays).toBe(4);
  });

  it('picks the busiest day by count', () => {
    const s = computeStats(
      chat([
        { t: '2026-01-03 09:00', s: 'Asha' },
        { t: '2026-01-07 09:00', s: 'Asha' },
        { t: '2026-01-07 10:00', s: 'Bilal' },
        { t: '2026-01-08 10:00', s: 'Bilal' },
      ]),
    );
    expect(s.group.activity.busiestDay).toEqual({ date: '2026-01-07', count: 2 });
  });
});

describe('words, emojis, swears, laughter', () => {
  it('top words drop stopwords and 1-char tokens but word count keeps them', () => {
    const s = computeStats(
      chat([
        { t: '2026-01-01 10:00', s: 'Asha', text: 'pizza pizza the pizza' },
        { t: '2026-01-01 10:01', s: 'Asha', text: 'burger hai Pizza' },
        { t: '2026-01-01 10:02', s: 'Asha', text: 'a b c' },
        { t: '2026-01-01 10:03', s: 'Bilal', text: 'burger burger' },
      ]),
      { stopwords: new Set(['the', 'HAI']), swears: [] },
    );
    const asha = byName(s.members, 'Asha');
    expect(asha.words).toBe(10);
    expect(asha.topWords).toEqual([
      { value: 'pizza', count: 4 },
      { value: 'burger', count: 1 },
    ]);
    expect(s.group.topWords).toEqual([
      { value: 'pizza', count: 4 },
      { value: 'burger', count: 3 },
    ]);
  });

  it('ties in top lists are alphabetical and lists cap at 5', () => {
    const s = computeStats(chat([{ t: '2026-01-01 10:00', s: 'Asha', text: 'gg ff ee dd cc bb aa' }]), {
      stopwords: NO_STOP,
    });
    expect(s.members[0]!.topWords.map((w) => w.value)).toEqual(['aa', 'bb', 'cc', 'dd', 'ee']);
  });

  it('Devanagari and Hinglish words count correctly', () => {
    const s = computeStats(
      chat([
        { t: '2026-01-01 10:00', s: 'Asha', text: 'क्या हाल है भाई' },
        { t: '2026-01-01 10:01', s: 'Asha', text: 'bhai kya scene hai, भाई' },
      ]),
      { stopwords: new Set(['है', 'hai', 'kya']) },
    );
    const asha = s.members[0]!;
    expect(asha.words).toBe(9);
    expect(asha.topWords[0]).toEqual({ value: 'भाई', count: 2 });
  });

  it('counts emoji graphemes with normalised identity', () => {
    const s = computeStats(
      chat([
        { t: '2026-01-01 10:00', s: 'Asha', text: '👍🏽 nice 👍 🇮🇳' },
        { t: '2026-01-01 10:01', s: 'Asha', text: '👨‍👩‍👧‍👦👍🏻' },
      ]),
    );
    const asha = s.members[0]!;
    expect(asha.emojis).toBe(5);
    expect(asha.topEmojis).toEqual([
      { value: '👍', count: 3 },
      { value: '🇮🇳', count: 1 },
      { value: '👨‍👩‍👧‍👦', count: 1 },
    ]);
    expect(asha.style.emojiRate).toBe(2.5);
    expect(s.group.totals.emojis).toBe(5);
  });

  it('matches swears by prefix or whole token, per token', () => {
    const s = computeStats(chat([{ t: '2026-01-01 10:00', s: 'Asha', text: 'fucking bc abc bcd FUCK bc' }]), {
      swears: ['fuck*', 'bc'],
    });
    expect(s.members[0]!.swears).toEqual({
      count: 4,
      top: [
        { value: 'bc', count: 2 },
        { value: 'fuck', count: 1 },
        { value: 'fucking', count: 1 },
      ],
    });
    expect(s.group.totals.swears).toBe(4);
    expect(s.group.awards.swearer).toEqual({ memberId: 'Asha', name: 'Asha', value: 4 });
  });

  it('opts.swears overrides the default list', () => {
    const s = computeStats(chat([{ t: '2026-01-01 10:00', s: 'Asha', text: 'fuck shit bc mc' }]), { swears: [] });
    expect(s.members[0]!.swears.count).toBe(0);
    expect(s.group.awards.swearer).toBeNull();
  });

  it('counts laughter tokens and laugh emojis, each occurrence', () => {
    const s = computeStats(
      chat([
        { t: '2026-01-01 10:00', s: 'Asha', text: 'lol lmaooo hahaha hehe ha he' },
        { t: '2026-01-01 10:01', s: 'Asha', text: '😂😂🤣💀 ok' },
      ]),
    );
    const asha = s.members[0]!;
    expect(asha.laughs).toBe(8);
    expect(asha.style.laughRate).toBe(4);
  });
});

describe('media, links, deleted, edited', () => {
  it('counts totals and only parser-identified media subtypes', () => {
    const s = computeStats(
      chat([
        { t: '2026-01-01 10:00', s: 'Asha', kind: 'media', media: 'photo' },
        { t: '2026-01-01 10:01', s: 'Asha', kind: 'media', media: 'sticker' },
        { t: '2026-01-01 10:02', s: 'Asha', kind: 'media', media: 'unknown' },
        { t: '2026-01-01 10:03', s: 'Asha', kind: 'media' },
        { t: '2026-01-01 10:04', s: 'Asha', text: 'see https://a.com and https://b.com', links: 2 },
        { t: '2026-01-01 10:05', s: 'Asha', text: 'typo fixed', edited: true },
        { t: '2026-01-01 10:06', s: 'Asha', kind: 'deleted' },
      ]),
      { stopwords: NO_STOP },
    );
    const asha = s.members[0]!;
    expect(asha.media).toEqual({ total: 4, byType: { photo: 1, sticker: 1 } });
    expect([asha.links, asha.deleted, asha.edited]).toEqual([2, 1, 1]);
    expect(asha.topWords.map((w) => w.value).sort()).toEqual(['and', 'fixed', 'see', 'typo']);
    expect(asha.firstMessage).toEqual({ ts: Date.UTC(2026, 0, 1, 10, 0), text: '', kind: 'media' });
    expect(s.group.totals).toMatchObject({ media: 4, mediaByType: { photo: 1, sticker: 1 }, links: 2, deleted: 1, edited: 1 });
  });
});

describe('style vector', () => {
  it('computes rates per text message on URL-stripped text', () => {
    const s = computeStats(
      chat([
        { t: '2026-01-01 10:00', s: 'Asha', text: 'HELLO?' },
        { t: '2026-01-01 10:01', s: 'Asha', text: 'ok!' },
        { t: '2026-01-01 10:02', s: 'Asha', text: 'https://x.com/?a=b!' },
        { t: '2026-01-01 10:03', s: 'Asha', kind: 'media' },
      ]),
    );
    const st = s.members[0]!.style;
    expect(st.capsRatio).toBeCloseTo(5 / 7);
    expect(st.punctuationRate).toBeCloseTo(2 / 3);
    expect(st.questionRate).toBeCloseTo(1 / 3);
    expect(st.avgChars).toBeCloseTo((6 + 3 + 1) / 3); // the link leaves one separator space
  });
});

describe('mentions', () => {
  const s = computeStats(
    chat(
      [
        { t: '2026-01-01 10:00', s: 'Rohit', text: '@Asha you there?' },
        { t: '2026-01-01 10:01', s: 'Asha Sharma', text: '@919876543210 call me' },
        { t: '2026-01-01 10:02', s: 'Rohit', text: '@Rohit talking to myself' },
        { t: '2026-01-01 10:03', s: 'Rohit', text: 'mail asha@gmail.com' },
        { t: '2026-01-01 10:04', s: '+91 98765 43210', text: '@\u{2068}Asha Sharma\u{2069} and @\u{2068}Rohit\u{2069}' },
        { t: '2026-01-01 10:05', s: 'Rohit', text: '@asha again' },
        { t: '2026-01-01 10:06', s: 'Asha Sharma', text: '@911234567890 who is this' },
      ],
      { senders: { '+91 98765 43210': { displayName: '+91 98•••••210', isPhoneNumber: true } } },
    ),
    { stopwords: NO_STOP },
  );

  it('resolves by name prefix, first name, isolates and phone digits; ignores self and e-mails', () => {
    const rohit = byName(s.members, 'Rohit');
    const asha = byName(s.members, 'Asha Sharma');
    const phone = byName(s.members, '+91 98•••••210');
    expect(rohit.mentions).toEqual({ made: 2, received: 1, topTarget: { value: 'Asha Sharma', count: 2 } });
    expect(asha.mentions).toEqual({ made: 2, received: 3, topTarget: { value: '+91 98765 43210', count: 1 } });
    // tie between Asha Sharma and Rohit -> alphabetical
    expect(phone.mentions).toEqual({ made: 2, received: 1, topTarget: { value: 'Asha Sharma', count: 1 } });
  });

  it('keeps mention text out of words', () => {
    const rohit = byName(s.members, 'Rohit');
    expect(rohit.topWords.map((w) => w.value)).not.toContain('asha');
    expect(rohit.topWords.map((w) => w.value)).not.toContain('gmail');
  });

  it('tagger award: ties -> more messages', () => {
    expect(s.group.awards.tagger).toEqual({ memberId: 'Rohit', name: 'Rohit', value: 2 });
  });
});

describe('reply pairs and top duo', () => {
  it('repliesMostTo and top duo from transitions', () => {
    const order = ['Asha', 'Bilal', 'Asha', 'Bilal', 'Chen', 'Asha', 'Chen'];
    const s = computeStats(chat(order.map((p, i) => ({ t: `2026-01-01 10:0${i}`, s: p }))));
    expect(byName(s.members, 'Bilal').repliesMostTo).toEqual({ value: 'Asha', count: 2 });
    expect(byName(s.members, 'Asha').repliesMostTo).toEqual({ value: 'Bilal', count: 1 }); // tie Bilal/Chen
    expect(byName(s.members, 'Chen').repliesMostTo).toEqual({ value: 'Asha', count: 1 }); // tie Asha/Bilal
    expect(s.group.topDuo).toEqual({ a: 'Asha', b: 'Bilal', aName: 'Asha', bName: 'Bilal', score: 3 });
  });

  it('ignores transitions over 6h and breaks duo ties alphabetically', () => {
    const s = computeStats(
      chat([
        { t: '2026-01-01 10:00', s: 'Dev' },
        { t: '2026-01-01 10:01', s: 'Chen' },
        { t: '2026-01-01 16:02', s: 'Bilal' }, // > 6h after Chen: no transition
        { t: '2026-01-01 16:03', s: 'Asha' },
      ]),
    );
    expect(s.group.topDuo).toMatchObject({ a: 'Asha', b: 'Bilal', score: 1 });
    expect(byName(s.members, 'Bilal').repliesMostTo).toBeNull();
  });

  it('mentions add to the duo score', () => {
    const s = computeStats(
      chat([
        { t: '2026-01-01 10:00', s: 'Asha' },
        { t: '2026-01-01 10:01', s: 'Bilal' }, // Asha-Bilal 1
        { t: '2026-01-01 20:00', s: 'Chen', text: '@Dev @Dev' }, // Chen-Dev 2 (mentions)
        { t: '2026-01-02 09:00', s: 'Dev' },
      ]),
    );
    expect(s.group.topDuo).toMatchObject({ a: 'Chen', b: 'Dev', score: 2 });
  });

  it('no pairs -> null', () => {
    expect(computeStats(chat([{ t: '2026-01-01 10:00', s: 'Asha' }])).group.topDuo).toBeNull();
  });
});

describe('awards', () => {
  it('nightOwl needs 50 messages', () => {
    const rows: Row[] = [
      ...series('Asha', '2026-01-02 01:00', 10),
      ...series('Asha', '2026-01-02 12:00', 40),
      ...series('Bilal', '2026-01-03 01:00', 10),
    ];
    const s = computeStats(chat(rows));
    expect(s.group.awards.nightOwl).toEqual({ memberId: 'Asha', name: 'Asha', value: 0.2 });
  });

  it('ties -> more messages, then alphabetical; zero -> null', () => {
    const rows: Row[] = [
      ...series('Bilal', '2026-01-02 10:00', 5),
      ...series('Asha', '2026-01-02 11:00', 6),
      ...series('Chen', '2026-01-02 12:00', 5),
    ];
    const s = computeStats(chat(rows));
    expect(s.group.awards.spammer).toMatchObject({ memberId: 'Asha', value: 1 }); // more messages
    const t = computeStats(chat([...series('Bilal', '2026-01-02 10:00', 5), ...series('Asha', '2026-01-02 11:00', 5)]));
    expect(t.group.awards.spammer).toMatchObject({ memberId: 'Asha', value: 1 }); // alphabetical
    expect(t.group.awards.laugher).toBeNull();
    expect(t.group.awards.mediaDealer).toBeNull();
  });

  it('fastest / slowest reply need 10 samples', () => {
    const rows: Row[] = [];
    let tMin = 0;
    for (let i = 0; i < 12; i++) {
      tMin += 2; // Asha replies after 2m
      rows.push({ t: `2026-01-05 ${String(10 + Math.floor(tMin / 60)).padStart(2, '0')}:${String(tMin % 60).padStart(2, '0')}`, s: 'Asha' });
      tMin += 1; // Bilal replies after 1m
      rows.push({ t: `2026-01-05 ${String(10 + Math.floor(tMin / 60)).padStart(2, '0')}:${String(tMin % 60).padStart(2, '0')}`, s: 'Bilal' });
    }
    rows.push({ t: '2026-01-05 11:00', s: 'Chen' }); // Chen: 1 sample, never qualifies
    const s = computeStats(chat(rows));
    expect(byName(s.members, 'Asha').reply.samples).toBe(11);
    expect(s.group.awards.fastestReply).toMatchObject({ memberId: 'Bilal', value: MIN });
    expect(s.group.awards.slowestReply).toMatchObject({ memberId: 'Asha', value: 2 * MIN });

    const one = computeStats(chat(rows.slice(0, 12)));
    expect(one.group.awards.fastestReply).toBeNull(); // nobody has 10 samples
    expect(one.group.awards.slowestReply).toBeNull();
  });

  it('starter and killer awards use counts', () => {
    const s = computeStats(
      chat([
        { t: '2026-01-01 10:00', s: 'Asha' },
        { t: '2026-01-01 10:01', s: 'Bilal' },
        { t: '2026-01-01 20:00', s: 'Asha' },
        { t: '2026-01-01 20:01', s: 'Bilal' },
      ]),
    );
    expect(s.group.awards.starter).toMatchObject({ memberId: 'Asha', value: 2 });
    expect(s.group.awards.killer).toMatchObject({ memberId: 'Bilal', value: 1 });
  });
});

describe('edge cases', () => {
  it('empty chat', () => {
    const s = computeStats(chat([], { systemEvents: 2 }));
    expect(s.members).toEqual([]);
    expect(s.group.totals.messages).toBe(0);
    expect(s.group.totals.systemEvents).toBe(2);
    expect(s.group.activity.busiestDay).toBeNull();
    expect(s.group.activity.busiestHour).toBe(0);
    expect(s.group.streak).toEqual({ days: 0, start: null, end: null });
    expect(Object.values(s.group.awards).every((a) => a === null)).toBe(true);
    expect(s.group.topDuo).toBeNull();
    expect(s.titles).toEqual({});
    expect(s.eligibleMemberIds).toEqual([]);
  });

  it('unsorted input gives the same result as sorted input', () => {
    const rows: Row[] = [
      { t: '2026-01-01 10:00', s: 'Asha', text: 'a' },
      { t: '2026-01-01 10:05', s: 'Bilal', text: 'b' },
      { t: '2026-01-01 18:00', s: 'Asha', text: 'c' },
    ];
    const sorted = computeStats(chat(rows));
    const shuffled = computeStats(chatFromMessages([rows[2]!, rows[0]!, rows[1]!].map(msg)));
    expect(shuffled.members).toEqual(sorted.members);
    expect(shuffled.group).toEqual(sorted.group);
  });

  it('senders missing from chat.senders fall back to their id as name', () => {
    const c = chat([{ t: '2026-01-01 10:00', s: 'Asha' }]);
    c.senders = [];
    expect(computeStats(c).members[0]!.name).toBe('Asha');
  });

  it('uses UTC getters for the floating time convention', () => {
    const s = computeStats(chat([{ t: '2026-12-31 23:30', s: 'Asha' }]));
    const a = s.members[0]!.activity;
    expect(a.hours[23]).toBe(1);
    expect(a.months[11]).toBe(1);
    expect(a.weekdays[4]).toBe(1); // 2026-12-31 is a Thursday
    expect(a.busiestDay?.date).toBe('2026-12-31');
  });
});

describe('titles inside computeStats', () => {
  it('gives every member a title; under 50 messages is a ghost', () => {
    const rows: Row[] = [
      ...series('Asha', '2026-01-02 10:00', 80, 3),
      ...series('Bilal', '2026-01-03 10:00', 50, 3),
      ...series('Chen', '2026-01-04 10:00', 49, 3),
    ];
    const s = computeStats(chat(rows, { title: 'Goa Trip' }));
    expect(s.eligibleMemberIds).toEqual(['Asha', 'Bilal']);
    expect(Object.keys(s.titles).sort()).toEqual(['Asha', 'Bilal', 'Chen']);
    expect(s.titles['Chen']).toMatchObject({ titleId: 'ghost', z: 0 });
    expect(s.titles['Asha']!.titleId).toBe('unemployed');
    expect(s.titles['Asha']!.vars).toMatchObject({ name: 'Asha', rank: '1', total: '80', n: '80', group: 'Goa Trip' });
  });
});

describe('spam inside one message', () => {
  const laugh = String.fromCodePoint(0x1f602);
  const stats = computeStats(
    chat([
      { t: '2026-01-01 10:00', s: 'Asha', text: laugh.repeat(31) },
      { t: '2026-01-01 10:01', s: 'Asha', text: laugh.repeat(30) },
      { t: '2026-01-01 10:02', s: 'Bilal', text: Array(40).fill('spam').join(' ') + ' hello' },
    ]),
    { stopwords: NO_STOP, swears: [] },
  );

  it('counts an emoji repeated more than 30 times in a message once', () => {
    const asha = byName(stats.members, 'Asha');
    expect(asha.emojis).toBe(31); // 1 + 30
    expect(asha.laughs).toBe(31);
  });

  it('counts a word repeated more than 30 times in a message once', () => {
    const bilal = byName(stats.members, 'Bilal');
    expect(bilal.words).toBe(2);
    expect(bilal.topWords.find((w) => w.value === 'spam')?.count).toBe(1);
  });
});
