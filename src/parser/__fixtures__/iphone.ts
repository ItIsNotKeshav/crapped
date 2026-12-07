/* Made-up iPhone exports. All names, numbers and text are fictional. */
import { LRM as L, NNBSP as P, PHONE } from './chars';

/**
 * DD/MM/YY, 12h. System lines are attributed to the group name ("Goa Gang") with a U+200E
 * marker; attachment lines start with U+200E before "[".
 */
export const IOS_GROUP_12H_DMY = [
  `[01/01/26, 12:00:00${P}AM] Goa Gang: ${L}Messages and calls are end-to-end encrypted. No one outside of this chat, not even WhatsApp, can read or listen to them.`,
  `[01/01/26, 12:00:00${P}AM] Goa Gang: ${L}Aarav Mehta created group \u{201C}Goa Gang\u{201D}`,
  `[01/01/26, 12:00:01${P}AM] Goa Gang: ${L}Aarav Mehta added you`,
  `[01/01/26, 12:05:10${P}AM] Aarav Mehta: Happy new year!`,
  `${L}[02/01/26, 9:15:02${P}PM] Meera Iyer: ${L}image omitted`,
  `[13/01/26, 8:30:00${P}AM] Kabir Shah: Line one`,
  `Line two`,
  `[14/01/26, 10:00:00${P}AM] Kabir Shah: ${L}This message was deleted.`,
  `[14/01/26, 10:05:00${P}AM] Meera Iyer: ${L}You deleted this message.`,
  `[15/01/26, 6:00:00${P}PM] Kabir Shah: See you at 6 ${L}<This message was edited>`,
  `[20/01/26, 10:00:00${P}AM] Goa Gang: ${L}Aarav Mehta changed the subject from \u{201C}Goa: plans\u{201D} to \u{201C}Goa Gang\u{201D}`,
  `[20/01/26, 10:01:00${P}AM] Goa Gang: ${L}Aarav Mehta changed this group's icon`,
  `[21/01/26, 11:11:00${P}AM] Goa Gang: ${L}Kabir Shah left`,
  `[22/01/26, 11:12:00${P}AM] Goa Gang: ${L}Aarav Mehta removed Zoya Khan`,
  `[23/01/26, 9:00:00${P}PM] Goa Gang: ${L}Aarav Mehta pinned a message`,
  `[24/01/26, 9:00:00${P}PM] Goa Gang: ${L}Aarav Mehta did something brand new`,
  `${L}[25/01/26, 1:00:00${P}PM] ${PHONE}: ${L}Location: https://maps.google.com/?q=15.5,73.8`,
  `[26/01/26, 7:30:00${P}PM] Meera Iyer: Goa Gang: best group name`,
].join('\n');

/** M/D/YY, 24h with seconds. */
export const IOS_24H_MDY = [
  `[3/14/26, 21:15:02] Aarav Mehta: pi day`,
  `[3/14/26, 23:59:59] Meera Iyer: almost midnight`,
  `[3/15/26, 00:00:00] Kabir Shah: midnight`,
].join('\n');

/** 1:1 chat: the encryption notice is attributed to the contact, who is also a real sender. */
export const IOS_ONE_TO_ONE = [
  `[05/01/26, 10:00:00 AM] Zoya Khan: ${L}Messages and calls are end-to-end encrypted. No one outside of this chat, not even WhatsApp, can read or listen to them.`,
  `[05/01/26, 10:01:00 AM] Zoya Khan: Hey! Free on 14/01?`,
  `[05/01/26, 10:02:00 AM] Rohan Das: Hi Zoya`,
  `[05/01/26, 10:03:00 AM] Zoya Khan: ${L}Missed voice call`,
  `[15/01/26, 10:04:00 AM] Rohan Das: I left early`,
].join('\n');

/** The U+200E markers were stripped (e.g. the file was re-saved): fall back to known phrases. */
export const IOS_STRIPPED_MARKERS = [
  `[01/01/26, 12:00:00 AM] Goa Gang: Messages and calls are end-to-end encrypted. No one outside of this chat, not even WhatsApp, can read or listen to them.`,
  `[01/01/26, 12:00:01 AM] Goa Gang: Aarav Mehta added Meera Iyer`,
  `[13/01/26, 8:00:00 AM] Aarav Mehta: hello`,
  `[14/01/26, 8:00:00 AM] Goa Gang: Meera Iyer left`,
].join('\n');

/** Media variants, without media ("omitted") and with media ("<attached: ...>"). */
export const IOS_MEDIA = [
  `${L}[02/01/26, 9:15:00 PM] Meera Iyer: ${L}image omitted`,
  `${L}[02/01/26, 9:15:01 PM] Meera Iyer: ${L}video omitted`,
  `${L}[02/01/26, 9:15:02 PM] Meera Iyer: ${L}audio omitted`,
  `${L}[02/01/26, 9:15:03 PM] Meera Iyer: ${L}sticker omitted`,
  `${L}[02/01/26, 9:15:04 PM] Meera Iyer: ${L}GIF omitted`,
  `${L}[02/01/26, 9:15:05 PM] Meera Iyer: ${L}Contact card omitted`,
  `${L}[02/01/26, 9:15:06 PM] Meera Iyer: Itinerary.pdf \u{2022} ${L}2 pages ${L}document omitted`,
  `${L}[02/01/26, 9:15:07 PM] Meera Iyer: ${L}view once photo omitted`,
  `${L}[02/01/26, 9:16:00 PM] Meera Iyer: ${L}<attached: 00000012-PHOTO-2026-01-02-21-16-00.jpg>`,
  `${L}[02/01/26, 9:16:01 PM] Meera Iyer: ${L}<attached: 00000013-VIDEO-2026-01-02-21-16-01.mp4>`,
  `${L}[02/01/26, 9:16:02 PM] Meera Iyer: ${L}<attached: 00000014-AUDIO-2026-01-02-21-16-02.opus>`,
  `${L}[02/01/26, 9:16:03 PM] Meera Iyer: ${L}<attached: 00000015-AUDIO-2026-01-02-21-16-03.m4a>`,
  `${L}[02/01/26, 9:16:04 PM] Meera Iyer: ${L}<attached: 00000016-STICKER-2026-01-02-21-16-04.webp>`,
  `${L}[02/01/26, 9:16:05 PM] Meera Iyer: ${L}<attached: 00000017-GIF-2026-01-02-21-16-05.mp4>`,
  `${L}[02/01/26, 9:16:06 PM] Meera Iyer: ${L}<attached: 00000018-Itinerary.pdf>`,
  `${L}[02/01/26, 9:16:07 PM] Meera Iyer: ${L}<attached: 00000019-Aarav Mehta.vcf>`,
  `${L}[02/01/26, 9:16:08 PM] Meera Iyer: ${L}Location: https://maps.google.com/?q=15.5,73.8`,
  `[13/01/26, 9:17:00 PM] Meera Iyer: plain text`,
].join('\n');
