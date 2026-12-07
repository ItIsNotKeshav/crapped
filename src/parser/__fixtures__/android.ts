/* Made-up Android exports. All names, numbers and text are fictional. */
import { NNBSP as P, PHONE } from './chars';

/** en-IN style: DD/MM/YY, 12h with U+202F before am/pm. Group chat with system lines. */
export const ANDROID_GROUP_12H_DMY = [
  `01/01/26, 12:00${P}am - Messages and calls are end-to-end encrypted. No one outside of this chat, not even WhatsApp, can read or listen to them. Tap to learn more.`,
  `01/01/26, 12:00${P}am - Aarav Mehta created group "Goa: 2026"`,
  `01/01/26, 12:01${P}am - Aarav Mehta added Meera Iyer`,
  `01/01/26, 12:01${P}am - Aarav Mehta added Kabir Shah`,
  `01/01/26, 12:05${P}am - Aarav Mehta: Happy new year folks!`,
  `02/01/26, 9:15${P}pm - Meera Iyer: Packing list:`,
  `- sunscreen`,
  ``,
  `- hats: two each`,
  `13/01/26, 8:30${P}am - ${PHONE} joined using this group's invite link`,
  `13/01/26, 8:31${P}am - ${PHONE}: hi all, plan is at https://example.com/plan and www.example.org`,
  `14/02/26, 12:30${P}pm - Meera Iyer: <Media omitted>`,
  `14/02/26, 12:45${P}pm - Kabir Shah: This message was deleted`,
  `15/02/26, 6:00${P}pm - Kabir Shah: Meet at 6 <This message was edited>`,
  `20/03/26, 10:00${P}am - Aarav Mehta changed the subject from "Goa: 2026" to "Goa trip: final plans"`,
  `20/03/26, 10:01${P}am - Aarav Mehta changed this group's icon`,
  `20/03/26, 10:02${P}am - Aarav Mehta changed the group description`,
  `21/03/26, 11:11${P}am - Kabir Shah left`,
  `22/03/26, 11:12${P}am - Aarav Mehta removed ${PHONE}`,
  `23/03/26, 4:20${P}pm - Meera Iyer: Note: bring snacks`,
  `25/03/26, 9:00${P}pm - Meera Iyer changed their phone number to a new number. Tap to message or add the new number.`,
  `26/03/26, 1:00${P}pm - Aarav Mehta changed this group's settings to allow only admins to edit this group's info`,
  `27/03/26, 12:15${P}pm - Aarav Mehta: You deleted this message`,
].join('\n');

/** DD/MM/YYYY, 24h. */
export const ANDROID_24H_DMY = [
  `12/03/2026, 21:15 - Aarav Mehta: Dinner at 9?`,
  `12/03/2026, 21:16 - Meera Iyer: Done`,
  `13/03/2026, 00:05 - Kabir Shah: late reply`,
].join('\n');

/** en-US style: M/D/YY, 12h "PM". */
export const ANDROID_12H_MDY = [
  `3/14/26, 9:15 PM - Aarav Mehta: pi day!`,
  `3/14/26, 9:16 PM - Meera Iyer: 3.14`,
  `3/15/26, 12:30 AM - Kabir Shah: midnight snack`,
  `3/15/26, 12:30 PM - Kabir Shah: lunch`,
].join('\n');

/** Dot and dash date separators, optional seconds, "a.m."/"p.m." style. */
export const ANDROID_SEPARATORS = [
  `14.03.26, 21:15 - Aarav Mehta: dots`,
  `15-03-2026, 07:05:09 - Meera Iyer: dashes with seconds`,
  `16/03/26, 9:05 p.m. - Kabir Shah: dotted pm`,
  `17/03/26, 12:10 a.m. - Kabir Shah: dotted am`,
].join('\n');

