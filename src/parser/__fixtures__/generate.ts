/* Synthetic, made-up exports for performance and export-cap tests. */
import { LRM, NNBSP, PHONE } from './chars';

const SENDERS = ['Aarav Mehta', 'Meera Iyer', 'Kabir Shah', 'Zoya Khan', 'Rohan Das', PHONE];
const WORDS = [
  'haha', 'ok', 'chalo', 'kal', 'milte', 'hain', 'bro', 'pizza', 'plan', 'kya', 'scene', 'done',
  'yaar', 'lol', 'sure', 'traffic', 'movie', 'tonight', 'arre', 'pakka', '\u{1F602}', '\u{1F525}',
];

export interface GenerateOptions {
  /** Number of messages. */
  count: number;
  /** Floating ms (Date.UTC) of the first message; must be minute-aligned. */
  start: number;
  /** Whole minutes between messages. */
  stepMinutes?: number;
  platform?: 'android' | 'ios';
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Deterministic synthetic export (DD/MM/YY, 12h) with multi-line, media and link messages. */
export function generateExport({ count, start, stepMinutes = 13, platform = 'android' }: GenerateOptions): string {
  let seed = 42;
  const rand = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  const out: string[] = [];
  let ts = start;
  for (let i = 0; i < count; i++) {
    const d = new Date(ts);
    const date = `${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}/${pad(d.getUTCFullYear() % 100)}`;
    const h24 = d.getUTCHours();
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    const min = pad(d.getUTCMinutes());
    const header =
      platform === 'ios'
        ? `[${date}, ${h12}:${min}:00${NNBSP}${h24 < 12 ? 'AM' : 'PM'}] `
        : `${date}, ${h12}:${min}${NNBSP}${h24 < 12 ? 'am' : 'pm'} - `;
    const sender = SENDERS[i % SENDERS.length] ?? 'Aarav Mehta';
    let text: string;
    if (i % 37 === 0) {
      text = platform === 'ios' ? `${LRM}image omitted` : '<Media omitted>';
    } else {
      const n = 1 + Math.floor(rand() * 12);
      const words: string[] = [];
      for (let w = 0; w < n; w++) words.push(WORDS[Math.floor(rand() * WORDS.length)] ?? 'ok');
      text = words.join(' ');
      if (i % 101 === 0) text += ' https://example.com/x';
      if (i % 50 === 0) text += '\nsecond line\nthird line';
    }
    out.push(`${platform === 'ios' && i % 37 === 0 ? LRM : ''}${header}${sender}: ${text}`);
    ts += stepMinutes * 60_000;
  }
  return out.join('\n') + '\n';
}
