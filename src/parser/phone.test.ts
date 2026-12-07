import { describe, expect, it } from 'vitest';
import { maskPhoneNumber } from './index';
import { isPhoneNumber } from './phone';
import { PHONE, PHONE_MASKED } from './__fixtures__/chars';

const B = '\u{2022}';

describe('maskPhoneNumber', () => {
  it.each([
    ['+91 98765 43210', `+91 98${B.repeat(5)}210`],
    [PHONE, PHONE_MASKED], // wrapped in U+202A/U+202C
    ['+919876543210', `+91 98${B.repeat(5)}210`], // no grouping: ITU country-code length
    ['+1 (555) 010-0199', `+1 55${B.repeat(5)}199`],
    ['+15550100199', `+1 55${B.repeat(5)}199`],
    ['+44 7700 900123', `+44 77${B.repeat(5)}123`],
    ['+971 50 123 4567', `+971 50${B.repeat(4)}567`],
    ['+9715012345678', `+971 50${B.repeat(5)}678`],
    ['098765 43210', `09${B.repeat(6)}210`], // local number without "+"
  ])('%s -> %s', (raw, masked) => {
    expect(maskPhoneNumber(raw)).toBe(masked);
  });

  it('returns non-numbers unchanged', () => {
    expect(maskPhoneNumber('Aarav Mehta')).toBe('Aarav Mehta');
    expect(maskPhoneNumber('Team 2026')).toBe('Team 2026');
    expect(maskPhoneNumber('12345')).toBe('12345');
  });

  it('never reveals more than 5 digits of the subscriber number', () => {
    const masked = maskPhoneNumber('+91 98765 43210');
    expect(masked.replace(/\D/g, '')).toBe('9198210');
  });
});

describe('isPhoneNumber', () => {
  it.each([
    ['+91 98765 43210', true],
    [PHONE, true],
    ['+1 (555) 010-0199', true],
    ['98765 43210', true],
    ['Aarav Mehta', false],
    ['2026', false],
    ['1234567', false], // too short without "+"
    ['+91 98765 43210 (work)', false],
  ])('%s -> %s', (name, expected) => {
    expect(isPhoneNumber(name)).toBe(expected);
  });
});
