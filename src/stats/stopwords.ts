/**
 * Stopword lists (CONTENT owned by the roast-writer agent; the stats engine only imports these).
 * All entries lowercase. Romanised Hindi/Hinglish and Devanagari both allowed.
 */
export const STOPWORDS_EN: readonly string[] = [
  // articles, conjunctions, prepositions
  'a', 'an', 'the', 'and', 'or', 'but', 'nor', 'so', 'yet', 'if', 'then', 'else', 'than', 'because', 'cause', 'cuz', 'coz',
  'as', 'at', 'by', 'for', 'from', 'in', 'into', 'of', 'off', 'on', 'onto', 'out', 'over', 'under', 'up', 'down', 'to',
  'with', 'without', 'about', 'above', 'after', 'again', 'against', 'before', 'below', 'between', 'during', 'through',
  'till', 'until', 'upon', 'via', 'per', 'while', 'since', 'around', 'near',
  // pronouns
  'i', 'me', 'my', 'mine', 'myself', 'we', 'us', 'our', 'ours', 'ourselves', 'you', 'your', 'yours', 'yourself',
  'yourselves', 'he', 'him', 'his', 'himself', 'she', 'her', 'hers', 'herself', 'it', 'its', 'itself', 'they', 'them',
  'their', 'theirs', 'themselves', 'this', 'that', 'these', 'those', 'who', 'whom', 'whose', 'which', 'what',
  'someone', 'something', 'anyone', 'anything', 'everyone', 'everything', 'nothing', 'one',
  // auxiliaries and common verbs
  'am', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had', 'having', 'do', 'does', 'did',
  'doing', 'done', 'will', 'would', 'shall', 'should', 'can', 'could', 'may', 'might', 'must', 'get', 'got',
  'getting', 'go', 'going', 'went', 'make', 'made', 'let', 'lets', 'say', 'said', 'know', 'think', 'want',
  // contractions with and without apostrophes
  "i'm", 'im', "i've", 'ive', "i'll", 'ill', "i'd", 'id', "you're", 'youre', "you've", "you'll", "you'd",
  "he's", "she's", "it's", "we're", "we've", "we'll", "they're", 'theyre', "they've", "that's", 'thats',
  "there's", 'theres', "what's", 'whats', "who's", "let's", "don't", 'dont', "doesn't", 'doesnt', "didn't",
  'didnt', "isn't", 'isnt', "aren't", 'arent', "wasn't", 'wasnt', "weren't", "won't", 'wont', "can't", 'cant',
  "couldn't", 'couldnt', "shouldn't", 'shouldnt', "wouldn't", 'wouldnt', "haven't", 'havent', "hasn't", "hadn't",
  'ain\'t', 'aint',
  // adverbs and determiners
  'not', 'no', 'yes', 'very', 'too', 'also', 'just', 'only', 'even', 'still', 'now', 'here', 'there', 'when',
  'where', 'why', 'how', 'all', 'any', 'both', 'each', 'few', 'more', 'most', 'other', 'some', 'such', 'own',
  'same', 'much', 'many', 'every', 'really', 'actually', 'already', 'always', 'never', 'ever', 'maybe',
  'probably', 'though', 'tho', 'well', 'back', 'like', 'thing', 'things',
  // chat filler and shorthand
  'u', 'ur', 'r', 'y', 'n', 'k', 'kk', 'ok', 'okk', 'okay', 'okie', 'oki', 'yeah', 'yea', 'yeh', 'ya', 'yep', 'yup',
  'nope', 'nah', 'na', 'hmm', 'hmmm', 'hm', 'mm', 'uh', 'um', 'umm', 'oh', 'ohh', 'ah', 'aah', 'gonna', 'wanna',
  'gotta', 'kinda', 'sorta', 'lemme', 'gimme', 'dunno', 'idk', 'btw', 'pls', 'plz', 'please', 'thx', 'tho',
  'cos', 'wat', 'wht', 'abt', 'msg', 'msgs', 'da', 'yo', 'hey', 'hi', 'hii', 'hello', 'oo',
  'media', 'omitted', 'message', 'deleted', 'edited', 'null', 'https', 'http', 'www', 'com',
];

