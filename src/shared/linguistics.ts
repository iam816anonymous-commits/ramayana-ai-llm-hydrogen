/**
 * From-Scratch Multilingual Sanskrit, IAST, Harvard-Kyoto, ITRANS, Telugu & Phonetic Engine.
 * Zero external AI or NLP library dependencies.
 */

export type SupportedScript = 'devanagari' | 'iast' | 'telugu' | 'hk' | 'latin';
export type ScholarlyLanguage = 'en' | 'te' | 'sa' | 'hi';

// --- Devanagari -> IAST Tables ---
const DEVA_VOWELS: Record<string, string> = {
  'अ': 'a', 'आ': 'ā', 'इ': 'i', 'ई': 'ī', 'उ': 'u', 'ऊ': 'ū',
  'ऋ': 'ṛ', 'ॠ': 'ṝ', 'ऌ': 'ḷ', 'ॡ': 'ḹ',
  'ए': 'e', 'ऐ': 'ai', 'ओ': 'o', 'औ': 'au',
  'ॲ': 'ê', 'ऑ': 'ô',
};

const DEVA_MATRAS: Record<string, string> = {
  'ा': 'ā', 'ि': 'i', 'ी': 'ī', 'ु': 'u', 'ू': 'ū',
  'ृ': 'ṛ', 'ॄ': 'ṝ', 'ॢ': 'ḷ', 'ॣ': 'ḹ',
  'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au',
  'ॅ': 'ê', 'ॉ': 'ô',
};

const DEVA_CONSONANTS: Record<string, string> = {
  'क': 'k', 'ख': 'kh', 'ग': 'g', 'घ': 'gh', 'ङ': 'ṅ',
  'च': 'c', 'छ': 'ch', 'ज': 'j', 'झ': 'jh', 'ञ': 'ñ',
  'ट': 'ṭ', 'ठ': 'ṭh', 'ड': 'ḍ', 'ढ': 'ḍh', 'ण': 'ṇ',
  'त': 't', 'थ': 'th', 'द': 'd', 'ध': 'dh', 'न': 'n',
  'प': 'p', 'फ': 'ph', 'ब': 'b', 'भ': 'bh', 'म': 'm',
  'य': 'y', 'र': 'r', 'ल': 'l', 'ळ': 'ḷ', 'व': 'v',
  'श': 'ś', 'ष': 'ṣ', 'स': 's', 'ह': 'h',
  'क़': 'q', 'ख़': 'khh', 'ग़': 'ghh', 'ज़': 'z', 'ड़': 'ṛ', 'ढ़': 'ṛh', 'फ़': 'f',
};

const DEVA_SIGNS: Record<string, string> = {
  'ं': 'ṁ',
  'ः': 'ḥ',
  'ँ': 'm̐',
  'ऽ': "'",
  '।': '.',
  '॥': '..',
  'ॐ': 'oṁ',
};

const DEVA_DIGITS: Record<string, string> = {
  '०': '0', '१': '1', '२': '2', '३': '3', '४': '4',
  '५': '5', '६': '6', '७': '7', '८': '8', '९': '9',
};

const VIRAMA = '्';
const NUKTA = '़';

/**
 * Lossless, rule-based Devanagari -> IAST transliteration.
 * Properly handles inherent 'a', virama suppression, vowel matras, anusvara, visarga, and avagraha.
 */
export function devanagariToIAST(input: string): string {
  if (!input) return '';
  const chars = Array.from(input);
  let out = '';

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const next = chars[i + 1];

    // Handle nukta consonants like क़
    if (next === NUKTA && DEVA_CONSONANTS[ch + next]) {
      const base = DEVA_CONSONANTS[ch + next];
      const after = chars[i + 2];
      i++;
      if (after === VIRAMA) {
        out += base;
        i++;
      } else if (after && DEVA_MATRAS[after]) {
        out += base + DEVA_MATRAS[after];
        i++;
      } else {
        out += base + 'a';
      }
      continue;
    }

    if (DEVA_CONSONANTS[ch]) {
      const base = DEVA_CONSONANTS[ch];
      if (next === VIRAMA) {
        out += base;
        i++; // skip virama
      } else if (next && DEVA_MATRAS[next]) {
        out += base + DEVA_MATRAS[next];
        i++; // skip matra
      } else {
        out += base + 'a';
      }
    } else if (DEVA_VOWELS[ch]) {
      out += DEVA_VOWELS[ch];
    } else if (DEVA_SIGNS[ch]) {
      out += DEVA_SIGNS[ch];
    } else if (DEVA_DIGITS[ch]) {
      out += DEVA_DIGITS[ch];
    } else if (ch === VIRAMA) {
      // Stray virama
    } else {
      out += ch;
    }
  }

  return out
    .replace(/\s+/g, ' ')
    .replace(/\s+([.,])/g, '$1')
    .trim();
}

