export type ParseErrorCode = 'no-chat-file' | 'empty' | 'unrecognised-format' | 'unsupported-file';

/** Default, user-safe messages. They never contain chat content. */
const DEFAULT_MESSAGES: Record<ParseErrorCode, string> = {
  'no-chat-file': 'The zip does not contain a WhatsApp chat .txt file.',
  empty: 'The chat file is empty.',
  'unrecognised-format': 'This does not look like a WhatsApp chat export.',
  'unsupported-file': 'Unsupported file. Upload the .txt or .zip created by WhatsApp "Export chat".',
};

/**
 * Error thrown by the parsing layer. `code` is the stable, machine-readable part.
 * Note: when posted across a Worker boundary only `name`/`message` survive structured
 * cloning, so the worker wrapper should forward `code` explicitly.
 */
export class ParseError extends Error {
  readonly code: ParseErrorCode;

  constructor(code: ParseErrorCode, message?: string) {
    super(message ?? DEFAULT_MESSAGES[code]);
    this.name = 'ParseError';
    this.code = code;
  }
}
