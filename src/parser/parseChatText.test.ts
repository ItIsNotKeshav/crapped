import { describe, expect, it } from 'vitest';
import type { Message, SystemEventType } from '../types';
import { ParseError, parseChatText } from './index';
import * as A from './__fixtures__/android';
import * as I from './__fixtures__/iphone';
import { BOM, LRM, NBSP, NNBSP, PHONE, PHONE_MASKED, PHONE_RAW } from './__fixtures__/chars';

const utc = (y: number, mo: number, d: number, h = 0, mi = 0, s = 0) => Date.UTC(y, mo - 1, d, h, mi, s);
const pick = (m: Message) => ({ sender: m.sender, kind: m.kind, text: m.text });

describe('Android format', () => {
  const raw = parseChatText(A.ANDROID_GROUP_12H_DMY);

  it('detects platform and DD/MM order', () => {
    expect(raw.platform).toBe('android');
    expect(raw.dateOrder).toBe('DMY');
    expect(raw.ambiguousDateOrder).toBe(false);
    expect(raw.years).toEqual([2026]);
  });

  it('parses 12h times with U+202F before am/pm, including 12:xx am = 00:xx', () => {
    expect(raw.messages.map((m) => m.ts)).toEqual([
      utc(2026, 1, 1, 0, 5),
      utc(2026, 1, 2, 21, 15),
      utc(2026, 1, 13, 8, 31),
      utc(2026, 2, 14, 12, 30),
      utc(2026, 2, 14, 12, 45),
      utc(2026, 2, 15, 18, 0),
      utc(2026, 3, 23, 16, 20),
      utc(2026, 3, 27, 12, 15),
    ]);
  });

  it('separates messages from system lines', () => {
    expect(raw.messages.map(pick)).toEqual([
      { sender: 'Aarav Mehta', kind: 'text', text: 'Happy new year folks!' },
      { sender: 'Meera Iyer', kind: 'text', text: 'Packing list:\n- sunscreen\n\n- hats: two each' },
      { sender: PHONE_RAW, kind: 'text', text: 'hi all, plan is at https://example.com/plan and www.example.org' },
      { sender: 'Meera Iyer', kind: 'media', text: '' },
      { sender: 'Kabir Shah', kind: 'deleted', text: '' },
      { sender: 'Kabir Shah', kind: 'text', text: 'Meet at 6' },
      { sender: 'Meera Iyer', kind: 'text', text: 'Note: bring snacks' },
      { sender: 'Aarav Mehta', kind: 'deleted', text: '' },
    ]);
  });

  it('classifies every system line, including a subject containing ": "', () => {
    expect(raw.systemEvents.map((e) => e.type)).toEqual<SystemEventType[]>([
      'encryption',
      'created',
      'join',
      'join',
      'join',
      'subject',
      'icon',
      'description',
      'leave',
      'removed',
      'number-change',
      'settings',
    ]);
    const subject = raw.systemEvents.find((e) => e.type === 'subject');
    expect(subject?.text).toBe('Aarav Mehta changed the subject from "Goa: 2026" to "Goa trip: final plans"');
    expect(raw.systemEvents[0]?.ts).toBe(utc(2026, 1, 1, 0, 0));
    // A quoted subject never becomes a sender.
    expect(raw.senders.map((s) => s.id).some((id) => id.includes('"'))).toBe(false);
  });

  it('tags media, deleted, edited and links', () => {
    const [, , link, media, deleted, edited] = raw.messages;
    expect(link?.links).toBe(2);
    expect(media?.media).toBe('unknown');
    expect(deleted?.kind).toBe('deleted');
    expect(edited?.edited).toBe(true);
    expect(edited?.text).toBe('Meet at 6');
    expect(raw.messages[0]?.links).toBeUndefined();
    expect(raw.messages[0]?.edited).toBeUndefined();
    expect(raw.messages[0]?.media).toBeUndefined();
  });

  it('builds senders sorted by count with masked phone numbers', () => {
    expect(raw.senders).toEqual([
      { id: 'Meera Iyer', displayName: 'Meera Iyer', isPhoneNumber: false, messageCount: 3 },
      { id: 'Aarav Mehta', displayName: 'Aarav Mehta', isPhoneNumber: false, messageCount: 2 },
      { id: 'Kabir Shah', displayName: 'Kabir Shah', isPhoneNumber: false, messageCount: 2 },
      { id: PHONE_RAW, displayName: PHONE_MASKED, isPhoneNumber: true, messageCount: 1 },
    ]);
  });

  it('infers the title from the latest subject change when there is no file name', () => {
    expect(raw.title).toBe('Goa trip: final plans');
  });

  it('reports diagnostics', () => {
    expect(raw.diagnostics).toEqual({ lines: A.ANDROID_GROUP_12H_DMY.split('\n').length, unparsedLines: 0 });
  });

  it('parses 24h DD/MM/YYYY', () => {
    const r = parseChatText(A.ANDROID_24H_DMY);
    expect(r.dateOrder).toBe('DMY');
    expect(r.messages.map((m) => m.ts)).toEqual([utc(2026, 3, 12, 21, 15), utc(2026, 3, 12, 21, 16), utc(2026, 3, 13, 0, 5)]);
  });

  it('parses 12h M/D/YY with PM/AM', () => {
    const r = parseChatText(A.ANDROID_12H_MDY);
    expect(r.dateOrder).toBe('MDY');
    expect(r.ambiguousDateOrder).toBe(false);
    expect(r.messages.map((m) => m.ts)).toEqual([
      utc(2026, 3, 14, 21, 15),
      utc(2026, 3, 14, 21, 16),
      utc(2026, 3, 15, 0, 30),
      utc(2026, 3, 15, 12, 30),
    ]);
    expect(r.messages[1]?.text).toBe('3.14');
  });

  it('accepts "." and "-" date separators, seconds and a.m./p.m.', () => {
    const r = parseChatText(A.ANDROID_SEPARATORS);
    expect(r.messages.map((m) => m.ts)).toEqual([
      utc(2026, 3, 14, 21, 15),
      utc(2026, 3, 15, 7, 5, 9),
      utc(2026, 3, 16, 21, 5),
      utc(2026, 3, 17, 0, 10),
    ]);
    expect(r.messages.map((m) => m.sender)).toEqual(['Aarav Mehta', 'Meera Iyer', 'Kabir Shah', 'Kabir Shah']);
  });

  it('tags every media variant from an export with media', () => {
    const r = parseChatText(A.ANDROID_WITH_MEDIA);
    expect(r.messages.map((m) => [m.kind, m.media ?? null, m.text])).toEqual([
      ['media', 'photo', ''], // caption dropped
      ['media', 'video', ''],
      ['media', 'voice', ''],
      ['media', 'audio', ''],
      ['media', 'sticker', ''],
      ['media', 'document', ''],
      ['media', 'document', ''],
      ['media', 'contact', ''],
      ['media', 'unknown', ''],
      ['media', 'location', ''],
      ['media', 'poll', ''],
      ['media', 'unknown', ''], // view-once "null"
      ['text', null, 'just text'],
    ]);
  });

  it('splits on the first ": " only', () => {
    const r = parseChatText('12/03/26, 9:15 pm - Aarav Mehta: He said "wait: what" at 10:30');
    expect(pick(r.messages[0]!)).toEqual({ sender: 'Aarav Mehta', kind: 'text', text: 'He said "wait: what" at 10:30' });
    expect(r.systemEvents).toHaveLength(0);
  });

  it('keeps a quoted nickname as a sender even when the text sounds like a system line', () => {
    const r = parseChatText('12/03/26, 9:15 pm - Aarav "AJ" Mehta: lol he changed the subject to "Goa: v2"');
    expect(pick(r.messages[0]!)).toEqual({
      sender: 'Aarav "AJ" Mehta',
      kind: 'text',
      text: 'lol he changed the subject to "Goa: v2"',
    });
    expect(r.systemEvents).toHaveLength(0);
  });

  it('handles a subject change where only the new subject has ": " and curly quotes', () => {
    const r = parseChatText('12/03/26, 9:15 pm - Aarav "AJ" Mehta changed the subject from \u{201C}Goa\u{201D} to \u{201C}Goa: v2\u{201D}');
    expect(r.messages).toHaveLength(0);
    expect(r.systemEvents.map((e) => e.type)).toEqual(['subject']);
    expect(r.title).toBe('Goa: v2');
  });

  it('accepts an en dash (U+2013) between time and sender', () => {
    const r = parseChatText('12/03/26, 9:15 pm \u{2013} Aarav Mehta: hi');
    expect(r.messages.map(pick)).toEqual([{ sender: 'Aarav Mehta', kind: 'text', text: 'hi' }]);
    expect(r.messages[0]?.ts).toBe(utc(2026, 3, 12, 21, 15));
  });

  it('keeps a message whose text starts on the next line', () => {
    const r = parseChatText('12/03/26, 9:15 pm - Aarav Mehta:\nfirst real line\nsecond');
    expect(pick(r.messages[0]!)).toEqual({ sender: 'Aarav Mehta', kind: 'text', text: 'first real line\nsecond' });
  });
});