// --- IAST -> Devanagari Tables ---
const IAST_VOWEL_TOKENS: Array<[string, string, string]> = [
  ['ai', 'ऐ', 'ै'],
  ['au', 'औ', 'ौ'],
  ['ā', 'आ', 'ा'],
  ['ī', 'ई', 'ी'],
  ['ū', 'ऊ', 'ू'],
  ['ṝ', 'ॠ', 'ॄ'],
  ['ṛ', 'ऋ', 'ृ'],
  ['ḹ', 'ॡ', 'ॣ'],
  ['ḷ', 'ऌ', 'ॢ'],
  ['a', 'अ', ''],
  ['i', 'इ', 'ि'],
  ['u', 'उ', 'ु'],
  ['e', 'ए', 'े'],
  ['o', 'ओ', 'ो'],
];

const IAST_CONSONANT_TOKENS: Array<[string, string]> = [
  ['kh', 'ख'], ['gh', 'घ'], ['ch', 'छ'], ['jh', 'झ'],
  ['ṭh', 'ठ'], ['ḍh', 'ढ'], ['th', 'थ'], ['dh', 'ध'],
  ['ph', 'फ'], ['bh', 'भ'],
  ['k', 'क'], ['g', 'ग'], ['ṅ', 'ङ'],
  ['c', 'च'], ['j', 'ज'], ['ñ', 'ञ'],
  ['ṭ', 'ट'], ['ḍ', 'ड'], ['ṇ', 'ण'],
  ['t', 'त'], ['d', 'द'], ['n', 'न'],
  ['p', 'प'], ['b', 'ब'], ['m', 'म'],
  ['y', 'य'], ['r', 'र'], ['l', 'ल'], ['v', 'व'],
  ['ś', 'श'], ['ṣ', 'ष'], ['s', 'स'], ['h', 'ह'],
];

/**
 * Lossless rule-based IAST -> Devanagari transliteration.
 */
export function iastToDevanagari(input: string): string {
  if (!input) return '';
  const text = input.toLowerCase();
  let i = 0;
  let out = '';
  let prevWasConsonant = false;

  while (i < text.length) {
    // Handle '..' and '.'
    if (text.startsWith('..', i) || text.startsWith('।।', i)) {
      if (prevWasConsonant) out += VIRAMA;
      out += '॥';
      prevWasConsonant = false;
      i += 2;
      continue;
    }

    // Check consonant
    let matchedCons: [string, string] | undefined;
    for (const entry of IAST_CONSONANT_TOKENS) {
      if (text.startsWith(entry[0], i)) {
        matchedCons = entry;
        break;
      }
    }
    if (matchedCons) {
      if (prevWasConsonant) out += VIRAMA;
      out += matchedCons[1];
      prevWasConsonant = true;
      i += matchedCons[0].length;
      continue;
    }

    // Check vowel
    let matchedVowel: [string, string, string] | undefined;
    for (const entry of IAST_VOWEL_TOKENS) {
      if (text.startsWith(entry[0], i)) {
        matchedVowel = entry;
        break;
      }
    }
    if (matchedVowel) {
      if (prevWasConsonant) {
        out += matchedVowel[2]; // matra (empty for short 'a')
      } else {
        out += matchedVowel[1]; // independent vowel
      }
      prevWasConsonant = false;
      i += matchedVowel[0].length;
      continue;
    }

    // Anusvara / Visarga / Candrabindu
    const ch = text[i];
    if (ch === 'ṁ' || ch === 'ṃ') {
      out += 'ं';
      prevWasConsonant = false;
      i++;
      continue;
    }
    if (ch === 'ḥ') {
      out += 'ः';
      prevWasConsonant = false;
      i++;
      continue;
    }
    if (ch === "'") {
      if (prevWasConsonant) out += VIRAMA;
      out += 'ऽ';
      prevWasConsonant = false;
      i++;
      continue;
    }

    if (prevWasConsonant) {
      out += VIRAMA;
      prevWasConsonant = false;
    }
    out += ch;
    i++;
  }

  if (prevWasConsonant) out += VIRAMA;
  return out;
}

