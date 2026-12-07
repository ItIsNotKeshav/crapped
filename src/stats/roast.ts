import type { RoastLevel, RoastVars, TitleAssignment, TitleDef, TitleId, TitlesFile } from '../types';
import { hashString } from './util';

export function pickTitleDef(titles: TitlesFile, id: TitleId): TitleDef | undefined {
  return titles.titles.find((t) => t.id === id);
}

/** Wording used when a template asks for a var the assignment does not have. */
const FALLBACK_VARS: Record<keyof RoastVars, string> = {
  name: 'this one',
  n: 'so many',
  pct: 'way too much', // "{pct}%" -> "way too much" (the % is dropped)
  t: 'forever',
  rank: 'top',
  total: 'so many',
  group: 'the group',
};

const PLACEHOLDER_RE = /\{\s*([A-Za-z_][A-Za-z0-9_]*)\s*\}(\s?%)?/g;

function isKnownVar(key: string): key is keyof RoastVars {
  return Object.prototype.hasOwnProperty.call(FALLBACK_VARS, key);
}

/** True when position `i` of `s` starts a sentence (start of string, or after . ! ? and whitespace). */
function atSentenceStart(s: string, i: number): boolean {
  let j = i - 1;
  while (j >= 0 && /\s/.test(s.charAt(j))) j--;
  return j < 0 || /[.!?\n]/.test(s.charAt(j));
}

function capitalise(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function usable(list: readonly string[] | undefined): string[] {
  return (list ?? []).filter((t): t is string => typeof t === 'string' && t.trim() !== '');
}

/**
 * Fills a roast template for an assignment.
 *  - Template = def.roasts[level][seed mod count]; seed defaults to a hash of memberId + titleId
 *    so the same member keeps the same roast across renders.
 *  - An empty level falls back to the other level; if both are empty, the title trigger is used.
 *  - `{key}` is replaced from assignment.vars. Missing known vars get neutral wording
 *    (capitalised at a sentence start); unknown placeholders are removed. Output never
 *    contains a `{placeholder}`.
 */
export function renderRoast(def: TitleDef, assignment: TitleAssignment, level: RoastLevel, seed?: number): string {
  const other: RoastLevel = level === 'savage' ? 'mild' : 'savage';
  let templates = usable(def.roasts?.[level]);
  if (templates.length === 0) templates = usable(def.roasts?.[other]);
  if (templates.length === 0) return def.trigger || def.name;

  const s = seed ?? hashString(`${assignment.memberId}|${assignment.titleId}`);
  const idx = ((Math.floor(Number.isFinite(s) ? s : 0) % templates.length) + templates.length) % templates.length;
  const template = templates[idx]!;

  let removed = false;
  const out = template.replace(PLACEHOLDER_RE, (_match, key: string, percent: string | undefined, offset: number) => {
    const value = isKnownVar(key) ? assignment.vars[key] : undefined;
    if (value !== undefined && value !== '') return value + (percent ?? '');
    if (!isKnownVar(key)) {
      removed = true;
      return '';
    }
    let fallback = FALLBACK_VARS[key];
    if (atSentenceStart(template, offset)) fallback = capitalise(fallback);
    // drop the % after a missing pct ("way too much%" reads badly); keep it for other keys
    const keepPercent = key === 'pct' ? '' : (percent ?? '');
    return fallback + keepPercent;
  });

  if (!removed) return out;
  // tidy up after removed placeholders: double spaces and spaces before punctuation
  return out.replace(/[ \t]{2,}/g, ' ').replace(/ +([,.!?;:])/g, '$1').trim();
}