describe('Android system line types', () => {
  const cases: [string, SystemEventType][] = [
    ['Messages and calls are end-to-end encrypted. No one outside of this chat, not even WhatsApp, can read or listen to them. Tap to learn more.', 'encryption'],
    ['Messages to this group are now secured with end-to-end encryption. Tap for more info.', 'encryption'],
    ['Aarav Mehta created group "Trip: 2026"', 'created'],
    ['You created group "Trip"', 'created'],
    ['Aarav Mehta added Meera Iyer', 'join'],
    ['Aarav Mehta added Meera Iyer and Kabir Shah', 'join'],
    ['You were added', 'join'],
    ['Aarav Mehta added you', 'join'],
    [`${PHONE} joined using this group's invite link`, 'join'],
    ['Kabir Shah left', 'leave'],
    ['You left', 'leave'],
    ['Aarav Mehta removed Kabir Shah', 'removed'],
    ['Aarav Mehta removed you', 'removed'],
    ['Aarav Mehta changed the subject from "Plans: v1" to "Plans: v2"', 'subject'],
    ['You changed the subject to "Left: added: removed"', 'subject'],
    ["Aarav Mehta changed this group's icon", 'icon'],
    ["Aarav Mehta deleted this group's icon", 'icon'],
    // Curly apostrophe (U+2019) variants.
    ['Aarav Mehta changed this group\u{2019}s icon', 'icon'],
    ['Aarav Mehta changed this group\u{2019}s name', 'subject'],
    ['Aarav Mehta changed this group\u{2019}s settings to allow all members to send messages', 'settings'],
    ['Aarav Mehta changed the group description', 'description'],
    ['Aarav Mehta deleted the group description', 'description'],
    ["Aarav Mehta changed this group's settings to allow only admins to send messages to this group", 'settings'],
    ['Aarav Mehta turned on disappearing messages. New messages will disappear from this chat 7 days after they\'re sent.', 'settings'],
    ["You're now an admin", 'settings'],
    ['Meera Iyer changed their phone number to a new number. Tap to message or add the new number.', 'number-change'],
    [`${PHONE} changed to +91 91234 56789`, 'number-change'],
    ["Kabir Shah's security code changed. Tap to learn more.", 'other'],
    ['Something WhatsApp invents next year', 'other'],
  ];

  it.each(cases)('%s -> %s', (line, type) => {
    const r = parseChatText(`01/02/26, 10:00 - ${line}\n01/02/26, 10:01 - Aarav Mehta: ok`);
    expect(r.systemEvents.map((e) => e.type)).toEqual([type]);
    expect(r.messages).toHaveLength(1);
    expect(r.senders.map((s) => s.id)).toEqual(['Aarav Mehta']);
  });
});

