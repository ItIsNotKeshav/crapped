import type { DateOrder } from '../types';
import { isValidDate } from './lineFormats';

export interface DateFields {
  /** First date field as written. */
  a: number;
  /** Second date field as written. */
  b: number;
  /** Full year. */
  y: number;
}

export interface DateOrderResult {
  order: DateOrder;
  ambiguous: boolean;
}

/**
 * Decide DD/MM vs MM/DD from every header in the file.
 *
 * 1. Votes: a first field > 12 can only be a day (DMY); a second field > 12 only a day (MDY).
 *    If either side has votes and they differ, the majority wins.
 * 2. If every line has day === month, both orders give identical dates: not ambiguous.
 * 3. Otherwise (no votes, or a tie) read the file both ways and count how often the date goes
 *    backwards at each date change (invalid dates count as a backwards step). The order with
 *    far fewer backwards steps wins: `worse >= 2 * better + 1` (so 0 vs 1 is decisive, 1 vs 2 is not).
 * 4. Still inconclusive: DMY with ambiguous = true (the UI asks the user).
 */
export function detectDateOrder(recs: readonly DateFields[]): DateOrderResult {
  let dmyVotes = 0;
  let mdyVotes = 0;
  let allSame = true;
  for (const r of recs) {
    if (r.a !== r.b) allSame = false;
    if (r.a > 12 && r.b <= 12) dmyVotes++;
    else if (r.b > 12 && r.a <= 12) mdyVotes++;
  }
  if (dmyVotes !== mdyVotes) return { order: dmyVotes > mdyVotes ? 'DMY' : 'MDY', ambiguous: false };
  if (allSame) return { order: 'DMY', ambiguous: false };

  let backD = 0;
  let backM = 0;
  let prevD = -1;
  let prevM = -1;
  let pa = -1;
  let pb = -1;
  let py = -1;
  for (const r of recs) {
    if (r.a === pa && r.b === pb && r.y === py) continue; // same date as previous line
    pa = r.a;
    pb = r.b;
    py = r.y;
    // DMY: day = a, month = b. MDY: month = a, day = b.
    if (!isValidDate(r.y, r.b, r.a)) backD++;
    else {
      const k = r.y * 10000 + r.b * 100 + r.a;
      if (prevD >= 0 && k < prevD) backD++;
      prevD = k;
    }
    if (!isValidDate(r.y, r.a, r.b)) backM++;
    else {
      const k = r.y * 10000 + r.a * 100 + r.b;
      if (prevM >= 0 && k < prevM) backM++;
      prevM = k;
    }
  }
  if (backD === backM) return { order: 'DMY', ambiguous: true };
  const better = Math.min(backD, backM);
  const worse = Math.max(backD, backM);
  if (worse >= 2 * better + 1) return { order: backD < backM ? 'DMY' : 'MDY', ambiguous: false };
  return { order: 'DMY', ambiguous: true };
}