/** "Export with media": files attached by name. */
export const ANDROID_WITH_MEDIA = [
  `12/03/26, 9:10 pm - Aarav Mehta: IMG-20260312-WA0001.jpg (file attached)`,
  `Beach pic caption`,
  `12/03/26, 9:11 pm - Aarav Mehta: VID-20260312-WA0002.mp4 (file attached)`,
  `12/03/26, 9:12 pm - Aarav Mehta: PTT-20260312-WA0003.opus (file attached)`,
  `12/03/26, 9:13 pm - Aarav Mehta: AUD-20260312-WA0004.mp3 (file attached)`,
  `12/03/26, 9:14 pm - Aarav Mehta: STK-20260312-WA0005.webp (file attached)`,
  `12/03/26, 9:15 pm - Aarav Mehta: DOC-20260312-WA0006.pdf (file attached)`,
  `12/03/26, 9:16 pm - Aarav Mehta: Itinerary final.pdf (file attached)`,
  `12/03/26, 9:17 pm - Aarav Mehta: Meera Iyer.vcf (file attached)`,
  `12/03/26, 9:18 pm - Aarav Mehta: <Media omitted>`,
  `12/03/26, 9:19 pm - Aarav Mehta: location: https://maps.google.com/?q=15.4909,73.8278`,
  `12/03/26, 9:20 pm - Aarav Mehta: POLL:`,
  `Where do we stay?`,
  `OPTION: Beach shack (2 votes)`,
  `OPTION: Hostel (1 vote)`,
  `12/03/26, 9:21 pm - Aarav Mehta: null`,
  `13/03/26, 9:22 pm - Aarav Mehta: just text`,
].join('\n');

/** Every first field <= 12 and dates move forward under both readings: truly ambiguous. */
export const ANDROID_AMBIGUOUS = [
  `01/01/26, 10:00 - Aarav Mehta: one`,
  `03/01/26, 10:00 - Meera Iyer: two`,
  `07/01/26, 10:00 - Aarav Mehta: three`,
  `11/01/26, 10:00 - Meera Iyer: four`,
].join('\n');

/** No field > 12, but only DD/MM keeps dates moving forward (MM/DD would jump Dec 1 -> Jan 2). */
export const ANDROID_MONOTONIC_DMY = [
  `11/01/26, 10:00 - Aarav Mehta: a`,
  `12/01/26, 10:00 - Meera Iyer: b`,
  `01/02/26, 10:00 - Aarav Mehta: c`,
  `02/02/26, 10:00 - Meera Iyer: d`,
].join('\n');

/** Mirror image: only MM/DD keeps dates moving forward. */
export const ANDROID_MONOTONIC_MDY = [
  `01/11/26, 10:00 - Aarav Mehta: a`,
  `01/12/26, 10:00 - Meera Iyer: b`,
  `02/01/26, 10:00 - Aarav Mehta: c`,
  `02/02/26, 10:00 - Meera Iyer: d`,
].join('\n');

/** Both kinds of votes: 3 lines say DMY, 1 says MDY. Majority (DMY) wins; the odd line is text. */
export const ANDROID_MIXED_VOTES = [
  `13/03/26, 10:00 - Aarav Mehta: a`,
  `14/03/26, 10:00 - Meera Iyer: b`,
  `15/03/26, 10:00 - Aarav Mehta: quoting an old line:`,
  `03/16/26, 10:00 - Meera Iyer: this is not a real header`,
].join('\n');

/** Year boundaries, 24h. */
export const ANDROID_YEAR_BOUNDARY = [
  `30/12/2025, 10:00 - Aarav Mehta created group "Year test"`,
  `31/12/2025, 23:59 - Aarav Mehta: last of 2025`,
  `01/01/2026, 00:00 - Meera Iyer: first of 2026`,
  `10/02/2026, 10:00 - Aarav Mehta added Kabir Shah`,
  `15/06/2026, 15:00 - Aarav Mehta: mid year`,
  `31/12/2026, 23:59 - Meera Iyer: last of 2026`,
  `01/01/2027, 00:00 - Kabir Shah: first of 2027`,
].join('\n');

/** Only 2024 and 2025 messages: nothing in 2026. */
export const ANDROID_OLD_YEARS = [
  `05/05/2024, 10:00 - Aarav Mehta: old`,
  `20/11/2025, 10:00 - Meera Iyer: older than now`,
  `21/11/2025, 10:00 - Aarav Mehta: still 2025`,
].join('\n');
