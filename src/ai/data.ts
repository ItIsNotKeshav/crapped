/**
 * Bundled vibe content (src/data/vibes.json), validated once. Songs are NOT imported here:
 * they always come from loadSongCatalogue() in ./songs.ts.
 * Imported by client.ts; the worker receives content in the run message instead.
 */
import vibes from '../data/vibes.json';
import { sanitizeVibes } from './content';

export const AI_VIBES = sanitizeVibes(vibes);
