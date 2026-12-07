/**
 * Editable swear lists (CONTENT owned by the roast-writer agent; matching logic lives in the stats engine).
 *
 * Matching rules (implemented by the stats engine):
 *  - entries are lowercase single tokens;
 *  - an entry ending in '*' matches any token starting with the stem (e.g. 'fuck*' matches 'fucking');
 *  - otherwise it must match a whole token exactly.
 * Romanised Hindi spellings vary a lot, so list common spellings separately.
 *
 * Content notes:
 *  - Prefixes are only used where no common clean word shares the stem
 *    (no 'ass*' -> assignment, no 'chod*' -> "chod de" = leave it, no 'gand*' -> gandhi/gandi,
 *    no 'kamin*' -> the name Kamini, no 'chud*' -> chudail/chudi).
 *  - Slurs that target a group (caste, religion, gender identity, sexuality, disability) are
 *    deliberately left out.
 */
export const SWEARS_EN: readonly string[] = [
  // f-word family
  'fuck*', 'fck*', 'fucc*', 'fukk*', 'fuk', 'fuking', 'fukin', 'phuck*', 'fking', 'fkin', 'fkn', 'fkd', 'effing', 'effin', 'motherfuck*',
  'mf', 'mfs', 'mofo', 'wtf', 'stfu', 'gtfo', 'ffs', 'af', 'fu',
  // s-word family
  'shit*', 'bullshit*', 'horseshit', 'dipshit*', 'batshit', 'apeshit', 'shite', 'sht',
  // general
  'bitch*', 'biatch', 'asshole*', 'arsehole*', 'ass', 'asses', 'jackass*', 'dumbass*', 'smartass*', 'badass*',
  'arse', 'bastard*', 'dick', 'dicks', 'dickhead*', 'cock', 'cocks', 'cocksucker*', 'cunt*', 'twat*', 'prick',
  'pricks', 'wank*', 'piss*', 'crap', 'crappy', 'damn*', 'dammit', 'goddamn*', 'bollocks', 'bugger', 'bloody',
  'douche*', 'scumbag*', 'slut*', 'whore*', 'hoe', 'hoes', 'tits', 'titties', 'jerkoff',
];

export const SWEARS_HI: readonly string[] = [
  // acronyms
  'bc', 'mc', 'bsdk', 'bsdke', 'bhsdk', 'bkl', 'bkc', 'mkc', 'mkb', 'tmkc', 'tmkb', 'bhnchd', 'mdrchd', 'bkchd',
  // behenchod family
  'bhench*', 'behench*', 'behnch*', 'bhenchod', 'behenchod', 'bhencho', 'benchod', 'bencho', 'banchod',
  'bhanchod', 'bhainchod', 'behanchod', 'bhnchod', 'penchod', 'pencho', 'penchood',
  // madarchod family
  'madarch*', 'maderch*', 'maadarch*', 'madharch*', 'madarjaat', 'madarjat',
  // bhosdike family
  'bhosd*', 'bhosad*', 'bhosr*',
  // chutiya family
  'chutiy*', 'chutia*', 'chutye', 'chutya', 'chootiya', 'chootiye', 'chootia', 'chut', 'choot', 'chodu', 'chudai',
  // gaand family
  'gaand*', 'gand', 'gandu*', 'gandoo', 'gaandu',
  // lund / lavda family
  'lund', 'lun', 'lann', 'lulli', 'lulla', 'lavde', 'lavda', 'lavdu', 'lawde', 'lawda', 'lawdu', 'lode', 'loda',
  'lodu', 'lodey', 'laude', 'lauda', 'laudu', 'lauday', 'lodde',
  // harami / kamina / saala
  'harami*', 'haraami*', 'haramkhor*', 'haramzad*', 'haramjad*', 'kamina', 'kamine', 'kaminey', 'kameena',
  'kameene', 'kameeney', 'saala', 'sala', 'saale', 'saali', 'saaley',
  // misc
  'bakchod*', 'tatti', 'tatte', 'jhant*', 'jhaant*', 'jhaat', 'jhaatu', 'jhatu', 'randi', 'randwa', 'randwe',
  'bhadw*', 'bhadv*', 'kutte', 'kuttey', 'kuttiya', 'kuttiye', 'kutteya', 'kanjar', 'kanjri', 'phuddu', 'fuddu',
  'phudu', 'fudu', 'phuddi', 'fuddi', 'tharki', 'muth',
  // Devanagari
  'बहनचो*', 'बहेनचो*', 'भेनचो*', 'बेहेनचो*', 'मादरचो*', 'मादरजात', 'चूतिय*', 'चुतिय*', 'चूत', 'गांड', 'गाँड',
  'गांडू', 'गाँडू', 'भोसड*', 'भोसड़*', 'भोसडी*', 'भोसड़ी*', 'हरामी', 'हरामखोर', 'हरामज़ादा', 'हरामजादा', 'हरामज़ादे',
  'हरामजादे', 'कमीना', 'कमीने', 'साला', 'साले', 'साली', 'लौड़ा', 'लौड़े', 'लौडा', 'लौडे', 'लोडा', 'लवड़े', 'लवडे', 'लंड',
  'लण्ड', 'झांट*', 'झाँट*', 'टट्टी', 'रंडी', 'भड़वा', 'भड़वे', 'भडवा', 'भडवे', 'बकचोद*', 'कुत्ते', 'कुतिया', 'ठरकी',
];

export const SWEARS: readonly string[] = [...SWEARS_EN, ...SWEARS_HI];