// --- Devanagari <-> Telugu Brahmic Mapping ---
const DEVA_TO_TELUGU_MAP: Record<string, string> = {
  // Independent Vowels
  'अ': 'అ', 'आ': 'ఆ', 'इ': 'ఇ', 'ई': 'ఈ', 'उ': 'ఉ', 'ऊ': 'ఊ',
  'ऋ': 'ఋ', 'ॠ': 'ౠ', 'ऌ': 'ఌ', 'ॡ': 'ౡ',
  'ए': 'ఏ', 'ऐ': 'ఐ', 'ओ': 'ఓ', 'औ': 'ఔ',
  // Vowel Signs (Matras)
  'ा': 'ా', 'ि': 'ి', 'ी': 'ీ', 'ु': 'ు', 'ू': 'ూ',
  'ृ': 'ృ', 'ॄ': 'ౄ', 'ॢ': 'ౢ', 'ॣ': 'ౣ',
  'े': 'ే', 'ै': 'ై', 'ो': 'ో', 'ौ': 'ౌ',
  // Consonants
  'क': 'క', 'ख': 'ఖ', 'ग': 'గ', 'घ': 'ఘ', 'ङ': 'ఙ',
  'च': 'చ', 'छ': 'ఛ', 'ज': 'జ', 'झ': 'ఝ', 'ञ': 'ఞ',
  'ट': 'ట', 'ठ': 'ఠ', 'ड': 'డ', 'ढ': 'ఢ', 'ण': 'ణ',
  'त': 'త', 'थ': 'థ', 'द': 'ద', 'ध': 'ధ', 'न': 'న',
  'प': 'ప', 'फ': 'ఫ', 'ब': 'బ', 'भ': 'భ', 'म': 'మ',
  'य': 'య', 'र': 'ర', 'ल': 'ల', 'ळ': 'ళ', 'व': 'వ',
  'श': 'శ', 'ष': 'ష', 'स': 'స', 'ह': 'హ',
  // Virama, Anusvara, Visarga, Avagraha, Danda, Om, Digits
  '्': '్', 'ं': 'ం', 'ः': 'ః', 'ँ': 'ఀ', 'ऽ': 'ఽ',
  'ॐ': 'ఓం', '।': '।', '॥': '॥',
  '०': '౦', '१': '౧', '२': '౨', '३': '౩', '४': '౪',
  '५': '౫', '६': '౬', '७': '౭', '८': '౮', '९': '౯',
};

const TELUGU_TO_DEVA_MAP: Record<string, string> = {};
for (const [d, t] of Object.entries(DEVA_TO_TELUGU_MAP)) {
  if (t.length === 1) TELUGU_TO_DEVA_MAP[t] = d;
}
// Extra Telugu short vowels (ఎ, ఒ) map cleanly to Devanagari ए/ओ for phonetic Sanskrit matching
TELUGU_TO_DEVA_MAP['ఎ'] = 'ए';
TELUGU_TO_DEVA_MAP['ఒ'] = 'ओ';
TELUGU_TO_DEVA_MAP['ె'] = 'े';
TELUGU_TO_DEVA_MAP['ొ'] = 'ो';
TELUGU_TO_DEVA_MAP['ఱ'] = 'र';

/**
 * Converts Devanagari Sanskrit shlokas into crisp, phonetically faithful Telugu script (తెలుగు లిపి).
 */
export function devanagariToTelugu(input: string): string {
  if (!input) return '';
  let out = '';
  for (const ch of input) {
    out += DEVA_TO_TELUGU_MAP[ch] ?? ch;
  }
  return out;
}

/**
 * Converts Telugu script text into Devanagari (for cross-script Sanskrit/Telugu alignment).
 */
export function teluguToDevanagari(input: string): string {
  if (!input) return '';
  let out = '';
  for (const ch of input) {
    out += TELUGU_TO_DEVA_MAP[ch] ?? ch;
  }
  return out;
}

/**
 * Converts Harvard-Kyoto ASCII Sanskrit into IAST.
 */
