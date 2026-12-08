/**
 * Parsing layer public API. Pure, DOM-free and synchronous except for file reading,
 * so everything here can run inside a Web Worker. Nothing here logs message text or
 * touches storage APIs.
 *
 *   const { text, fileName } = await readChatFile(file);
 *   const raw = parseChatText(text, { fileName });          // all years
 *   // if raw.ambiguousDateOrder: ask the user, then parseChatText(text, { fileName, dateOrder })
 *   const merged = applySenderMap(raw, userMap);            // optional merge/rename
 *   const sel = selectYear(merged);                         // current year, or { year } for fallback
 */
export { ParseError } from './errors';
export type { ParseErrorCode } from './errors';
export { readChatFile } from './readChatFile';
export { parseChatText } from './parseChatText';
export { applySenderMap } from './senders';
export { selectYear } from './selectYear';
export { dropSpamRuns, SPAM_RUN_MAX } from './spam';
export type { SelectYearOptions } from './selectYear';
export { maskPhoneNumber } from './phone';
