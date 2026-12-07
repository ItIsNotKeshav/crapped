import { describe, expect, it } from 'vitest';
import type { ParsedChat, YearSelection } from '../types';
import { parseChatText, selectYear } from './index';
import { looksCapped } from './selectYear';
import { ANDROID_OLD_YEARS, ANDROID_YEAR_BOUNDARY } from './__fixtures__/android';
import { generateExport } from './__fixtures__/generate';

const utc = (y: number, mo: number, d: number, h = 0, mi = 0) => Date.UTC(y, mo - 1, d, h, mi);
/** Mid-June: the local calendar year is 2026 in every timezone. */
const NOW_2026 = new Date(Date.UTC(2026, 5, 15, 12));

function okChat(sel: YearSelection): ParsedChat {
  if (!sel.ok) throw new Error(`expected ok, got ${sel.reason}`);
  return sel.chat;
}

describe('selectYear', () => {
  const raw = parseChatText(ANDROID_YEAR_BOUNDARY);

  it('lists the years present', () => {
    expect(raw.years).toEqual([2025, 2026, 2027]);
  });

  it('keeps 1 Jan 00:00 through the latest message of the year, excluding 31 Dec 23:59 of the year before', () => {
    const chat = okChat(selectYear(raw, { now: NOW_2026 }));
    expect(chat.year).toBe(2026);
    expect(chat.messages.map((m) => m.text)).toEqual(['first of 2026', 'mid year', 'last of 2026']);
    expect(chat.rangeStart).toBe(utc(2026, 1, 1));
    expect(chat.rangeEnd).toBe(utc(2026, 12, 31, 23, 59));
    expect(chat.isFallbackYear).toBe(false);
    expect(chat.truncatedStart).toBeUndefined();
  });

  it('filters system events to the same range and recounts senders', () => {
    const chat = okChat(selectYear(raw, { now: NOW_2026 }));
    expect(chat.systemEvents.map((e) => e.type)).toEqual(['join']);
    expect(chat.senders.map((s) => [s.id, s.messageCount])).toEqual([
      ['Meera Iyer', 2],
      ['Aarav Mehta', 1],
    ]); // Kabir only posted in 2027: dropped
  });

  it('passes through chat-level fields', () => {
    const chat = okChat(selectYear(raw, { now: NOW_2026 }));
    expect([chat.platform, chat.dateOrder, chat.ambiguousDateOrder, chat.title]).toEqual(['android', 'DMY', false, 'Year test']);
  });

  it('handles the other side of each boundary', () => {
    expect(okChat(selectYear(raw, { year: 2025, now: NOW_2026 })).messages.map((m) => m.text)).toEqual(['last of 2025']);
    expect(okChat(selectYear(raw, { year: 2027, now: NOW_2026 })).messages.map((m) => m.text)).toEqual(['first of 2027']);
  });

  it('reports no data this year and offers the latest year', () => {
    const old = parseChatText(ANDROID_OLD_YEARS);
    expect(selectYear(old, { now: NOW_2026 })).toEqual({
      ok: false,
      reason: 'no-messages-in-year',
      requestedYear: 2026,
      latestYear: 2025,
    });
    const fallback = okChat(selectYear(old, { year: 2025, now: NOW_2026 }));
    expect(fallback.isFallbackYear).toBe(true);
    expect(fallback.messages).toHaveLength(2);
    expect(fallback.rangeEnd).toBe(utc(2025, 11, 21, 10));
  });

  it('does not flag an explicit request for the current year as a fallback', () => {
    expect(okChat(selectYear(raw, { year: 2026, now: NOW_2026 })).isFallbackYear).toBe(false);
  });

  it('defaults to the real current year', () => {
    const sel = selectYear(raw);
    const year = new Date().getFullYear();
    if (sel.ok) expect(sel.chat.year).toBe(year);
    else expect(sel.requestedYear).toBe(year);
  });
});

describe('truncatedStart (export cap)', () => {
  const FEB_10 = utc(2026, 2, 10, 9, 0);

  it('is set when a ~40,000-message file starts after 1 Jan', () => {
    const raw = parseChatText(generateExport({ count: 39_500, start: FEB_10, stepMinutes: 1 }));
    const chat = okChat(selectYear(raw, { now: NOW_2026 }));
    expect(chat.truncatedStart).toBe(FEB_10);
    expect(chat.rangeStart).toBe(utc(2026, 1, 1));
  });

  it('is set when a ~10,000-message file starts after 1 Jan', () => {
    const raw = parseChatText(generateExport({ count: 10_000, start: FEB_10, stepMinutes: 5 }));
    expect(okChat(selectYear(raw, { now: NOW_2026 })).truncatedStart).toBe(FEB_10);
  });

  it('is not set for an uncapped message count', () => {
    const raw = parseChatText(generateExport({ count: 25_000, start: FEB_10, stepMinutes: 1 }));
    expect(okChat(selectYear(raw, { now: NOW_2026 })).truncatedStart).toBeUndefined();
  });

  it('is not set when the file starts before the selected year', () => {
    const raw = parseChatText(generateExport({ count: 10_000, start: utc(2025, 12, 20), stepMinutes: 5 }));
    expect(okChat(selectYear(raw, { now: NOW_2026 })).truncatedStart).toBeUndefined();
  });

  it('uses documented thresholds', () => {
    expect([38_799, 38_800, 40_000, 40_200, 40_201].map(looksCapped)).toEqual([false, true, true, true, false]);
    expect([9_699, 9_700, 10_000, 10_050, 10_051].map(looksCapped)).toEqual([false, true, true, true, false]);
  });
});
