import type { Activity, Streak } from '../types';
import { dayKey } from './util';

/** Index of the max bucket; ties -> lowest index. All-zero -> 0. */
export function argmax(buckets: readonly number[]): number {
  let best = 0;
  for (let i = 1; i < buckets.length; i++) if (buckets[i]! > buckets[best]!) best = i;
  return best;
}

/**
 * Accumulates activity buckets, busiest day, active days and the longest streak
 * for one member (or the whole group). Messages must arrive in chronological order;
 * days are integers (floor(ts / DAY_MS)), so no Date objects are needed per message.
 */
export class DayTracker {
  readonly hours: number[] = new Array<number>(24).fill(0);
  readonly weekdays: number[] = new Array<number>(7).fill(0);
  readonly months: number[] = new Array<number>(12).fill(0);

  private lastDay = Number.NaN;
  private dayCount = 0;
  private bestDay = Number.NaN;
  private bestDayCount = 0;
  private activeDays = 0;
  private runStart = Number.NaN;
  private runLen = 0;
  private bestRunStart = Number.NaN;
  private bestRunLen = 0;

  add(day: number, hour: number, weekday: number, month: number): void {
    this.hours[hour]!++;
    this.weekdays[weekday]!++;
    this.months[month]!++;
    if (day === this.lastDay) {
      this.dayCount++;
      return;
    }
    this.closeDay();
    this.activeDays++;
    if (day === this.lastDay + 1) {
      this.runLen++;
    } else {
      this.runStart = day;
      this.runLen = 1;
    }
    // strict '>' keeps the earliest streak on ties
    if (this.runLen > this.bestRunLen) {
      this.bestRunLen = this.runLen;
      this.bestRunStart = this.runStart;
    }
    this.lastDay = day;
    this.dayCount = 1;
  }

  private closeDay(): void {
    // strict '>' keeps the earliest date on ties
    if (this.dayCount > this.bestDayCount) {
      this.bestDayCount = this.dayCount;
      this.bestDay = this.lastDay;
    }
  }

  finish(): { activity: Activity; streak: Streak } {
    this.closeDay();
    this.dayCount = 0;
    const activity: Activity = {
      hours: this.hours.slice(),
      weekdays: this.weekdays.slice(),
      months: this.months.slice(),
      busiestHour: argmax(this.hours),
      busiestWeekday: argmax(this.weekdays),
      busiestMonth: argmax(this.months),
      busiestDay: this.bestDayCount > 0 ? { date: dayKey(this.bestDay), count: this.bestDayCount } : null,
      activeDays: this.activeDays,
    };
    const streak: Streak =
      this.bestRunLen > 0
        ? {
            days: this.bestRunLen,
            start: dayKey(this.bestRunStart),
            end: dayKey(this.bestRunStart + this.bestRunLen - 1),
          }
        : { days: 0, start: null, end: null };
    return { activity, streak };
  }
}