export const STOPWORDS_HINGLISH: readonly string[] = [
  // to be: hai / hain / tha / thi / the
  'hai', 'h', 'he', 'hain', 'hn', 'haii', 'hey', 'tha', 'thi', 'the', 'thhe', 'tho', 'hoga', 'hogi',
  'honge', 'hota', 'hoti', 'hote', 'ho', 'hona', 'hua', 'hui', 'hue', 'hun', 'hu', 'hoon',
  'rha', 'raha', 'rhi', 'rahi', 'rhe', 'rahe', 'rahega', 'rahenge', 'gaya', 'gya', 'gayi', 'gyi', 'gaye', 'gye',
  'diya', 'dia', 'di', 'liya', 'lia', 'li', 'kar', 'kr', 'karo', 'kro', 'karna', 'krna', 'kiya', 'kia', 'kiye',
  'karke', 'krke', 'karta', 'krta', 'karti', 'krti', 'karte', 'krte', 'de', 'do', 'le', 'lo', 'ja', 'jao', 'jaa',
  'aa', 'aaja', 'aaya', 'aya', 'aayi', 'ayi', 'sakta', 'sakti', 'sakte', 'skta', 'skte', 'chahiye', 'chaiye',
  'wala', 'wali', 'wale', 'vala', 'vali', 'vale',
  // negation
  'nahi', 'nhi', 'nai', 'ni', 'nahin', 'nahii', 'mat', 'na', 'naa', 'nah',
  // question words
  'kya', 'kia', 'kyaa', 'kyu', 'kyun', 'kyon', 'kyunki', 'kyuki', 'kyoki', 'kaise', 'kese', 'kaisa', 'kaisi',
  'kab', 'kahan', 'kaha', 'kidhar', 'kon', 'kaun', 'kisne', 'kisko', 'kiska', 'kitna', 'kitne', 'kitni',
  // pronouns
  'mai', 'main', 'mein', 'me', 'mujhe', 'mujhko', 'mera', 'meri', 'mere', 'hum', 'hm', 'humko', 'hume', 'humein',
  'hamara', 'hamari', 'hamare', 'apna', 'apni', 'apne', 'tu', 'tum', 'tm', 'tujhe', 'tujhko', 'tumhe', 'tumhein',
  'tera', 'teri', 'tere', 'tumhara', 'tumhari', 'tumhare', 'aap', 'ap', 'apko', 'aapko', 'aapka', 'apka', 'aapki',
  'woh', 'wo', 'vo', 'voh', 'uska', 'uski', 'uske', 'usko', 'use', 'usse', 'unka', 'unki', 'unke', 'unko',
  'ye', 'yeh', 'yah', 'ise', 'isko', 'iska', 'iski', 'iske', 'inka', 'inki', 'inke', 'koi', 'kuch', 'kch', 'sab',
  'sabko', 'sabhi', 'khud',
  // postpositions
  'ka', 'ki', 'ke', 'ko', 'se', 'sey', 'pe', 'par', 'pr', 'tak', 'liye', 'liya', 'lie', 'saath', 'sath', 'andar',
  'bahar', 'upar', 'neeche', 'niche', 'paas', 'pass', 'baad', 'pehle', 'phle', 'pahle',
  // conjunctions and particles
  'aur', 'or', 'ar', 'bhi', 'bhe', 'b', 'toh', 'to', 'tou', 'lekin', 'par', 'magar', 'ya', 'yaa', 'ki', 'jo',
  'jab', 'tab', 'agar', 'phir', 'fir', 'phr', 'fr', 'warna', 'varna', 'isliye', 'matlab', 'mtlb', 'hi', 'he',
  'bas', 'bs', 'abhi', 'abi', 'ab', 'kal', 'aaj', 'aj', 'parso', 'yahan', 'yaha', 'idhar', 'udhar', 'wahan',
  'waha', 'jaise', 'jese', 'waise', 'wese', 'aise', 'aese', 'vaise', 'thoda', 'thodi', 'bahut', 'bohot',
  'bohut', 'bht', 'bhot', 'bhut', 'zyada', 'jyada', 'jada', 'kam', 'sirf', 'srf', 'wahi', 'yahi', 'vahi',
  // affirmations and fillers
  'haan', 'ha', 'han', 'haa', 'hn', 'hanji', 'haanji', 'ji', 'jee', 'accha', 'acha', 'achha', 'achcha', 'acchha',
  'thik', 'theek', 'thk', 'tik', 'chal', 'chalo', 'chl', 'arre', 'arey', 'are', 'arrey', 'are', 'oye', 'oy',
  'yaar', 'yar', 'yr', 'bhai', 'bhaii', 'bro', 'bruh', 'bhaiya', 're', 'na', 'ki', 'hmm', 'achaa', 'ohk',
  // Devanagari
  'है', 'हैं', 'था', 'थी', 'थे', 'हो', 'होगा', 'हूँ', 'हूं', 'का', 'की', 'के', 'को', 'में', 'मैं', 'से', 'पे', 'पर',
  'और', 'भी', 'तो', 'ही', 'नहीं', 'नही', 'ना', 'मत', 'क्या', 'क्यों', 'क्यूँ', 'कैसे', 'कब', 'कहाँ', 'कौन', 'मुझे',
  'मेरा', 'मेरी', 'मेरे', 'तू', 'तुम', 'तुझे', 'तुम्हें', 'तेरा', 'तेरी', 'तेरे', 'आप', 'वो', 'वह', 'ये', 'यह', 'इस',
  'उस', 'उसका', 'उसकी', 'उसे', 'हम', 'हमें', 'कुछ', 'कोई', 'सब', 'अब', 'अभी', 'कल', 'आज', 'फिर', 'बस', 'जो',
  'जब', 'तक', 'लिए', 'साथ', 'हाँ', 'हां', 'अच्छा', 'ठीक', 'यार', 'भाई', 'रहा', 'रही', 'रहे', 'गया', 'गई', 'कर',
  'करो', 'दिया', 'लिया', 'एक', 'बहुत',
];

export const STOPWORDS: ReadonlySet<string> = new Set([...STOPWORDS_EN, ...STOPWORDS_HINGLISH]);
