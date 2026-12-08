import { describe, expect, it } from 'vitest';
import { computeFallbackAi } from '../ai/client';
import { parseChatText } from '../parser';
import { buildDemoChat, buildDemoDm } from '../ui/demo';
import { buildWrapped } from './pipelineCore';
import { WrappedFileError, parseWrapped, serializeWrapped, wrappedFileName, type WrappedFile } from './wrappedFile';

const NOW = new Date(Date.UTC(2026, 11, 8, 12));

async function demo(showText = false) {
  const raw = parseChatText(buildDemoChat(2026), { fileName: 'WhatsApp Chat with Chai & Chaos.txt' });
  const r = buildWrapped(raw, {}, 2026, { now: NOW });
  const ai = await computeFallbackAi(r.aiInput);
  const w: WrappedFile = { meta: r.meta, stats: r.stats, ai, roastLevel: 'savage', showText };
  return { raw, r, w, json: serializeWrapped(w) };
}

describe('Wrapped file', () => {
  it('round-trips: same numbers, names, titles and AI picks under opaque ids', async () => {
    const { r, w, json } = await demo();
    const back = parseWrapped(json);
    expect(back.stats.members.map((m) => m.id)).toEqual(r.stats.members.map((_, i) => `m${i}`));
    expect(back.stats.members.map((m) => [m.name, m.messages, m.rank])).toEqual(r.stats.members.map((m) => [m.name, m.messages, m.rank]));
    expect(back.stats.group.totals).toEqual(r.stats.group.totals);
    const first = r.stats.members[0]!;
    expect(back.stats.titles.m0!.titleId).toBe(r.stats.titles[first.id]!.titleId);
    expect(back.ai.members.m0!.vibe).toEqual(w.ai.members[first.id]!.vibe);
    expect(back.ai.members.m0!.song?.songId).toBe(w.ai.members[first.id]!.song?.songId);
    expect(back.meta).toEqual(r.meta);
    // every id reference resolves
    const ids = new Set(back.stats.members.map((m) => m.id));
    for (const l of back.stats.group.leaderboard) expect(ids.has(l.memberId)).toBe(true);
  });

  it('leaks no phone numbers and no message text', async () => {
    const { raw, r, json } = await demo();
    const phones = raw.senders.filter((s) => s.isPhoneNumber);
    expect(phones.length).toBeGreaterThan(0);
    for (const p of phones) {
      expect(json).not.toContain(p.id);
      expect(json).not.toContain(p.id.replace(/\D/g, ''));
    }
    for (const m of r.aiInput.members) for (const s of m.samples) if (s.length > 25) expect(json).not.toContain(JSON.stringify(s).slice(1, -1));
    expect(JSON.parse(json).stats.members.every((m: { firstMessage: { text: string } | null }) => !m.firstMessage?.text)).toBe(true);
  });

  it('keeps first-message text only when "show message text" was on', async () => {
    const { r, json } = await demo(true);
    const firstText = r.stats.members.find((m) => m.firstMessage?.text)?.firstMessage?.text;
    expect(firstText).toBeTruthy();
    expect(parseWrapped(json).stats.members.some((m) => m.firstMessage?.text === firstText)).toBe(true);
  });

  it('rejects anything malformed or tampered', async () => {
    const { json } = await demo();
    const bad = (mut: (o: any) => void) => {
      const o = JSON.parse(json);
      mut(o);
      return () => parseWrapped(JSON.stringify(o));
    };
    expect(() => parseWrapped('not json')).toThrow(WrappedFileError);
    expect(() => parseWrapped('{"format":"other"}')).toThrow(WrappedFileError);
    expect(() => parseWrapped('x'.repeat(2_000_001))).toThrow(WrappedFileError);
    expect(bad((o) => (o.version = 99))).toThrow(/different version/);
    expect(bad((o) => (o.stats.members[0].messages = 'lots'))).toThrow(WrappedFileError);
    expect(bad((o) => (o.stats.members[0].activity.hours = [1, 2]))).toThrow(WrappedFileError);
    expect(bad((o) => (o.stats.members[0].extra = 1))).toThrow(WrappedFileError);
    expect(bad((o) => (o.stats.members[0].id = '+919876543210'))).toThrow(WrappedFileError);
    expect(bad((o) => (o.stats.group.leaderboard[0].memberId = 'm999'))).toThrow(WrappedFileError);
    expect(bad((o) => (o.stats.members[0].rank = Number.POSITIVE_INFINITY))).toThrow(WrappedFileError); // JSON -> null
    expect(
      bad((o) => {
        const k = Object.keys(o.ai.members).find((id) => o.ai.members[id].song)!;
        o.ai.members[k].song.spotifyUrl = 'javascript:alert(1)';
      }),
    ).toThrow(WrappedFileError);
    expect(bad((o) => (o.ai.group.song = { ...o.ai.group.song, spotifyUrl: 'https://open.spotify.com.evil.test/search/x' }))).toThrow(WrappedFileError);
  });

  it('round-trips a one-on-one chat (no Text Twin)', async () => {
    const raw = parseChatText(buildDemoDm(2026), { fileName: 'WhatsApp Chat with Meera Iyer.txt' });
    const r = buildWrapped(raw, {}, 2026, { now: NOW });
    const ai = await computeFallbackAi(r.aiInput);
    const back = parseWrapped(serializeWrapped({ meta: r.meta, stats: r.stats, ai, roastLevel: 'mild', showText: true }));
    expect(back.stats.members).toHaveLength(2);
    expect(Object.values(back.ai.members).every((m) => m.twin === null)).toBe(true);
    expect(back.roastLevel).toBe('mild');
  });

  it('trims a very long first message so the file still opens', async () => {
    const { w } = await demo(true);
    const long = { ...w, stats: { ...w.stats, members: w.stats.members.map((m, i) => (i === 0 && m.firstMessage ? { ...m, firstMessage: { ...m.firstMessage, kind: 'text' as const, text: 'a'.repeat(9000) } } : m)) } };
    expect(parseWrapped(serializeWrapped(long)).stats.members[0]!.firstMessage!.text).toHaveLength(5000);
  });

  it('builds an ASCII file name', () => {
    expect(wrappedFileName('Chai & Chaos', 2026)).toBe('wrapped-2026-chai-and-chaos.json');
    expect(wrappedFileName('\u{1F525}\u{1F525}', 2026)).toBe('wrapped-2026.json');
  });
});
