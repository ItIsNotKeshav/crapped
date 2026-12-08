import type { Message } from '../types';

/** More than this many identical messages in a row from one sender is spam. */
export const SPAM_RUN_MAX = 30;

/** Identity of a text message for spam runs: case, spacing and emoji presentation ignored. */
function spamKey(m: Message): string | null {
  if (m.kind !== 'text' || !m.text) return null;
  const t = m.text.replace(/\u{FE0F}/gu, '').trim().toLowerCase().replace(/\s+/g, ' ');
  return t ? `${m.sender}\u{0}${t}` : null;
}

/**
 * Collapses spam: a run of more than SPAM_RUN_MAX consecutive identical text messages from the
 * same sender keeps only its first message, so pasted floods don't skew counts, words or emojis.
 * Any other message (another sender, different text, media) ends a run. Order is preserved.
 */
export function dropSpamRuns(messages: readonly Message[]): Message[] {
  const out: Message[] = [];
  let key: string | null = null;
  let len = 0;
  const close = () => {
    if (len > SPAM_RUN_MAX) out.length -= len - 1;
  };
  for (const m of messages) {
    const k = spamKey(m);
    if (k !== null && k === key) {
      len++;
    } else {
      close();
      key = k;
      len = 1;
    }
    out.push(m);
  }
  close();
  return out;
}