describe('iPhone format', () => {
  const raw = parseChatText(I.IOS_GROUP_12H_DMY);

  it('detects platform, order and 12h times with seconds', () => {
    expect(raw.platform).toBe('ios');
    expect(raw.dateOrder).toBe('DMY');
    expect(raw.messages[0]?.ts).toBe(utc(2026, 1, 1, 0, 5, 10));
    expect(raw.messages[1]?.ts).toBe(utc(2026, 1, 2, 21, 15, 2));
  });

  it('never turns the group name into a sender', () => {
    expect(raw.senders.map((s) => s.id)).toEqual(['Meera Iyer', 'Kabir Shah', 'Aarav Mehta', PHONE_RAW]);
    expect(raw.messages.some((m) => m.sender === 'Goa Gang')).toBe(false);
  });

  it('classifies group-name system lines', () => {
    expect(raw.systemEvents.map((e) => e.type)).toEqual<SystemEventType[]>([
      'encryption',
      'created',
      'join',
      'subject',
      'icon',
      'leave',
      'removed',
      'other', // pinned a message
      'other', // unknown U+200E line from the group name
    ]);
    expect(raw.systemEvents[3]?.text).toBe('Aarav Mehta changed the subject from \u{201C}Goa: plans\u{201D} to \u{201C}Goa Gang\u{201D}');
    expect(raw.systemEvents.every((e) => !e.text.includes(LRM))).toBe(true);
  });

  it('tags media, deleted, edited, multi-line and location', () => {
    expect(raw.messages.map((m) => [m.sender, m.kind, m.media ?? null, m.text])).toEqual([
      ['Aarav Mehta', 'text', null, 'Happy new year!'],
      ['Meera Iyer', 'media', 'photo', ''],
      ['Kabir Shah', 'text', null, 'Line one\nLine two'],
      ['Kabir Shah', 'deleted', null, ''],
      ['Meera Iyer', 'deleted', null, ''],
      ['Kabir Shah', 'text', null, 'See you at 6'],
      [PHONE_RAW, 'media', 'location', ''],
      ['Meera Iyer', 'text', null, 'Goa Gang: best group name'],
    ]);
    expect(raw.messages[5]?.edited).toBe(true);
  });

  it('infers the title from the system-line sender', () => {
    expect(raw.title).toBe('Goa Gang');
  });

  it('parses 24h M/D/YY', () => {
    const r = parseChatText(I.IOS_24H_MDY);
    expect(r.dateOrder).toBe('MDY');
    expect(r.messages.map((m) => m.ts)).toEqual([
      utc(2026, 3, 14, 21, 15, 2),
      utc(2026, 3, 14, 23, 59, 59),
      utc(2026, 3, 15, 0, 0, 0),
    ]);
  });

  it('keeps the contact as a sender in a 1:1 chat', () => {
    const r = parseChatText(I.IOS_ONE_TO_ONE);
    expect(r.senders.map((s) => [s.id, s.messageCount])).toEqual([
      ['Rohan Das', 2],
      ['Zoya Khan', 1],
    ]);
    expect(r.systemEvents.map((e) => e.type)).toEqual(['encryption', 'other']);
    // A real message that merely looks like a system phrase (no U+200E) stays a message.
    expect(r.messages.at(-1)?.text).toBe('I left early');
    expect(r.title).toBe('Zoya Khan');
  });

  it('falls back to known phrases when the U+200E markers were stripped', () => {
    const r = parseChatText(I.IOS_STRIPPED_MARKERS);
    expect(r.senders.map((s) => s.id)).toEqual(['Aarav Mehta']);
    expect(r.systemEvents.map((e) => e.type)).toEqual(['encryption', 'join', 'leave']);
  });

  it('uses the file-name title to spot the group name', () => {
    const text = [
      `[01/02/26, 10:00:00 AM] Goa Gang: ${LRM}Something new happened`,
      `[13/02/26, 10:01:00 AM] Aarav Mehta: hi`,
    ].join('\n');
    const r = parseChatText(text, { fileName: 'WhatsApp Chat - Goa Gang.zip' });
    expect(r.senders.map((s) => s.id)).toEqual(['Aarav Mehta']);
    expect(r.systemEvents.map((e) => e.type)).toEqual(['other']);
    expect(r.title).toBe('Goa Gang');
  });

  it('tags every media variant', () => {
    const r = parseChatText(I.IOS_MEDIA);
    expect(r.messages.map((m) => m.media ?? m.kind)).toEqual([
      'photo',
      'video',
      'audio',
      'sticker',
      'gif',
      'contact',
      'document',
      'photo', // view once photo
      'photo',
      'video',
      'voice', // AUDIO .opus
      'audio', // AUDIO .m4a
      'sticker',
      'gif',
      'document',
      'contact',
      'location',
      'text',
    ]);
    expect(r.messages.filter((m) => m.kind === 'media').every((m) => m.text === '')).toBe(true);
  });
});

