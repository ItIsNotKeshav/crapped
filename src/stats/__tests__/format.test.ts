import { describe, expect, it } from 'vitest';
import { formatDuration, formatNumber } from '../index';

const S = 1000;
const M = 60 * S;
const H = 60 * M;
const D = 24 * H;

describe('formatDuration', () => {
  it('formats each scale like the spec examples', () => {
    expect(formatDuration(47 * S)).toBe('47s');
    expect(formatDuration(12 * M)).toBe('12m');
    expect(formatDuration(3 * H + 12 * M)).toBe('3h 12m');
    expect(formatDuration(2 * D + 4 * H)).toBe('2d 4h');
  });

  it('drops zero minor units', () => {
    expect(formatDuration(3 * H)).toBe('3h');
    expect(formatDuration(2 * D)).toBe('2d');
  });

  it('rounds and carries across unit boundaries', () => {
    expect(formatDuration(59.6 * S)).toBe('1m');
    expect(formatDuration(59 * M + 40 * S)).toBe('1h');
    expect(formatDuration(23 * H + 59 * M + 40 * S)).toBe('1d');
    expect(formatDuration(90 * S)).toBe('2m');
  });

  it('handles zero, negative and non-finite input', () => {
    expect(formatDuration(0)).toBe('0s');
    expect(formatDuration(400)).toBe('0s');
    expect(formatDuration(-5)).toBe('0s');
    expect(formatDuration(Number.NaN)).toBe('0s');
  });
});

describe('formatNumber', () => {
  it('groups thousands with commas regardless of locale', () => {
    expect(formatNumber(0)).toBe('0');
    expect(formatNumber(999)).toBe('999');
    expect(formatNumber(1000)).toBe('1,000');
    expect(formatNumber(12345)).toBe('12,345');
    expect(formatNumber(123456)).toBe('123,456');
    expect(formatNumber(1234567)).toBe('1,234,567');
    expect(formatNumber(-1234)).toBe('-1,234');
  });

  it('keeps one decimal for non-integers', () => {
    expect(formatNumber(1234.56)).toBe('1,234.6');
    expect(formatNumber(4.04)).toBe('4');
  });
});
