/**
 * Calibration text for the model path (not user data). Embedded once per run:
 *  - NEUTRAL_REFERENCE: everyday messages with no particular vibe. Their mean similarity to each
 *    vibe's anchors is that vibe's baseline; subtracting it stops vibes whose examples happen to
 *    sit near "generic Hinglish chat" (e.g. chaotic) from winning every plain message.
 */
export const NEUTRAL_REFERENCE: readonly string[] = [
  'aaj office mein bahut kaam tha',
  'kya kar rahe ho',
  'ghar pahunch gaya',
  'khana kha liya?',
  'movie dekhi kal raat',
  'traffic bahut tha aaj',
  'main thoda late aaunga',
  'kaunsa episode chal raha hai',
  'mummy ne bulaya hai, baad mein baat karta hoon',
  'phone charge pe laga hai',
  'kal college jaana hai',
  'usne bola tha ki woh aayega',
  'bus mein hoon abhi',
  'abhi utha hoon',
  'weather is nice today',
  'send the photos from yesterday',
  'I am on my way',
  'did you watch the match',
  'the wifi is not working again',
  'just reached home',
  'can someone share the notes',
  'my phone is about to die',
  'the food here is okay',
  'I just woke up',
  '\u{906}\u{91C} \u{92C}\u{939}\u{941}\u{924} \u{917}\u{930}\u{94D}\u{92E}\u{940} \u{939}\u{948}',
  '\u{92E}\u{948}\u{902} \u{918}\u{930} \u{92A}\u{939}\u{941}\u{901}\u{91A} \u{917}\u{92F}\u{93E}',
];