describe('date order', () => {
  it('flags a truly ambiguous file and defaults to DMY', () => {
    const r = parseChatText(A.ANDROID_AMBIGUOUS);
    expect(r.ambiguousDateOrder).toBe(true);
    expect(r.dateOrder).toBe('DMY');
    expect(r.messages.map((m) => m.ts)).toEqual([
      utc(2026, 1, 1, 10),
      utc(2026, 1, 3, 10),
      utc(2026, 1, 7, 10),
      utc(2026, 1, 11, 10),
    ]);
  });

  it('honours a forced order after the user answers', () => {
    const r = parseChatText(A.ANDROID_AMBIGUOUS, { dateOrder: 'MDY' });
    expect(r.ambiguousDateOrder).toBe(false);
    expect(r.dateOrder).toBe('MDY');
    expect(r.messages.map((m) => m.ts)).toEqual([
      utc(2026, 1, 1, 10),
      utc(2026, 3, 1, 10),
      utc(2026, 7, 1, 10),
      utc(2026, 11, 1, 10),
    ]);
  });

  it('settles DMY from chronology when no field exceeds 12', () => {
    const r = parseChatText(A.ANDROID_MONOTONIC_DMY);
    expect([r.dateOrder, r.ambiguousDateOrder]).toEqual(['DMY', false]);
    expect(r.messages[2]?.ts).toBe(utc(2026, 2, 1, 10));
  });

  it('settles MDY from chronology when no field exceeds 12', () => {
    const r = parseChatText(A.ANDROID_MONOTONIC_MDY);
    expect([r.dateOrder, r.ambiguousDateOrder]).toEqual(['MDY', false]);
    expect(r.messages[2]?.ts).toBe(utc(2026, 2, 1, 10));
  });

  it('lets the majority win when both kinds of evidence occur; impossible dates become text', () => {
    const r = parseChatText(A.ANDROID_MIXED_VOTES);
    expect([r.dateOrder, r.ambiguousDateOrder]).toEqual(['DMY', false]);
    expect(r.messages).toHaveLength(3);
    expect(r.messages[2]?.text).toBe('quoting an old line:\n03/16/26, 10:00 - Meera Iyer: this is not a real header');
  });

  it('is not ambiguous when day equals month everywhere', () => {
    const r = parseChatText('01/01/26, 10:00 - Aarav Mehta: a\n02/02/26, 10:00 - Meera Iyer: b');
    expect(r.ambiguousDateOrder).toBe(false);
  });

  it('works for iPhone files too', () => {
    const r = parseChatText('[01/11/26, 10:00:00] Aarav Mehta: a\n[01/12/26, 10:00:00] Meera Iyer: b\n[02/01/26, 10:00:00] Aarav Mehta: c');
    expect([r.dateOrder, r.ambiguousDateOrder]).toEqual(['MDY', false]);
  });
});

