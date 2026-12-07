/** Invisible characters used in the fixtures, spelled out so they are visible in review. */
export const LRM = '\u{200E}'; // left-to-right mark (iPhone system/media marker)
export const NNBSP = '\u{202F}'; // narrow no-break space (before am/pm in newer exports)
export const NBSP = '\u{A0}';
export const LRE = '\u{202A}'; // left-to-right embedding (wraps phone numbers)
export const PDF = '\u{202C}'; // pop directional formatting
export const BOM = '\u{FEFF}';

/** A made-up unsaved number as WhatsApp writes it, wrapped in direction marks. */
export const PHONE_RAW = '+91 98765 43210';
export const PHONE = `${LRE}${PHONE_RAW}${PDF}`;
export const PHONE_MASKED = '+91 98\u{2022}\u{2022}\u{2022}\u{2022}\u{2022}210';
