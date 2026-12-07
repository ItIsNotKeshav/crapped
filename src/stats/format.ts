import { HOUR_MS, MINUTE_MS, SECOND_MS } from './constants';

/**
 * Human duration: "47s", "12m", "3h 12m", "3h", "2d 4h", "2d".
 * Rounds to the nearest unit at each scale and carries (59.6s -> "1m", 59m40s -> "1h").
 * Negative / non-finite input -> "0s".
 */
export function formatDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '0s';
  const totalSec = Math.round(ms / SECOND_MS);
  if (totalSec < 60) return `${totalSec}s`;
  const totalMin = Math.round(ms / MINUTE_MS);
  if (totalMin < 60) return `${totalMin}m`;
  const h = Math.floor(totalMin / 60);
  if (h < 24) {
    const m = totalMin % 60;
    return m ? `${h}h ${m}m` : `${h}h`;
  }
  const totalHours = Math.round(ms / HOUR_MS);
  const d = Math.floor(totalHours / 24);
  const rh = totalHours % 24;
  return rh ? `${d}d ${rh}h` : `${d}d`;
}

/**
 * Thousands separators with commas, independent of the device locale
 * (en-IN would otherwise give "1,23,456"). Integers stay integers; other values
 * are rounded to one decimal place.
 */
export function formatNumber(n: number): string {
  if (!Number.isFinite(n)) return '0';
  const neg = n < 0;
  const abs = Math.abs(n);
  const rounded = Number.isInteger(abs) ? abs : Math.round(abs * 10) / 10;
  const [intPart = '0', frac] = String(rounded).split('.');
  let out = '';
  for (let i = 0; i < intPart.length; i++) {
    if (i > 0 && (intPart.length - i) % 3 === 0) out += ',';
    out += intPart[i];
  }
  if (frac) out += `.${frac}`;
  return neg && rounded !== 0 ? `-${out}` : out;
}