describe('invisible characters', () => {
  const STRIPPED = ['\u{200E}', '\u{200F}', '\u{202A}', '\u{202B}', '\u{202C}', '\u{202D}', '\u{202E}', '\u{2066}', '\u{2067}', '\u{2068}', '\u{2069}', '\u{FEFF}', '\u{200B}', '\u{2060}'];
  const SPACES = [NNBSP, NBSP];

  it.each(STRIPPED.map((c) => [`U+${c.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0')}`, c]))(
    'strips %s everywhere before matching',
    (_label, c) => {
      const text = `${c}12/03/26, 9:15${c} pm - ${c}Aarav${c} Mehta${c}: ${c}hello${c} world${c}\n${c}12/03/26, 9:16 pm - Meera Iyer${c}: ok`;
      const r = parseChatText(text);
      expect(r.messages.map(pick)).toEqual([
        { sender: 'Aarav Mehta', kind: 'text', text: 'hello world' },
        { sender: 'Meera Iyer', kind: 'text', text: 'ok' },
      ]);
      expect(r.messages[0]?.ts).toBe(utc(2026, 3, 12, 21, 15));
    },
  );

  it.each(SPACES.map((c) => [`U+${c.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0')}`, c]))(
    'treats %s as a plain space',
    (_label, c) => {
      const android = parseChatText(`12/03/26,${c}9:15${c}pm - Aarav Mehta: hello${c}world`);
      expect(android.messages[0]?.ts).toBe(utc(2026, 3, 12, 21, 15));
      expect(android.messages[0]?.text).toBe('hello world');
      const ios = parseChatText(`[12/03/26,${c}9:15:02${c}PM] Aarav Mehta: hi`);
      expect(ios.messages[0]?.ts).toBe(utc(2026, 3, 12, 21, 15, 2));
    },
  );

  it('strips a BOM at the start of the file', () => {
    const r = parseChatText(`${BOM}12/03/26, 9:15 pm - Aarav Mehta: hi`);
    expect(r.messages).toHaveLength(1);
    expect(r.diagnostics.unparsedLines).toBe(0);
  });

  it('keeps ZWJ emoji sequences and ZWNJ in Indic text', () => {
    const tech = '\u{1F469}\u{200D}\u{1F4BB}';
    const hindi = '\u{915}\u{94D}\u{200C}\u{937}';
    const r = parseChatText(`12/03/26, 9:15 pm - Aarav Mehta: ${tech} ${hindi}`);
    expect(r.messages[0]?.text).toBe(`${tech} ${hindi}`);
  });
});

