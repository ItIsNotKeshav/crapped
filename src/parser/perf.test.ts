import { describe, expect, it } from 'vitest';
import { parseChatText, selectYear } from './index';
import { generateExport } from './__fixtures__/generate';

const NOW_2026 = new Date(Date.UTC(2026, 5, 15, 12));
const BUDGET_MS = 1500;

describe('performance', () => {
  it.each(['android', 'ios'] as const)('parses + filters 40,000 %s messages under 1.5s', (platform) => {
    // 40,000 x 13 min spans Jan 1 -> Dec 28, all inside 2026.
    const text = generateExport({ count: 40_000, start: Date.UTC(2026, 0, 1, 0, 0), stepMinutes: 13, platform });

    const t0 = performance.now();
    const raw = parseChatText(text);
    const sel = selectYear(raw, { now: NOW_2026 });
    const elapsed = performance.now() - t0;

    expect(raw.messages).toHaveLength(40_000);
    expect(raw.senders).toHaveLength(6);
    expect(raw.platform).toBe(platform);
    expect(sel.ok && sel.chat.messages.length).toBe(40_000);
    expect(sel.ok && sel.chat.truncatedStart).toBeUndefined(); // starts on 1 Jan 00:00
    expect(elapsed).toBeLessThan(BUDGET_MS);
    // Timing only, no chat content.
    console.info(`[perf] ${platform}: 40,000 messages parsed + filtered in ${elapsed.toFixed(1)} ms`);
  });
});
