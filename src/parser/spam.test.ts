import { describe, expect, it } from 'vitest';
import type { Message } from '../types';
import { dropSpamRuns, SPAM_RUN_MAX } from './spam';

let ts = 0;
const m = (sender: string, text: string, kind: Message['kind'] = 'text'): Message =>
  ({ ts: ts++, sender, text, kind }) as Message;
const many = (n: number, sender: string, text: string) => Array.from({ length: n }, () => m(sender, text));

describe('dropSpamRuns', () => {
  it('collapses more than SPAM_RUN_MAX identical messages in a row to the first', () => {
    const flood = many(SPAM_RUN_MAX + 1, 'a', 'gm');
    const out = dropSpamRuns([m('b', 'hi'), ...flood, m('b', 'stop')]);
    expect(out.map((x) => x.text)).toEqual(['hi', 'gm', 'stop']);
    expect(out[1]).toBe(flood[0]);
  });

  it('keeps runs at the limit', () => {
    expect(dropSpamRuns(many(SPAM_RUN_MAX, 'a', 'gm'))).toHaveLength(SPAM_RUN_MAX);
  });

  it('ignores case, spacing and emoji presentation', () => {
    const variants = Array.from({ length: 40 }, (_, i) => m('a', i % 2 ? ' LOL ' : 'lol'));
    expect(dropSpamRuns(variants)).toHaveLength(1);
  });

  it('is broken by another sender, different text or media', () => {
    const half = (s: string) => many(20, 'a', s);
    expect(dropSpamRuns([...half('x'), m('b', 'x'), ...half('x')])).toHaveLength(41);
    expect(dropSpamRuns([...half('x'), m('a', '', 'media'), ...half('x')])).toHaveLength(41);
    expect(dropSpamRuns([...many(31, 'a', 'x'), ...many(31, 'b', 'x')])).toHaveLength(2);
  });

  it('never collapses media', () => {
    expect(dropSpamRuns(Array.from({ length: 50 }, () => m('a', '', 'media')))).toHaveLength(50);
  });
});