describe('tagging details', () => {
  const one = (body: string) => parseChatText(`12/03/26, 9:15 pm - Aarav Mehta: ${body}`).messages[0]!;

  it.each(['This message was deleted', 'This message was deleted.', 'You deleted this message', 'You deleted this message.'])(
    'deleted: %s',
    (body) => {
      expect(one(body)).toMatchObject({ kind: 'deleted', text: '' });
    },
  );

  it('removes the edited marker from multi-line text', () => {
    const m = one('line one\nline two <This message was edited>');
    expect(m).toMatchObject({ kind: 'text', text: 'line one\nline two', edited: true });
  });

  it('counts links', () => {
    expect(one('see https://a.example/x?y=1, http://b.example and www.c.example').links).toBe(3);
    expect(one('HTTPS://WWW.EXAMPLE.COM/ONCE').links).toBe(1);
    expect(one('no links here, just a.b and wwwhat').links).toBeUndefined();
  });

  it('does not treat ordinary words as media', () => {
    expect(one('the image omitted from the deck was fine').kind).toBe('text');
    expect(one('my location: home').kind).toBe('text');
    expect(one('Poll: who is in?').kind).toBe('text');
  });
});

describe('robustness', () => {
  it('sorts out-of-order lines chronologically (stable for ties)', () => {
    const r = parseChatText(
      '12/03/26, 9:15 pm - Aarav Mehta: a\n12/03/26, 9:10 pm - Meera Iyer: b\n12/03/26, 9:15 pm - Kabir Shah: c',
    );
    expect(r.messages.map((m) => m.text)).toEqual(['b', 'a', 'c']);
  });

  it('counts lines before the first header as unparsed', () => {
    const r = parseChatText('some preface\n\n12/03/26, 9:15 pm - Aarav Mehta: hi');
    expect(r.diagnostics).toEqual({ lines: 3, unparsedLines: 1 });
  });

  it('treats an iPhone-looking line inside an Android file as text', () => {
    const r = parseChatText(
      '12/03/26, 9:15 pm - Aarav Mehta: look at this\n[12/03/26, 9:15:02 PM] Meera Iyer: quoted\n13/03/26, 9:15 pm - Meera Iyer: ok',
    );
    expect(r.platform).toBe('android');
    expect(r.messages.map((m) => m.text)).toEqual(['look at this\n[12/03/26, 9:15:02 PM] Meera Iyer: quoted', 'ok']);
  });

  it('handles CRLF line endings', () => {
    const r = parseChatText('12/03/26, 9:15 pm - Aarav Mehta: a\r\nmore\r\n13/03/26, 9:15 pm - Meera Iyer: b\r\n');
    expect(r.messages.map((m) => m.text)).toEqual(['a\nmore', 'b']);
  });

  it('throws ParseError for empty or unrecognised input', () => {
    expect(() => parseChatText('')).toThrowError(ParseError);
    expect(() => parseChatText('  \n\t')).toThrow(expect.objectContaining({ code: 'empty' }));
    expect(() => parseChatText('hello\nthis is not a chat')).toThrow(expect.objectContaining({ code: 'unrecognised-format' }));
  });
});

describe('title from file name', () => {
  it.each([
    ['WhatsApp Chat with Goa Gang.txt', 'Goa Gang'],
    ['WhatsApp Chat - Goa Gang.zip', 'Goa Gang'],
    ['WhatsApp Chat with Goa Gang (1).txt', 'Goa Gang'],
    ['WhatsApp Chat \u{2013} Goa Gang.zip', 'Goa Gang'], // en dash
    [`WhatsApp Chat with ${PHONE_RAW}.txt`, PHONE_MASKED],
  ])('%s -> %s', (fileName, title) => {
    expect(parseChatText('12/03/26, 9:15 pm - Aarav Mehta: hi', { fileName }).title).toBe(title);
  });

  it('leaves the title undefined when nothing identifies the chat', () => {
    expect(parseChatText('12/03/26, 9:15 pm - Aarav Mehta: hi', { fileName: '_chat.txt' }).title).toBeUndefined();
  });
});