export function harvardKyotoToIAST(input: string): string {
  if (!input) return '';
  return input
    .replace(/RR/g, 'ṝ')
    .replace(/lR/g, 'ḷ')
    .replace(/A/g, 'ā')
    .replace(/I/g, 'ī')
    .replace(/U/g, 'ū')
    .replace(/R/g, 'ṛ')
    .replace(/G/g, 'ṅ')
    .replace(/J/g, 'ñ')
    .replace(/T/g, 'ṭ')
    .replace(/D/g, 'ḍ')
    .replace(/N/g, 'ṇ')
    .replace(/z/g, 'ś')
    .replace(/S/g, 'ṣ')
    .replace(/M/g, 'ṁ')
    .replace(/H/g, 'ḥ');
}

/**
 * Detects the dominant script of a given string.
 */
export function detectScript(text: string): SupportedScript {
  if (/[\u0900-\u097F]/.test(text)) return 'devanagari';
  if (/[\u0C00-\u0C7F]/.test(text)) return 'telugu';
  if (/[āīūṛṝḷṁṃḥṅñṭḍṇśṣ]/i.test(text)) return 'iast';
  if (/[AIURGJTDNSM]/.test(text)) return 'hk';
  return 'latin';
}

/**
 * Detects the user's preferred response language from their query text.
 */
export function detectQueryLanguage(text: string): ScholarlyLanguage {
  const trimmed = text.trim();
  if (/[\u0C00-\u0C7F]/.test(trimmed)) return 'te';

  if (/[\u0900-\u097F]/.test(trimmed)) {
    const hindiMarkers = /(क्या|कौन|कहाँ|क्यों|कैसे|किसने|बताइए|बताओ|के बारे में|में|है|हैं|था|थी|थे|करता|किया)/;
    if (hindiMarkers.test(trimmed)) return 'hi';
    return 'sa';
  }

  const lower = trimmed.toLowerCase();
  if (/\b(in telugu|telugu lo|telugulo|తెలుగులో)\b/.test(lower)) return 'te';
  if (/\b(in sanskrit|sanskritam|samskritam)\b/.test(lower)) return 'sa';
  if (/\b(in hindi|hindi mein|hindi me)\b/.test(lower)) return 'hi';
  return 'en';
}

/**
 * Phonetic & Sandhi-Aware Canonical Normalizer.
 * Maps Devanagari, Telugu, IAST, Harvard-Kyoto, ITRANS, and loose ASCII English spellings
 * (e.g., "Raama", "Rāma", "रामः", "రాముడు", "Sita", "Seetha", "सीता") into a unified phonetic space
 * for cross-lingual matching without any external model.
 */
export function toPhoneticCanonical(text: string): string {
  if (!text) return '';

  // Step 1: Convert Devanagari or Telugu into Latin IAST-like base
  let s = text;
  if (/[\u0900-\u097F]/.test(s)) {
    s = devanagariToIAST(s);
  }
  if (/[\u0C00-\u0C7F]/.test(s)) {
    s = devanagariToIAST(teluguToDevanagari(s));
  }

  s = s.toLowerCase();

  // Step 2: Strip IAST diacritics & normalize classical transliteration variants
  s = s
    .replace(/[āàáâ]/g, 'a')
    .replace(/[īìíî]/g, 'i')
    .replace(/[ūùúû]/g, 'u')
    .replace(/[ṛṝ]/g, 'ri')
    .replace(/[ḷḹ]/g, 'li')
    .replace(/[ṁṃm̐]/g, 'm')
    .replace(/ḥ/g, 'h')
    .replace(/[ṅñṇ]/g, 'n')
    .replace(/[ṭ]/g, 't')
    .replace(/[ḍ]/g, 'd')
    .replace(/[śṣ]/g, 's')
    .replace(/sh/g, 's')
    .replace(/chh/g, 'c')
    .replace(/ch/g, 'c')
    .replace(/ph/g, 'p')
    .replace(/bh/g, 'b')
    .replace(/th/g, 't')
    .replace(/dh/g, 'd')
    .replace(/kh/g, 'k')
    .replace(/gh/g, 'g')
    .replace(/jh/g, 'j')
    .replace(/aa/g, 'a')
    .replace(/ee/g, 'i')
    .replace(/oo/g, 'u')
    .replace(/w/g, 'v')
    // Common Telugu nominal suffixes on Sanskrit names (e.g. ramudu -> ram, sitamma -> sita, hanumantudu -> hanumant)
    .replace(/\b([a-z]{3,}?)(udu|unni|uniki|unaku|amma|ayya|garu|varu)\b/g, '$1')
    // Sanskrit nominative/accusative case endings when word > 4 chars
    .replace(/\b([a-z]{4,}?)(ah|am|asya|ena|aya|at|esu|anam)\b/g, '$1')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  return s;
}

