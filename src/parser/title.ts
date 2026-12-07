import { cleanLine } from './clean';

/**
 * Export file-name prefixes, e.g. "WhatsApp Chat with Goa Gang.txt" (Android, English),
 * "WhatsApp Chat - Goa Gang.zip" (iPhone), plus a few common localisations.
 */
const EXPORT_NAME_RE =
  /^(?:WhatsApp[ _-]?Chat(?:\s+with|\s+mit|\s+met|\s+avec|\s+con|\s+com|\s+-|\s+\u{2013})|Chat de WhatsApp con|Conversa do WhatsApp com|Discussion WhatsApp avec)\s+(.+)$/iu;

export function baseName(path: string): string {
  const i = Math.max(path.lastIndexOf('/'), path.lastIndexOf('\\'));
  return i === -1 ? path : path.slice(i + 1);
}

/**
 * Raw (unmasked) chat title from an export file name, or undefined.
 * Strips the extension and a browser duplicate suffix like " (1)".
 */
export function titleFromFileName(fileName: string | undefined): string | undefined {
  if (!fileName) return undefined;
  const base = cleanLine(baseName(fileName))
    .replace(/\.(?:txt|zip)$/i, '')
    .replace(/\s*\(\d+\)$/, '')
    .trim();
  const name = EXPORT_NAME_RE.exec(base)?.[1]?.trim();
  return name ? name : undefined;
}
