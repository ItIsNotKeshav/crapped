import type { MediaType, MessageKind, SystemEventType } from '../types';

/* ------------------------------------------------------------------ */
/* System lines                                                        */
/* ------------------------------------------------------------------ */

/**
 * Ordered rules: the first match wins. Subject/created/icon/description/settings come before
 * the generic join/leave/removed rules because a group subject can contain words like "added".
 * These run only on text already known to be system-ish (Android lines without "Name: ",
 * iPhone lines carrying the U+200E marker), so they can afford to be fairly loose.
 */
const SYSTEM_RULES: ReadonlyArray<readonly [RegExp, SystemEventType]> = [
  [/end-to-end encrypted|secured with end-to-end encryption/i, 'encryption'],
  [/^.+? changed (?:the subject|the group subject|the group name|this group['\u{2019}]s name)\b/iu, 'subject'],
  [/^.+? created (?:group|this group|the group|community)\b/i, 'created'],
  [/^.+? (?:changed|deleted|removed|updated) (?:this|the) group(?:['\u{2019}]s)? (?:icon|photo|picture|image)\b/iu, 'icon'],
  [/^.+? (?:changed|deleted|removed|updated) (?:this|the) group(?:['\u{2019}]s)? description\b/iu, 'description'],
  [
    /^.+? changed (?:their|his|her|your) (?:phone )?number\b|^.+? changed to \+?\d[\d\s().-]{5,}\d\.?$/i,
    'number-change',
  ],
  [
    /group['\u{2019}]s settings|changed the settings|disappearing messages|message timer|admin approval|(?:now|no longer) an admin|reset this group['\u{2019}]s invite link|only admins can|all (?:members|participants) can/iu,
    'settings',
  ],
  [/^.+? removed .+|^.+? (?:was|were) removed\b/i, 'removed'],
  [/^.+? (?:added|invited) .+|^.+? joined\b|^.+? (?:was|were) added\b/i, 'join'],
  [/^.+? left(?: the group| the community)?\.?$/i, 'leave'],
  [
    /security code|pinned a message|unpinned|(?:missed )?(?:group )?(?:voice|video) call\b|blocked this (?:contact|business)|unblocked this|business account|tap to (?:learn more|change|call back)/i,
    'other',
  ],
];

/** Classify a system line. Returns null when no known pattern matches. */
export function classifySystemText(text: string): SystemEventType | null {
  for (const [re, type] of SYSTEM_RULES) {
    if (re.test(text)) return type;
  }
  return null;
}

/**
 * Phrases distinctive enough to be treated as system lines in the iPhone "Name: text" layout
 * even when the U+200E marker was lost (e.g. the file was re-saved by an editor).
 */
const STRONG_SYSTEM_RE =
  /^(?:messages and calls are end-to-end encrypted|messages to this (?:group|chat) are now secured with end-to-end encryption)|^.+? created group ["\u{201C}]|^.+? changed the subject (?:from ["\u{201C}].*["\u{201D}] )?to ["\u{201C}]/iu;

export function isStrongSystemText(text: string): boolean {
  return STRONG_SYSTEM_RE.test(text);
}

const SUBJECT_TITLE_RE =
  /(?:changed the subject|changed the group name|created group)(?: from ["\u{201C}].*?["\u{201D}])?(?: to)? ["\u{201C}](.+)["\u{201D}]\s*$/iu;

/** Group name from a subject/created system line, if present. */
export function subjectFromSystemText(text: string): string | undefined {
  const name = SUBJECT_TITLE_RE.exec(text)?.[1]?.trim();
  return name ? name : undefined;
}

/* ------------------------------------------------------------------ */
/* Media                                                               */
/* ------------------------------------------------------------------ */

const MEDIA_OMITTED_RE = /^<media omitted>$/i;
/** Android "with media": `IMG-20260312-WA0001.jpg (file attached)` (caption may follow on the next lines). */
const FILE_ATTACHED_RE = /^(.+?\.[a-z0-9]{1,6}) \(file attached\)$/i;
/** iPhone "with media": `<attached: 00000012-PHOTO-2026-03-12-21-15-02.jpg>`. */
const IOS_ATTACHED_RE = /^<attached: ([^>]+)>$/i;
/** iPhone "without media": `image omitted`, `GIF omitted`, `Contact card omitted`, ... */
const OMITTED_RE =
  /^(?:view once )?(image|photo|video|video note|audio|voice message|sticker|gif|document|contact card)s? omitted$/i;
/** iPhone documents: `Itinerary.pdf (U+2022 bullet) 2 pages document omitted` (U+200E already stripped). */
const DOC_OMITTED_RE = /^\S.*\.[a-z0-9]{1,6}\b.* document omitted$/i;
const LOCATION_RE = /^location: https?:\/\/\S+$/i;

const OMITTED_TYPES: Readonly<Record<string, MediaType>> = {
  image: 'photo',
  photo: 'photo',
  video: 'video',
  'video note': 'video',
  audio: 'audio',
  'voice message': 'voice',
  sticker: 'sticker',
  gif: 'gif',
  document: 'document',
  'contact card': 'contact',
};

/** Android file names: IMG-/VID-/PTT-/AUD-/STK-/DOC- prefixes; other files are documents, .vcf are contacts. */
function mediaTypeFromAndroidFile(name: string): MediaType {
  const prefix = /^(IMG|VID|PTT|AUD|STK|DOC)-/i.exec(name)?.[1]?.toUpperCase();
  switch (prefix) {
    case 'IMG':
      return 'photo';
    case 'VID':
      return 'video';
    case 'PTT':
      return 'voice';
    case 'AUD':
      return 'audio';
    case 'STK':
      return 'sticker';
    case 'DOC':
      return 'document';
  }
  return /\.vcf$/i.test(name) ? 'contact' : 'document';
}

/**
 * iPhone file names: `<seq>-<KIND>-<date>.<ext>`. AUDIO with .opus is how WhatsApp stores voice
 * notes (shared audio files keep their own format, e.g. .m4a/.mp3), so it maps to 'voice'.
 */
function mediaTypeFromIosFile(name: string): MediaType {
  const kind = /^\d+-([A-Z]+)-/i.exec(name)?.[1]?.toUpperCase();
  switch (kind) {
    case 'PHOTO':
      return 'photo';
    case 'VIDEO':
      return 'video';
    case 'AUDIO':
      return /\.opus$/i.test(name) ? 'voice' : 'audio';
    case 'STICKER':
      return 'sticker';
    case 'GIF':
      return 'gif';
    case 'CONTACT':
      return 'contact';
  }
  return /\.vcf$/i.test(name) ? 'contact' : 'document';
}

/**
 * Detect a media placeholder. `first` is the trimmed first line, `whole` the full message.
 * Returns null for normal text.
 */
export function classifyMedia(first: string, whole: string): MediaType | null {
  if (first.length > 300) return null;
  if (MEDIA_OMITTED_RE.test(first)) return 'unknown';
  let m = FILE_ATTACHED_RE.exec(first);
  if (m?.[1]) return mediaTypeFromAndroidFile(m[1]);
  m = IOS_ATTACHED_RE.exec(first);
  if (m?.[1]) return mediaTypeFromIosFile(m[1].trim());
  m = OMITTED_RE.exec(first);
  if (m?.[1]) return OMITTED_TYPES[m[1].toLowerCase()] ?? 'unknown';
  if (DOC_OMITTED_RE.test(first)) return 'document';
  if (LOCATION_RE.test(first) && first === whole) return 'location';
  // Android polls: "POLL:" then the question and "OPTION: x (n votes)" lines.
  if (first === 'POLL:' || (first.startsWith('POLL:') && whole.includes('\nOPTION:'))) return 'poll';
  // Android exports write view-once media as the literal text "null".
  if (whole === 'null') return 'unknown';
  return null;
}

/* ------------------------------------------------------------------ */
/* Deleted, edited, links                                              */
/* ------------------------------------------------------------------ */

const DELETED_RE = /^(?:this message was deleted(?: by (?:an )?admin\b.*)?|you deleted this message(?: as admin)?)\.?$/i;
const EDITED_TEST_RE = /<this message was edited>/i;
const EDITED_STRIP_RE = /[ \t]*<this message was edited>/gi;

/** http(s):// URLs and bare www. URLs. A "https://www..." URL counts once. */
const LINK_RE = /\bhttps?:\/\/[^\s<>"]+|(?<![\w@./-])www\.[^\s<>"]+/gi;

export function countLinks(text: string): number {
  if (text.length < 4) return 0;
  const m = text.match(LINK_RE);
  return m ? m.length : 0;
}

export interface BodyInfo {
  kind: MessageKind;
  text: string;
  media?: MediaType;
  edited?: boolean;
  links?: number;
}

/** Classify a full (cleaned, joined, trimmed) message body. */
export function classifyBody(input: string): BodyInfo {
  let text = input;
  let edited = false;
  if (text.indexOf('<') !== -1 && EDITED_TEST_RE.test(text)) {
    text = text.replace(EDITED_STRIP_RE, '').trim();
    edited = true;
  }

  const nl = text.indexOf('\n');
  const first = nl === -1 ? text : text.slice(0, nl).trim();
  const media = classifyMedia(first, text);
  let info: BodyInfo;
  if (media !== null) {
    info = { kind: 'media', text: '', media };
  } else if (text.length < 60 && DELETED_RE.test(text)) {
    info = { kind: 'deleted', text: '' };
  } else {
    info = { kind: 'text', text };
    const links = countLinks(text);
    if (links > 0) info.links = links;
  }
  if (edited) info.edited = true;
  return info;
}