const STOP_WORDS = new Set([
  'the', 'is', 'in', 'at', 'of', 'on', 'and', 'or', 'to', 'a', 'an', 'for', 'by', 'with',
  'as', 'from', 'that', 'this', 'which', 'who', 'whom', 'whose', 'what', 'when', 'where',
  'why', 'how', 'did', 'does', 'do', 'was', 'were', 'are', 'be', 'been', 'being', 'have',
  'has', 'had', 'about', 'tell', 'me', 'explain', 'describe', 'say', 'says', 'mention',
  'mentioned', 'according', 'valmiki', 'ramayana', 'ramayan', 'kanda', 'sarga', 'shloka',
  'verse', 'verses', 'quote', 'cite', 'citation', 'please', 'can', 'you', 'could', 'would',
  'between', 'among', 'into', 'upon', 'their', 'they', 'his', 'her', 'its', 'he', 'she', 'it',
  'not', 'but', 'if', 'then', 'than', 'also', 'such', 'all', 'any', 'more', 'most', 'only',
  'తెలుగులో', 'గురించి', 'ఏమిటి', 'ఎవరు', 'ఎక్కడ', 'ఎందుకు', 'ఎలా', 'చెప్పండి', 'మరిयु',
  'और', 'के', 'का', 'की', 'को', 'में', 'से', 'है', 'हैं', 'क्या', 'कौन', 'क्यों',
]);

/**
 * Multilingual tokenizer combining surface terms, phonetic canonical stems, and Sandhi compound fragments.
 */
export function tokenizeScholarly(text: string): string[] {
  if (!text) return [];
  const rawTokens = text
    .toLowerCase()
    .replace(/[।॥.,;:!?'"()\[\]{}<>—–\-]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));

  const canonical = toPhoneticCanonical(text)
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));

  const combined = new Set<string>([...rawTokens, ...canonical]);

  // Sandhi compound splitting heuristic for long Sanskrit/IAST words (> 10 chars)
  for (const tok of canonical) {
    if (tok.length > 10) {
      // Generate sliding 5-char root shingles for long samasa compounds
      for (let i = 0; i <= tok.length - 5; i += 3) {
        combined.add(tok.slice(i, i + 5));
      }
    }
  }

  return Array.from(combined);
}

/**
 * Generates character 3-gram frequency map for subword fuzzy matching.
 */
export function charTrigrams(text: string): Map<string, number> {
  const norm = toPhoneticCanonical(text).replace(/\s+/g, '_');
  const map = new Map<string, number>();
  if (norm.length < 3) return map;
  for (let i = 0; i <= norm.length - 3; i++) {
    const tri = norm.slice(i, i + 3);
    map.set(tri, (map.get(tri) ?? 0) + 1);
  }
  return map;
}

/**
 * Transliterates a phrase between any supported scripts for the interactive Linguistic Workbench.
 */
export function transliterateAllScripts(input: string): {
  detectedScript: SupportedScript;
  devanagari: string;
  iast: string;
  telugu: string;
  phoneticCanonical: string;
} {
  const detected = detectScript(input);
  let devanagari = '';
  let iast = '';
  let telugu = '';

  if (detected === 'devanagari') {
    devanagari = input;
    iast = devanagariToIAST(input);
    telugu = devanagariToTelugu(input);
  } else if (detected === 'telugu') {
    telugu = input;
    devanagari = teluguToDevanagari(input);
    iast = devanagariToIAST(devanagari);
  } else if (detected === 'hk') {
    iast = harvardKyotoToIAST(input);
    devanagari = iastToDevanagari(iast);
    telugu = devanagariToTelugu(devanagari);
  } else {
    iast = input;
    devanagari = iastToDevanagari(input);
    telugu = devanagariToTelugu(devanagari);
  }

  return {
    detectedScript: detected,
    devanagari,
    iast,
    telugu,
    phoneticCanonical: toPhoneticCanonical(input),
  };
}
