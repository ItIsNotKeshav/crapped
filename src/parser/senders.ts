import type { Message, RawChat, SenderInfo, SenderMap } from '../types';
import { isPhoneNumber, maskPhoneNumber } from './phone';

export type SenderDescriptor = Omit<SenderInfo, 'messageCount'>;

/** SenderInfo for a raw export name: id stays raw (unmasked) so merges work; display is masked. */
export function describeSender(id: string): SenderDescriptor {
  const phone = isPhoneNumber(id);
  return { id, displayName: phone ? maskPhoneNumber(id) : id, isPhoneNumber: phone };
}

/**
 * Count messages per sender and return SenderInfo sorted by messageCount desc
 * (ties keep first-appearance order). Senders with no messages are not listed.
 */
export function countSenders(
  messages: readonly Message[],
  describe: (id: string) => SenderDescriptor = describeSender,
): SenderInfo[] {
  const counts = new Map<string, number>();
  for (const m of messages) counts.set(m.sender, (counts.get(m.sender) ?? 0) + 1);
  const out: SenderInfo[] = [];
  for (const [id, messageCount] of counts) {
    const d = describe(id);
    out.push({ id, displayName: d.displayName, isPhoneNumber: d.isPhoneNumber, messageCount });
  }
  // Array.prototype.sort is stable, so ties stay in first-appearance order.
  out.sort((x, y) => y.messageCount - x.messageCount);
  return out;
}

/**
 * Apply the user's merge/rename map. Pure: returns a new RawChat, the input is untouched.
 *
 * - Key: original sender id. Value: target display name (trimmed; empty or identical = no-op).
 * - Senders mapped to the same name merge into one sender whose id AND displayName are that name.
 *   If the name equals an existing unmapped sender's id, they merge into that sender.
 * - The map is applied once (not transitively): {A: 'B', B: 'C'} moves A to "B" and B to "C".
 * - Unmapped senders keep their id, displayName and isPhoneNumber.
 */
export function applySenderMap(raw: RawChat, map: SenderMap): RawChat {
  const target = new Map<string, string>();
  const known = new Map<string, SenderInfo>();
  for (const s of raw.senders) {
    known.set(s.id, s);
    if (!Object.hasOwn(map, s.id)) continue;
    const value = map[s.id];
    const name = typeof value === 'string' ? value.trim() : '';
    if (name !== '' && name !== s.id) target.set(s.id, name);
  }
  if (target.size === 0) return { ...raw, senders: raw.senders.map((s) => ({ ...s })) };

  const renamedTo = new Set(target.values());
  const messages = raw.messages.map((m) => {
    const to = target.get(m.sender);
    return to === undefined ? m : { ...m, sender: to };
  });

  const describe = (id: string): SenderDescriptor => {
    const existing = known.get(id);
    // An unmapped sender keeps its info, even when others are merged into it.
    if (existing && !target.has(id)) {
      return { id, displayName: existing.displayName, isPhoneNumber: existing.isPhoneNumber };
    }
    if (renamedTo.has(id)) return { id, displayName: id, isPhoneNumber: false };
    return describeSender(id);
  };

  return { ...raw, messages, senders: countSenders(messages, describe) };
}
