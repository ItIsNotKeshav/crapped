import { describe, expect, it } from 'vitest';
import { applySenderMap, parseChatText, selectYear } from './index';
import { PHONE, PHONE_MASKED, PHONE_RAW } from './__fixtures__/chars';

const CHAT = [
  `01/03/26, 10:00 - Aarav Mehta: one`,
  `01/03/26, 10:01 - Meera Iyer: two`,
  `01/03/26, 10:02 - ${PHONE}: three`,
  `01/03/26, 10:03 - Meera (work): four`,
  `13/03/26, 10:04 - Meera Iyer: five`,
  `13/03/26, 10:05 - Kabir Shah: six`,
].join('\n');

describe('applySenderMap', () => {
  const raw = parseChatText(CHAT);

  it('keeps raw phone numbers as ids and masks the display name', () => {
    expect(raw.senders.find((s) => s.isPhoneNumber)).toEqual({
      id: PHONE_RAW,
      displayName: PHONE_MASKED,
      isPhoneNumber: true,
      messageCount: 1,
    });
  });

  it('renames a sender', () => {
    const out = applySenderMap(raw, { [PHONE_RAW]: 'Dev Patel' });
    expect(out.senders.find((s) => s.id === 'Dev Patel')).toEqual({
      id: 'Dev Patel',
      displayName: 'Dev Patel',
      isPhoneNumber: false,
      messageCount: 1,
    });
    expect(out.messages[2]?.sender).toBe('Dev Patel');
    expect(out.senders.some((s) => s.id === PHONE_RAW)).toBe(false);
  });

  it('merges senders mapped to the same name and recounts', () => {
    const out = applySenderMap(raw, { 'Meera Iyer': 'Meera', 'Meera (work)': 'Meera' });
    expect(out.senders.map((s) => [s.id, s.displayName, s.messageCount])).toEqual([
      ['Meera', 'Meera', 3],
      ['Aarav Mehta', 'Aarav Mehta', 1],
      [PHONE_RAW, PHONE_MASKED, 1],
      ['Kabir Shah', 'Kabir Shah', 1],
    ]);
    expect(out.messages.filter((m) => m.sender === 'Meera').map((m) => m.text)).toEqual(['two', 'four', 'five']);
  });

  it('merges into an existing unmapped sender', () => {
    const out = applySenderMap(raw, { [PHONE_RAW]: 'Aarav Mehta' });
    expect(out.senders[0]).toEqual({ id: 'Aarav Mehta', displayName: 'Aarav Mehta', isPhoneNumber: false, messageCount: 2 });
    expect(out.senders).toHaveLength(4);
  });

  it('ignores empty, identical, unknown and prototype keys', () => {
    const map = Object.assign(Object.create({ 'Kabir Shah': 'Inherited' }) as Record<string, string>, {
      'Aarav Mehta': '   ',
      'Meera Iyer': 'Meera Iyer',
      'Not In Chat': 'Someone',
    });
    const out = applySenderMap(raw, map);
    expect(out.senders).toEqual(raw.senders);
    expect(out.messages).toEqual(raw.messages);
  });

  it('applies the map once, not transitively', () => {
    const out = applySenderMap(raw, { 'Aarav Mehta': 'Kabir Shah', 'Kabir Shah': 'Kabir' });
    expect(out.messages.map((m) => m.sender)).toEqual(['Kabir Shah', 'Meera Iyer', PHONE_RAW, 'Meera (work)', 'Meera Iyer', 'Kabir']);
  });

  it('is pure', () => {
    const snapshot = JSON.stringify(raw);
    applySenderMap(raw, { 'Meera Iyer': 'Meera', [PHONE_RAW]: 'Dev Patel' });
    expect(JSON.stringify(raw)).toBe(snapshot);
  });

  it('flows into selectYear', () => {
    const merged = applySenderMap(raw, { 'Meera Iyer': 'Meera', 'Meera (work)': 'Meera' });
    const sel = selectYear(merged, { year: 2026, now: new Date(Date.UTC(2026, 5, 15)) });
    expect(sel.ok && sel.chat.senders[0]).toEqual({ id: 'Meera', displayName: 'Meera', isPhoneNumber: false, messageCount: 3 });
  });
});
