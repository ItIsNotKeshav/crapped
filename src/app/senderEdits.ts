/**
 * Setup-screen state for renaming and merging senders, and its translation into the
 * parser's SenderMap. Pure, so it is unit-tested without React.
 *
 * Model: every sender may have a `name` (rename draft, '' = keep) and a `mergeInto` (another
 * sender id). A merged sender takes the final name of the sender it was merged into (its "root").
 */
import type { SenderInfo, SenderMap } from '../types';

export interface SenderEdit {
  /** Rename draft; '' keeps the export name. */
  name: string;
  /** Id of the sender this one is merged into, or null. */
  mergeInto: string | null;
}

export type SenderEdits = Readonly<Record<string, SenderEdit>>;

export type SenderEditAction =
  | { type: 'rename'; id: string; name: string }
  | { type: 'merge'; id: string; into: string | null }
  | { type: 'reset' }
  /** Drop edits for ids that no longer exist (after a re-parse) and merges that point at them. */
  | { type: 'sync'; ids: readonly string[] };

export const NO_EDITS: SenderEdits = Object.freeze({});

/** Max length of a custom name. */
export const MAX_NAME_LENGTH = 40;

function editOf(edits: SenderEdits, id: string): SenderEdit {
  return Object.hasOwn(edits, id) ? (edits[id] as SenderEdit) : { name: '', mergeInto: null };
}

function withEdit(edits: SenderEdits, id: string, edit: SenderEdit): SenderEdits {
  const next: Record<string, SenderEdit> = { ...edits };
  if (edit.name === '' && edit.mergeInto === null) delete next[id];
  else next[id] = edit;
  return next;
}

/**
 * The sender `id` ends up as: follows mergeInto links. Cycle-safe (a cycle resolves to `id`).
 * `known` (optional) limits targets to existing senders.
 */
export function resolveRoot(edits: SenderEdits, id: string, known?: ReadonlySet<string>): string {
  const seen = new Set<string>([id]);
  let cur = id;
  for (;;) {
    const into = editOf(edits, cur).mergeInto;
    if (into === null || (known && !known.has(into))) return cur;
    if (seen.has(into)) return id;
    seen.add(into);
    cur = into;
  }
}

export function senderEditsReducer(state: SenderEdits, action: SenderEditAction): SenderEdits {
  switch (action.type) {
    case 'rename': {
      const name = action.name.slice(0, MAX_NAME_LENGTH);
      const cur = editOf(state, action.id);
      if (cur.name === name) return state;
      return withEdit(state, action.id, { ...cur, name });
    }
    case 'merge': {
      const cur = editOf(state, action.id);
      if (action.into === null) {
        if (cur.mergeInto === null) return state;
        return withEdit(state, action.id, { ...cur, mergeInto: null });
      }
      if (action.into === action.id) return state;
      // Merge into the target's root; refuse anything that would loop back to this sender.
      const root = resolveRoot(state, action.into);
      if (root === action.id) return state;
      let next = withEdit(state, action.id, { ...cur, mergeInto: root });
      // Senders that were merged into this one now follow it to the new root.
      for (const [id, e] of Object.entries(next)) {
        if (id !== action.id && e.mergeInto === action.id) next = withEdit(next, id, { ...e, mergeInto: root });
      }
      return next;
    }
    case 'reset':
      return Object.keys(state).length === 0 ? state : NO_EDITS;
    case 'sync': {
      const ids = new Set(action.ids);
      let changed = false;
      const next: Record<string, SenderEdit> = {};
      for (const [id, e] of Object.entries(state)) {
        if (!ids.has(id)) {
          changed = true;
          continue;
        }
        if (e.mergeInto !== null && !ids.has(e.mergeInto)) {
          changed = true;
          if (e.name !== '') next[id] = { name: e.name, mergeInto: null };
          continue;
        }
        next[id] = e;
      }
      return changed ? next : state;
    }
    default:
      return state;
  }
}

/** Final display name of a root sender (custom name, else its export display name). */
export function finalName(sender: SenderInfo, edits: SenderEdits): string {
  const custom = editOf(edits, sender.id).name.trim();
  return custom !== '' ? custom : sender.displayName;
}

export interface SenderGroup {
  root: SenderInfo;
  /** Name the merged person will have. */
  name: string;
  /** Senders merged into root (excluding root). */
  merged: SenderInfo[];
  /** Messages of root + merged. */
  total: number;
}

/** Roots with the senders merged into them, sorted by combined count desc. */
export function groupSenders(senders: readonly SenderInfo[], edits: SenderEdits): SenderGroup[] {
  const known = new Set(senders.map((s) => s.id));
  const byId = new Map(senders.map((s) => [s.id, s] as const));
  const groups = new Map<string, SenderGroup>();
  for (const s of senders) {
    const rootId = resolveRoot(edits, s.id, known);
    const root = byId.get(rootId) ?? s;
    let g = groups.get(root.id);
    if (!g) {
      g = { root, name: finalName(root, edits), merged: [], total: 0 };
      groups.set(root.id, g);
    }
    if (s.id !== root.id) g.merged.push(s);
    g.total += s.messageCount;
  }
  return [...groups.values()].sort((a, b) => b.total - a.total);
}

/**
 * Names used by more than one root after renaming (case-insensitive). Those people will be
 * merged by the parser, so the UI warns about them.
 */
export function duplicateNames(senders: readonly SenderInfo[], edits: SenderEdits): Set<string> {
  const counts = new Map<string, number>();
  for (const g of groupSenders(senders, edits)) {
    const key = g.name.trim().toLowerCase();
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const out = new Set<string>();
  for (const [k, n] of counts) if (n > 1) out.add(k);
  return out;
}

/**
 * SenderMap for applySenderMap:
 *  - renamed root R: every sender in R's group (R included) -> R's custom name;
 *  - merged member M of an unrenamed root R: M -> R.id (merges into R, which keeps its own,
 *    possibly masked, display name);
 *  - untouched senders are left out.
 */
export function buildSenderMap(senders: readonly SenderInfo[], edits: SenderEdits): SenderMap {
  const known = new Set(senders.map((s) => s.id));
  const map: Record<string, string> = {};
  for (const s of senders) {
    const rootId = resolveRoot(edits, s.id, known);
    const custom = editOf(edits, rootId).name.trim();
    if (custom !== '') {
      if (custom !== s.id) map[s.id] = custom;
    } else if (rootId !== s.id) {
      map[s.id] = rootId;
    }
  }
  return map;
}

/** Senders that `id` may be merged into: every other root (senders not merged into anyone). */
export function mergeTargets(senders: readonly SenderInfo[], edits: SenderEdits, id: string): SenderInfo[] {
  const known = new Set(senders.map((s) => s.id));
  return senders.filter((s) => s.id !== id && resolveRoot(edits, s.id, known) === s.id);
}
