/**
 * Content (vibes + song catalogue) as consumed by the AI. Validation is defensive so a
 * malformed entry in the data files degrades results instead of crashing the AI step.
 * This module does NOT import any JSON itself (see ./data.ts and the loader in ./songs.ts),
 * so tests can inject fixtures.
 */
import type { SongsFile, VibeDef, VibeId, VibesFile } from '../types';
import { VIBE_IDS } from '../types';
import { mergeSongFiles } from './songs';

export interface AiContent {
  vibes: VibesFile;
  /** The merged song catalogue (see loadSongCatalogue in ./songs.ts). */
  songs: SongsFile;
}

function strings(x: unknown): string[] {
  return Array.isArray(x) ? x.filter((s): s is string => typeof s === 'string' && s.trim().length > 0) : [];
}

function defaultLabel(id: VibeId): string {
  return id.charAt(0).toUpperCase() + id.slice(1);
}

function sanitizeVibe(raw: unknown): VibeDef | null {
  if (!raw || typeof raw !== 'object') return null;
  const v = raw as Partial<VibeDef>;
  if (typeof v.id !== 'string' || !(VIBE_IDS as string[]).includes(v.id)) return null;
  const id = v.id as VibeId;
  return {
    id,
    label: typeof v.label === 'string' && v.label.trim() ? v.label.trim() : defaultLabel(id),
    emoji: typeof v.emoji === 'string' ? v.emoji : '',
    description: typeof v.description === 'string' ? v.description : '',
    examples: strings(v.examples),
    keywords: strings(v.keywords).map((k) => k.toLowerCase()),
    emojis: strings(v.emojis),
  };
}

/** One VibeDef per VibeId, in VIBE_IDS order (missing vibes get an empty placeholder). */
export function sanitizeVibes(raw: unknown): VibesFile {
  const list = (raw as { vibes?: unknown } | null | undefined)?.vibes;
  const byId = new Map<VibeId, VibeDef>();
  if (Array.isArray(list)) {
    for (const r of list) {
      const v = sanitizeVibe(r);
      if (v && !byId.has(v.id)) byId.set(v.id, v);
    }
  }
  return {
    version: 1,
    vibes: VIBE_IDS.map(
      (id) => byId.get(id) ?? { id, label: defaultLabel(id), emoji: '', description: '', examples: [], keywords: [], emojis: [] },
    ),
  };
}

/**
 * Validated content. `songs` may be one SongsFile or several (they are merged, ids deduped).
 */
export function sanitizeContent(raw: { vibes?: unknown; songs?: unknown }): AiContent {
  const songFiles = Array.isArray(raw.songs) ? raw.songs : [raw.songs];
  return { vibes: sanitizeVibes(raw.vibes), songs: { version: 1, songs: mergeSongFiles(songFiles) } };
}

export function vibeDef(content: AiContent, id: VibeId): VibeDef {
  const v = content.vibes.vibes.find((x) => x.id === id);
  return v ?? { id, label: defaultLabel(id), emoji: '', description: '', examples: [], keywords: [], emojis: [] };
}
