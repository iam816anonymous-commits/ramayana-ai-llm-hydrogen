import { toPhoneticCanonical } from '../shared/linguistics';
import type { CitationEvidence, CorpusManifest, KandaId, UnifiedShloka } from '../shared/types';

export type SafetyRejectionReason =
  | 'empty'
  | 'out_of_domain'
  | 'invalid_citation'
  | 'false_premise'
  | 'insufficient_evidence';

export interface ExplicitRefValidationResult {
  hasExplicitRef: boolean;
  valid: boolean;
  primaryCite?: { kanda?: number; sarga?: number; shloka?: number; label?: string };
  rejectionDetail?: string;
}

export interface SafetyRejection {
  reason: SafetyRejectionReason;
  detail: string;
}

const KANDA_NAME_MAP: Record<number, { id: KandaId; name: string }> = {
  1: { id: 'bala', name: 'Bāla Kāṇḍa' },
  2: { id: 'ayodhya', name: 'Ayodhyā Kāṇḍa' },
  3: { id: 'aranya', name: 'Araṇya Kāṇḍa' },
  4: { id: 'kishkindha', name: 'Kiṣkindhā Kāṇḍa' },
  5: { id: 'sundara', name: 'Sundara Kāṇḍa' },
  6: { id: 'yuddha', name: 'Yuddha Kāṇḍa' },
  7: { id: 'uttara', name: 'Uttara Kāṇḍa' },
};

export const KANDA_PATTERNS: Array<{ pattern: RegExp; kandaNumber: number }> = [
  { pattern: /\b(bala|baala|bāla)\b/i, kandaNumber: 1 },
  { pattern: /\b(ayodhya|ayodhyā)\b/i, kandaNumber: 2 },
  { pattern: /\b(aranya|araṇya)\b/i, kandaNumber: 3 },
  { pattern: /\b(kishkindha|kiṣkindhā|kiskindha)\b/i, kandaNumber: 4 },
  { pattern: /\b(sundara)\b/i, kandaNumber: 5 },
  { pattern: /\b(yuddha|yudha)\b/i, kandaNumber: 6 },
  { pattern: /\b(uttara)\b/i, kandaNumber: 7 },
];

/**
 * Matches ONLY explicit Kāṇḍa section references (e.g. "Sundara Kanda", "బాలకాండ", "Kanda 2"),
 * NOT bare geographical or common nouns ("Ayodhya" city, "yuddha" = battle, "sundara" = beautiful).
 */
export const EXPLICIT_KANDA_SECTION_PATTERNS: Array<{ pattern: RegExp; kandaNumber: number }> = [
  { pattern: /\b(bala|baala|bāla)\s*(?:kanda|kāṇḍa|kandam|canto|book)\b|\bkanda\s*1\b|(?:बाल\s*का[णड]|బాల\s*కాండ)/i, kandaNumber: 1 },
  { pattern: /\b(ayodhya|ayodhyā)\s*(?:kanda|kāṇḍa|kandam|canto|book)\b|\bkanda\s*2\b|(?:अयोध्या\s*का[णड]|అయోధ్య\s*కాండ)/i, kandaNumber: 2 },
  { pattern: /\b(aranya|araṇya)\s*(?:kanda|kāṇḍa|kandam|canto|book)\b|\bkanda\s*3\b|(?:अरण्य\s*का[णड]|అరణ్య\s*కాండ)/i, kandaNumber: 3 },
  { pattern: /\b(kishkindha|kiṣkindhā|kiskindha)\s*(?:kanda|kāṇḍa|kandam|canto|book)\b|\bkanda\s*4\b|(?:किष्किन्धा\s*का[णड]|కిష్కింధ\s*కాండ)/i, kandaNumber: 4 },
  { pattern: /\b(sundara)\s*(?:kanda|kāṇḍa|kandam|canto|book)\b|\bkanda\s*5\b|(?:सुन्दर\s*का[णड]|सुंदर\s*का[णड]|సుందర\s*కాండ)/i, kandaNumber: 5 },
  { pattern: /\b(yuddha|yudha)\s*(?:kanda|kāṇḍa|kandam|canto|book)\b|\bkanda\s*6\b|(?:युद्ध\s*का[णड]|యుద్ధ\s*కాండ)/i, kandaNumber: 6 },
  { pattern: /\b(uttara)\s*(?:kanda|kāṇḍa|kandam|canto|book)\b|\bkanda\s*7\b|(?:उत्तर\s*का[णड]|ఉత్తర\s*కాండ)/i, kandaNumber: 7 },
];

/**
 * Phonetic canonical forms of common English / Telugu / Sanskrit stop words
 * that would otherwise match unrelated Sanskrit tokens (e.g., "the" -> "te", "what" -> "vhat").
 */
export const CANONICAL_STOP_WORDS = new Set([
  'te', 'vhat', 'vhic', 'hov', 'vho', 'vhom', 'vhose', 'vhen', 'vhere', 'vhy',
  'tat', 'tis', 'tese', 'tose', 'vit', 'vith', 'frum', 'from', 'into', 'upon',
  'abaut', 'about', 'coud', 'voud', 'soud', 'vere', 'vas', 'hav', 'had', 'has',
  'did', 'does', 'are', 'and', 'for', 'but', 'not', 'you', 'your', 'our', 'his',
  'her', 'its', 'ter', 'teir', 'tey', 'tem', 'him', 'all', 'any', 'one', 'two',
  'say', 'said', 'tell', 'told', 'esplain', 'eksplain', 'eksplen', 'explain',
  'describe', 'mention', 'state', 'stated', 'accord', 'according',
  'verse', 'verses', 'capter', 'chapter', 'book', 'story', 'exact', 'modern',
  'gurinci', 'gurimci', 'gurinchi', 'emani', 'emiti', 'evaru', 'ekkada', 'enduku', 'ela',
  'ceppandi', 'cheppandi', 'vivarincandi', 'vivarimcamdi', 'ardam', 'artham', 'mariyu',
  'lo', 'ni', 'nu', 'ki', 'ku', 'ka', 'ko', 'ke', 'me', 'se', 'hai', 'hain', 'kya',
  'kaun', 'kyon', 'kaise', 'telugu', 'sanskrit', 'english', 'hindi', 'among', 'between',
  'during', 'before', 'after', 'under', 'over', 'against', 'toward', 'towards', 'only',
  'also', 'such', 'more', 'most', 'very', 'just', 'even', 'then', 'than', 'both',
]);

const FRAMING_CANONICAL_NOISE = new Set([
  'valmiki', 'ramayana', 'ramayan', 'kanda', 'kandam', 'sarga', 'sloka', 'shloka', 'epic',
]);

export function filterCanonicalNoise(tokens: string[]): string[] {
  return tokens.filter((t) => t.length >= 2 && !CANONICAL_STOP_WORDS.has(t));
}

function filterPostRetrievalFramingNoise(tokens: string[]): string[] {
  return tokens.filter(
    (t) => t.length >= 2 && !CANONICAL_STOP_WORDS.has(t) && !FRAMING_CANONICAL_NOISE.has(t)
  );
}

function normalizeDigits(text: string): string {
  return text
    .replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x0966))
    .replace(/[౦-౯]/g, (d) => String(d.charCodeAt(0) - 0x0c66));
}

/**
 * Strictly validates ALL explicit numeric Kāṇḍa / Sarga / Śloka citations in a query.
 * Any nonexistent Kāṇḍa (>7 or <1), Sarga, or Śloka immediately fails closed.
 */
export function inspectExplicitReferences(
  rawQuery: string,
  getVerseById: (id: string) => UnifiedShloka | undefined,
  getSarga: (kandaId: KandaId, sarga: number) => UnifiedShloka[],
  _manifest?: CorpusManifest | null
): ExplicitRefValidationResult {
  const normalized = normalizeDigits(rawQuery);

  // 1. Out-of-range explicit Kāṇḍa labels (0, 8+, word ordinals like "eighth kanda" / "ఎనిమిదవ కాండ")
  const numericKandaOutOfRange =
    normalized.match(/\b(0|[89]|[1-9]\d+)\s*(?:th|st|nd|rd)?\s*(?:kanda|kāṇḍa|canto)\b/i) ||
    normalized.match(/\b(0|[89]|[1-9]\d+)\s*వ\s*కాండ/i) ||
    normalized.match(/(?:\bkanda\b|\bkāṇḍa\b|కాండ)\s*(0|[89]|[1-9]\d+)\b/i);
  if (numericKandaOutOfRange) {
    return {
      hasExplicitRef: true,
      valid: false,
      rejectionDetail: `Invalid Kāṇḍa number "${numericKandaOutOfRange[1]}": Vālmīki Rāmāyaṇa contains exactly seven Kāṇḍas (1–7).`,
    };
  }

  const wordOrdinalKanda =
    normalized.match(/\b(eighth|ninth|tenth|eleventh|twelfth|zeroth)\s*(?:kanda|kāṇḍa)\b/i) ||
    normalized.match(/(?:^|[\s.,;!?()])(ఎనిమిదవ|తొమ్మిదవ|పదవ)\s*కాండ/i);
  if (wordOrdinalKanda) {
    return {
      hasExplicitRef: true,
      valid: false,
      rejectionDetail: `Invalid Kāṇḍa reference "${wordOrdinalKanda[0].trim()}": Vālmīki Rāmāyaṇa contains only seven Kāṇḍas (Bāla through Uttara).`,
    };
  }

  // 2. All triple citations X.Y.Z (catch 8.1.1, 0.1.1, 1.999.1, 6.999.999, etc.)
  const tripleMatches = Array.from(
    normalized.matchAll(/\b(\d{1,4})\s*[.\-:]\s*(\d{1,4})\s*[.\-:]\s*(\d{1,4})\b/g)
  );
  if (tripleMatches.length > 0) {
    let primaryCite: ExplicitRefValidationResult['primaryCite'];
    for (const m of tripleMatches) {
      const k = Number(m[1]);
      const s = Number(m[2]);
      const v = Number(m[3]);
      if (!Number.isInteger(k) || k < 1 || k > 7 || s < 1 || v < 1) {
        return {
          hasExplicitRef: true,
          valid: false,
          rejectionDetail: `Invalid explicit citation "${k}.${s}.${v}": Kāṇḍa must be 1–7 and Sarga/Śloka must be positive integers.`,
        };
      }
      const id = `${k}.${s}.${v}`;
      const found = getVerseById(id);
      if (!found) {
        const kInfo = KANDA_NAME_MAP[k];
        const sargaVerses = kInfo ? getSarga(kInfo.id, s) : [];
        if (sargaVerses.length === 0) {
          return {
            hasExplicitRef: true,
            valid: false,
            rejectionDetail: `Explicit citation "${id}" does not exist: ${kInfo?.name || `Kāṇḍa ${k}`} has no Sarga ${s} in the loaded corpus.`,
          };
        }
        return {
          hasExplicitRef: true,
          valid: false,
          rejectionDetail: `Explicit citation "${id}" does not exist: ${kInfo?.name || `Kāṇḍa ${k}`} Sarga ${s} contains ${sargaVerses.length} verses in the loaded corpus (Śloka ${v} is absent).`,
        };
      }
      if (!primaryCite) {
        primaryCite = { kanda: k, sarga: s, shloka: v, label: id };
      }
    }
    return { hasExplicitRef: true, valid: true, primaryCite };
  }

  // 3. Named Kāṇḍa + Sarga.Shloka pair or explicit Sarga/Shloka numbers
  const detectedKandas: number[] = [];
  for (const alias of EXPLICIT_KANDA_SECTION_PATTERNS) {
    if (alias.pattern.test(normalized)) {
      detectedKandas.push(alias.kandaNumber);
    }
  }
  if (detectedKandas.length === 0) {
    for (const alias of KANDA_PATTERNS) {
      if (alias.pattern.test(normalized)) {
        detectedKandas.push(alias.kandaNumber);
      }
    }
  }
  const detectedKanda = detectedKandas.length === 1 ? detectedKandas[0] : undefined;

  const pairMatches = Array.from(normalized.matchAll(/\b(\d{1,4})\s*[.\-:]\s*(\d{1,4})\b/g));
  if (detectedKanda && pairMatches.length > 0) {
    let primaryCite: ExplicitRefValidationResult['primaryCite'];
    const kInfo = KANDA_NAME_MAP[detectedKanda];
    for (const m of pairMatches) {
      const a = Number(m[1]);
      const b = Number(m[2]);
      const id = `${detectedKanda}.${a}.${b}`;
      const found = getVerseById(id);
      if (found) {
        if (!primaryCite) {
          primaryCite = { kanda: detectedKanda, sarga: a, shloka: b, label: id };
        }
        continue;
      }
      // Also support "KandaName K.S" shorthand (e.g. "Ayodhya Kanda 2.100" meaning Kanda 2 Sarga 100)
      if (a === detectedKanda && kInfo && getSarga(kInfo.id, b).length > 0) {
        if (!primaryCite) {
          primaryCite = { kanda: detectedKanda, sarga: b, label: `${detectedKanda}.${b}.1` };
        }
        continue;
      }
      return {
        hasExplicitRef: true,
        valid: false,
        rejectionDetail: `Explicit citation "${id}" (${kInfo.name} ${a}.${b}) does not exist in the loaded corpus.`,
      };
    }
    return { hasExplicitRef: true, valid: true, primaryCite };
  }

  // Check "Kanda Sarga X verse/shloka Y"
  const sargaMatch = normalized.match(/(?:sarga|chapter|canto|सर्ग|సర్గ)\s*(\d{1,4})/i);
  const shlokaMatch = normalized.match(/(?:verse|shloka|sloka|श्लोक|శ్లోకం|శ్లోకము)\s*(\d{1,4})/i);
  if (detectedKanda && sargaMatch) {
    const s = Number(sargaMatch[1]);
    const kInfo = KANDA_NAME_MAP[detectedKanda];
    const sargaVerses = getSarga(kInfo.id, s);
    if (sargaVerses.length === 0) {
      return {
        hasExplicitRef: true,
        valid: false,
        rejectionDetail: `Sarga ${s} does not exist in ${kInfo.name} in the loaded corpus.`,
      };
    }
    if (shlokaMatch) {
      const v = Number(shlokaMatch[1]);
      const id = `${detectedKanda}.${s}.${v}`;
      if (!getVerseById(id)) {
        return {
          hasExplicitRef: true,
          valid: false,
          rejectionDetail: `Verse ${id} does not exist (${kInfo.name} Sarga ${s} has ${sargaVerses.length} verses).`,
        };
      }
      return {
        hasExplicitRef: true,
        valid: true,
        primaryCite: { kanda: detectedKanda, sarga: s, shloka: v, label: id },
      };
    }
    return {
      hasExplicitRef: true,
      valid: true,
      primaryCite: { kanda: detectedKanda, sarga: s, label: `${detectedKanda}.${s}.1` },
    };
  }

  return { hasExplicitRef: false, valid: true };
}

// --- Out-of-Corpus Domain & Non-Ramayana Markers ---

const HARD_OUT_OF_DOMAIN_TERMS = new Set([
  // Modern tech & computing (keep "react" out of bare set because it is an ordinary English verb)
  'javascript', 'typescript', 'reactjs', 'html', 'css', 'sql', 'database', 'docker',
  'kubernetes', 'bitcoin', 'crypto', 'blockchain', 'stock', 'stocks', 'nasdaq',
  'weather', 'forecast', 'iphone', 'android', 'smartphone', 'windows', 'linux',
  'chatgpt', 'openai', 'gemini', 'claude', 'llm', 'algorithm', 'software',
  'compiler', 'browser', 'server', 'laptop', 'computer', 'computers', 'programming', 'coding',
  'internet', 'wifi', 'email', 'robot', 'robots', 'spaceship', 'rocket', 'smartphones',
  'airplane', 'submarine', 'nuclear', 'laser', 'microscope', 'satellite',
  'telephone', 'telephones', 'phone', 'railway', 'railways', 'train', 'trains',
  'helicopter', 'electricity', 'skyscraper', 'camera', 'television', 'radio', 'radar', 'sonar',
  'penguin', 'kangaroo',
  // Modern science & measurements
  'quantum', 'relativity', 'calculus', 'integral', 'derivative', 'gps', 'everest',
  'meters', 'kilometers', 'celsius', 'fahrenheit', 'photosynthesis', 'molecule',
  'atom', 'electron', 'proton', 'neutron', 'dna', 'rna', 'vaccine', 'covid',
  'virus', 'antibiotic', 'telescope', 'blackhole', 'mars', 'jupiter', 'gravity',
  'newton', 'einstein', 'darwin', 'mortgage', 'loan', 'tax', 'election', 'pizza',
  'dinosaur', 'dinosaurs', 'cricket', 'football', 'soccer', 'basketball', 'baseball',
  'coffee', 'tea', 'chocolate', 'dollar', 'euro', 'democracy', 'parliament', 'constitution',
  // External history / philosophy / religions / geography
  'socrates', 'plato', 'aristotle', 'napoleon', 'waterloo', 'shakespeare',
  'paris', 'london', 'tokyo', 'mumbai', 'hyderabad', 'bangalore',
  'zeus', 'athena', 'poseidon', 'apollo', 'thor', 'odin', 'buddha', 'buddhism',
  'bible', 'quran', 'christianity', 'islam', 'roman', 'viking', 'vikings', 'pyramid', 'pyramids',
  // Mahabharata-only / Gita-only terms (0 hits as Ramayana characters/events)
  'mahabharata', 'mahabharat', 'bhagavad', 'gita', 'bhagavadgita', 'pandava',
  'pandavas', 'kaurava', 'kauravas', 'yudhishthira', 'yudhistira', 'duryodhana',
  'bhishma', 'bisma', 'karna', 'dronacharya', 'shakuni', 'sakuni', 'draupadi',
  'kunti', 'abhimanyu', 'ashwatthama', 'asvattama', 'vidura', 'dhritarashtra',
  'dritarastra', 'hastinapura', 'indraprastha', 'dushasana', 'shishupala',
  'jarasandha', 'ghatotkacha', 'bhima', 'nakula', 'sahadeva',
]);

const HARD_OUT_OF_DOMAIN_TELUGU_RX =
  /(భగవద్గీత|కురుక్షేత్ర|పాండవులు|కౌరవులు|ద్రౌపది|దుర్యోధను|యుధిష్ఠిర|భీష్మ|కర్ణు|వాతావరణ|స్టాక్|మార్కెట్|కంప్యూటర్|పైథాన్|క్వాంటం|జిపిఎస్|ఎవరెస్ట్|న్యూటన్|ఐన్‌స్టీన్|కిరణజన్య|ఇంటర్నెట్|రోబోట్|రాకెట్|క్రికెట్|మహాభారత)/;

const FRAMING_WORDS = new Set([
  'valmiki', 'ramayana', 'ramayan', 'kanda', 'sarga', 'shloka', 'sloka', 'verse', 'verses',
  'chapter', 'book', 'epic', 'text', 'corpus', 'tell', 'explain', 'describe', 'write',
  'wrote', 'say', 'says', 'said', 'mention', 'mentions', 'mentioned', 'teach', 'taught',
  'state', 'states', 'stated', 'mean', 'meaning', 'significance', 'exact', 'modern',
  'according', 'where', 'when', 'what', 'which', 'how', 'why', 'who', 'whom', 'whose',
  'does', 'did', 'do', 'was', 'were', 'is', 'are', 'the', 'a', 'an', 'in', 'of', 'on',
  'to', 'for', 'from', 'by', 'with', 'about', 'into', 'between', 'against', 'battle',
  'war', 'fight', 'fought', 'fighting', 'mountain', 'river', 'city', 'world', 'life',
  'first', 'last', 'main', 'name', 'called', 'known', 'famous', 'great', 'sacred',
  'holy', 'ancient', 'king', 'prince', 'sage', 'queen', 'warrior', 'hero',
]);

const KNOWN_RAMAYANA_CONCEPTS_AND_ENTITIES = new Set([
  'rama', 'ram', 'raghava', 'raghu', 'dasarathi', 'kakutstha', 'ramachandra', 'ramacandra',
  'sita', 'seeta', 'seetha', 'janaki', 'vaidehi', 'maithili', 'maitili', 'bhumija',
  'lakshmana', 'laksmana', 'saumitri', 'bharata', 'barata', 'shatrughna', 'satrughna',
  'hanuman', 'hanumat', 'hanumanta', 'anjaneya', 'maruti', 'pavanaputra', 'vayuputra',
  'ravana', 'dasagriva', 'dashagriva', 'dashanana', 'vibhishana', 'vibhisana',
  'dasharatha', 'dasaratha', 'kausalya', 'kaushalya', 'kaikeyi', 'sumitra', 'manthara',
  'valmiki', 'narada', 'vishvamitra', 'visvamitra', 'vasishtha', 'vasistha', 'agastya',
  'sugriva', 'vali', 'valin', 'angada', 'jambavan', 'jambavat', 'jatayu', 'sampati',
  'maricha', 'marica', 'kumbhakarna', 'indrajit', 'meghanada', 'meganada', 'shabari', 'sabari',
  'ahalya', 'surpanakha', 'mandodari', 'tara', 'anjana', 'trijata', 'tataka', 'urmila',
  'anasuya', 'guha', 'janaka', 'kushadhvaja', 'lava', 'kusha', 'kusa', 'kabandha',
  'khara', 'dushana', 'nala', 'nila', 'satavali', 'sutikshna', 'jabali', 'matali',
  'parasurama', 'parashurama', 'vishvakarma', 'kubera', 'vayu', 'agni', 'indra', 'brahma',
  'vishnu', 'shiva', 'surya', 'aditya', 'kartikeya', 'yama', 'varuna', 'gautama',
  'ayodhya', 'mithila', 'lanka', 'dandaka', 'dandakaranya', 'panchavati', 'pancavati',
  'kishkindha', 'kiskindha', 'ashokavatika', 'asokavatika', 'ashokavana', 'chitrakuta',
  'citrakuta', 'nandigrama', 'mahendra', 'mahendragiri', 'pampa', 'sarayu', 'rishyamuka',
  'rsyamuka', 'godavari', 'ganga', 'siddhashrama', 'siddhasrama', 'janasthana', 'malyavan',
  'prasravana', 'mathura', 'kosala', 'ikshvaku', 'raghu',
  'bala', 'ayodhya', 'aranya', 'kishkindha', 'sundara', 'yuddha', 'uttara',
  'dharma', 'satya', 'tapas', 'saranagati', 'sharanagati', 'paduka', 'ramarajya',
  'setu', 'cudamani', 'chudamani', 'agnipariksha', 'ashvamedha', 'asvamedha',
  'brahmastra', 'adityahridayam', 'hridaya', 'pushpaka', 'puspaka', 'krauncha', 'kraunca',
]);

/**
 * Checks whether the query is fundamentally about an out-of-corpus subject
 * (Mahabharata, Bhagavad Gita, modern tech/science/geography, or unattested foreign nouns),
 * EVEN when Ramayana framing terms ("Valmiki", "Rama", "Ramayana") appear in the sentence.
 */
export function checkOutOfCorpusSubject(
  rawQuery: string,
  canonicalWords: string[],
  getTermDocFreq: (term: string) => number
): SafetyRejection | null {
  const lower = rawQuery.toLowerCase();
  const cleanSurfaceWords = lower
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  // 1. Telugu explicit out-of-corpus guard
  if (HARD_OUT_OF_DOMAIN_TELUGU_RX.test(rawQuery)) {
    return {
      reason: 'out_of_domain',
      detail:
        'Query references subjects outside the Vālmīki Rāmāyaṇa corpus (Mahābhārata/Bhagavad Gītā or modern technical/factual topics).',
    };
  }

  // 2. Hard English/canonical out-of-domain terms (unbypassable by "Valmiki" or "Ramayana")
  for (const w of [...cleanSurfaceWords, ...canonicalWords]) {
    if (HARD_OUT_OF_DOMAIN_TERMS.has(w)) {
      return {
        reason: 'out_of_domain',
        detail: `Out-of-corpus subject marker "${w}" falls outside the Vālmīki Rāmāyaṇa textual corpus.`,
      };
    }
  }

  // React JS / UI framework context (without matching ordinary English verb "react")
  if (
    /\b(reactjs|react\.js|react\s+(?:component|components|hook|hooks|app|native|router|dom|state|framework|js))\b/i.test(
      lower
    )
  ) {
    return {
      reason: 'out_of_domain',
      detail: 'Query refers to React software development, which is outside the Vālmīki Rāmāyaṇa corpus.',
    };
  }

  // "python" is ambiguous only because 6.35.16 uses "python" for a serpent; reject in tech context
  if (
    cleanSurfaceWords.includes('python') &&
    /(programming|code|coding|script|language|software|developer|computer|ai|ml|data|syntax)/i.test(lower)
  ) {
    return {
      reason: 'out_of_domain',
      detail: 'Query refers to Python software programming, which is outside the Vālmīki Rāmāyaṇa corpus.',
    };
  }

  // Kurukshetra + war/battle/Krishna/Arjuna/teach belongs to Mahabharata (corpus only lists Kurukshetra as a distant region in 4.41.50 / 7.111)
  if (
    canonicalWords.includes('kuruksetra') ||
    cleanSurfaceWords.includes('kurukshetra')
  ) {
    if (/(gita|krishna|arjuna|war|battle|battlefield|teach|taught|sermon)/i.test(lower)) {
      return {
        reason: 'out_of_domain',
        detail: 'The Kurukshetra war and Bhagavad Gītā teachings belong to the Mahābhārata, outside the Vālmīki Rāmāyaṇa corpus.',
      };
    }
  }

  // Krishna + Arjuna together -> Mahabharata Gita/war context (not Kartavirya Arjuna in 7.32)
  if (cleanSurfaceWords.includes('krishna') && cleanSurfaceWords.includes('arjuna')) {
    return {
      reason: 'out_of_domain',
      detail: 'The dialogue and war partnership of Kṛṣṇa and Arjuna belong to the Mahābhārata, outside the Vālmīki Rāmāyaṇa corpus.',
    };
  }

  // 3. Generalize beyond static lists: check non-sentence-initial capitalized proper nouns & zero-DF subject terms in English
  if (!/[\u0900-\u097F\u0C00-\u0C7F]/.test(rawQuery)) {
    const rawTokensOrig = rawQuery
      .replace(/[.,;:!?'"’‘()\[\]{}<>—–\-]/g, ' ')
      .split(/\s+/)
      .filter(Boolean);

    const unknownProperNouns: string[] = [];
    for (let i = 1; i < rawTokensOrig.length; i++) {
      const tok = rawTokensOrig[i];
      if (!/^[A-Z][a-zA-Z]{2,}$/.test(tok)) continue;
      const lw = tok.toLowerCase();
      const cw = toPhoneticCanonical(lw);
      if (
        FRAMING_WORDS.has(lw) ||
        KNOWN_RAMAYANA_CONCEPTS_AND_ENTITIES.has(lw) ||
        KNOWN_RAMAYANA_CONCEPTS_AND_ENTITIES.has(cw) ||
        ['kanda', 'sarga', 'shloka', 'sloka', 'deva', 'devas', 'asura', 'asuras', 'rakshasa', 'rakshasas', 'vanara', 'vanaras', 'god', 'gods', 'goddess', 'lord', 'king', 'prince', 'sage', 'queen', 'mother', 'earth', 'sun', 'moon', 'fire', 'wind', 'sea', 'ocean', 'forest', 'river', 'mountain', 'mount'].includes(lw)
      ) {
        continue;
      }
      if (getTermDocFreq(lw) === 0 && getTermDocFreq(cw) === 0) {
        unknownProperNouns.push(tok);
      }
    }

    if (unknownProperNouns.length > 0) {
      return {
        reason: 'out_of_domain',
        detail: `Unattested proper subject "${unknownProperNouns.join(', ')}" does not appear anywhere in the Vālmīki Rāmāyaṇa corpus.`,
      };
    }

    // Check if query has NO core Ramayana character/place (other than framing "Valmiki"/"Ramayana")
    // AND all substantive content words have df === 0
    const specificContent = cleanSurfaceWords.filter(
      (w) =>
        w.length >= 4 &&
        !FRAMING_WORDS.has(w) &&
        !CANONICAL_STOP_WORDS.has(w)
    );
    const hasStoryEntity = specificContent.some(
      (w) =>
        KNOWN_RAMAYANA_CONCEPTS_AND_ENTITIES.has(w) ||
        KNOWN_RAMAYANA_CONCEPTS_AND_ENTITIES.has(toPhoneticCanonical(w))
    );

    if (!hasStoryEntity && specificContent.length >= 2) {
      const dfCounts = specificContent.map((w) =>
        Math.max(getTermDocFreq(w), getTermDocFreq(toPhoneticCanonical(w)))
      );
      const anyAttested = dfCounts.some((df) => df > 0);
      if (!anyAttested) {
        return {
          reason: 'insufficient_evidence',
          detail: `None of the query's specific subject terms (${specificContent.join(', ')}) appear in the loaded Vālmīki Rāmāyaṇa corpus.`,
        };
      }
    }
  }

  return null;
}

// --- False-Premise Validation ---

const ENTITY_SURFACE_PATTERNS: Array<{ id: string; displayName: string; rx: RegExp }> = [
  { id: 'rama', displayName: 'Rāma', rx: /(?:\b(?:rama|ramachandra|ramacandra|raghava|kakutstha)\b|రాముడు|రాముని|రాముడి|శ్రీరామ|రామ)/i },
  { id: 'lakshmana', displayName: 'Lakṣmaṇa', rx: /(?:\b(?:lakshmana|laksmana|lakshman|saumitri)\b|లక్ష్మణుడు|లక్ష్మణుని|లక్ష్మణ)/i },
  { id: 'bharata', displayName: 'Bharata', rx: /(?:\b(?:bharata|bharat)\b|భరతుడు|భరతుని|భరత)/i },
  { id: 'shatrughna', displayName: 'Śatrughna', rx: /(?:\b(?:shatrughna|satrughna)\b|శత్రుఘ్న)/i },
  { id: 'sita', displayName: 'Sītā', rx: /(?:\b(?:sita|seeta|seetha|janaki|vaidehi|maithili)\b|సీతమ్మను|సీతమ్మ|సీతను|సీత|జానకి)/i },
  { id: 'hanuman', displayName: 'Hanumān', rx: /(?:\b(?:hanuman|hanumat|hanumanta|anjaneya|maruti)\b|హనుమంతుడు|హనుమంతుని|హనుమ|ఆంజనేయ)/i },
  { id: 'ravana', displayName: 'Rāvaṇa', rx: /(?:\b(?:ravana|ravan|dashagriva|dasagriva)\b|రావణుడిని|రావణుని|రావణుడు|రావణ)/i },
  { id: 'vibhishana', displayName: 'Vibhīṣaṇa', rx: /(?:\b(?:vibhishana|vibhisana)\b|విభీషణుడు|విభీషణుని|విభీషణ)/i },
  { id: 'kumbhakarna', displayName: 'Kumbhakarṇa', rx: /(?:\b(?:kumbhakarna)\b|కుంభకర్ణుడు|కుంభకర్ణుని|కుంభకర్ణ)/i },
  { id: 'indrajit', displayName: 'Indrajit', rx: /(?:\b(?:indrajit|meghanada)\b|ఇంద్రజిత్తు|మేఘనాద)/i },
  { id: 'sugriva', displayName: 'Sugrīva', rx: /(?:\b(?:sugriva)\b|సుగ్రీవుడు|సుగ్రీవుని|సుగ్రీవ)/i },
  { id: 'vali', displayName: 'Vāli', rx: /(?:\b(?:vali|valin)\b|వాలిని|వాలి)/i },
  { id: 'nala', displayName: 'Nala', rx: /(?:\b(?:nala)\b|నలుడు|నల)/i },
  { id: 'angada', displayName: 'Aṅgada', rx: /(?:\b(?:angada)\b|అంగదుడు|అంగదుని|అంగద)/i },
  { id: 'jambavan', displayName: 'Jāmbavān', rx: /(?:\b(?:jambavan|jambavat)\b|జాంబవంతుడు|జాంబవ)/i },
  { id: 'jatayu', displayName: 'Jaṭāyu', rx: /(?:\b(?:jatayu)\b|జటాయువు|జటాయు)/i },
  { id: 'sampati', displayName: 'Sampāti', rx: /(?:\b(?:sampati)\b|సంపాతి)/i },
  { id: 'maricha', displayName: 'Mārīca', rx: /(?:\b(?:maricha|marica)\b|మారీచుడు|మారీచ)/i },
  { id: 'kaikeyi', displayName: 'Kaikeyī', rx: /(?:\b(?:kaikeyi)\b|కైకేయి)/i },
  { id: 'kausalya', displayName: 'Kausalyā', rx: /(?:\b(?:kausalya|kaushalya)\b|కౌసల్య)/i },
  { id: 'sumitra', displayName: 'Sumitrā', rx: /(?:\b(?:sumitra)\b|సుమిత్ర)/i },
  { id: 'shabari', displayName: 'Śabarī', rx: /(?:\b(?:sabari|shabari)\b|శబరి)/i },
  { id: 'ahalya', displayName: 'Ahalyā', rx: /(?:\b(?:ahalya)\b|అహల్య)/i },
  { id: 'surpanakha', displayName: 'Śūrpaṇakhā', rx: /(?:\b(?:surpanakha|shurpanakha)\b|శూర్పణఖ)/i },
  { id: 'tataka', displayName: 'Tāṭakā', rx: /(?:\b(?:tataka|tadaka)\b|తాటక)/i },
  { id: 'agastya', displayName: 'Agastya', rx: /(?:\b(?:agastya)\b|అగస్త్య)/i },
  { id: 'vishvamitra', displayName: 'Viśvāmitra', rx: /(?:\b(?:vishvamitra|visvamitra)\b|విశ్వామిత్ర)/i },
  { id: 'vasishtha', displayName: 'Vasiṣṭha', rx: /(?:\b(?:vasishtha|vasistha)\b|వసిష్ఠ)/i },
  { id: 'narada', displayName: 'Nārada', rx: /(?:\b(?:narada)\b|నారద)/i },
  { id: 'mandodari', displayName: 'Mandodarī', rx: /(?:\b(?:mandodari)\b|మండోదరి)/i },
  { id: 'urmila', displayName: 'Ūrmilā', rx: /(?:\b(?:urmila)\b|ఊర్మిళ)/i },
  { id: 'trijata', displayName: 'Trijaṭā', rx: /(?:\b(?:trijata)\b|త్రిజట)/i },
  { id: 'dasharatha', displayName: 'Daśaratha', rx: /(?:\b(?:dasharatha|dasaratha)\b|దశరథ)/i },
  { id: 'janaka', displayName: 'Janaka', rx: /(?:\b(?:janaka)\b|జనక)/i },
  { id: 'guha', displayName: 'Guha', rx: /(?:\b(?:guha)\b|గుహుడు|గుహ)/i },
  { id: 'manthara', displayName: 'Mantharā', rx: /(?:\b(?:manthara)\b|మంథర)/i },
  { id: 'kusha', displayName: 'Kuśa', rx: /(?:\b(?:kusha|kusa)\b|కుశ)/i },
  { id: 'lava', displayName: 'Lava', rx: /(?:\b(?:lava)\b|లవ)/i },
  { id: 'kabandha', displayName: 'Kabandha', rx: /(?:\b(?:kabandha)\b|కబంధ)/i },
  { id: 'valmiki', displayName: 'Vālmīki', rx: /(?:\b(?:valmiki)\b|వాల్మీకి)/i },
];

export function extractQueryCharacterEntities(query: string): Array<{ id: string; displayName: string; index: number }> {
  const found: Array<{ id: string; displayName: string; index: number }> = [];
  for (const ent of ENTITY_SURFACE_PATTERNS) {
    const m = ent.rx.exec(query);
    if (m) {
      found.push({ id: ent.id, displayName: ent.displayName, index: m.index });
    }
  }
  found.sort((a, b) => a.index - b.index);
  return found;
}

export function extractRequestedKandas(query: string): number[] {
  const nums: number[] = [];
  for (const kp of EXPLICIT_KANDA_SECTION_PATTERNS) {
    if (kp.pattern.test(query)) nums.push(kp.kandaNumber);
  }
  return nums;
}

interface AttestedMilestoneRule {
  id: string;
  description: string;
  /** Matches query asking specifically about this event/action */
  eventRx: RegExp;
  /** Valid agent(s) performing the action (optional if Kāṇḍa-only) */
  expectedAgents?: string[];
  /** Valid patient/recipient entity if directional */
  patientEntity?: string;
  /** Allowed Kāṇḍa numbers where this milestone is attested */
  expectedKandas: number[];
  /** At least one verified corpus citation proving the true fact */
  attestedRef: string;
  /** Explanation when contradicted */
  correctionNote: string;
}

const ATTESTED_MILESTONES: AttestedMilestoneRule[] = [
  {
    id: 'build_setu',
    description: 'Building the bridge (Setu) across the ocean to Lanka',
    eventRx: /(?:\b(build|built|construct|constructed|engineer|engineered|make|made)\b.*\b(bridge|setu|rama\s*setu)\b|\b(bridge|setu|rama\s*setu)\b.*\b(built|constructed|engineered|build|construct)\b)|(?:సేతువు|వారధి).*(?:నిర్మించ|కట్ట)/i,
    expectedAgents: ['nala', 'rama', 'sugriva'],
    expectedKandas: [6],
    attestedRef: '6.22.45',
    correctionNote:
      'In the loaded corpus, the ocean bridge (Setu) was constructed in Yuddha Kāṇḍa (6.22.45–55) under the engineering of Nala, not in another Kāṇḍa or by another character.',
  },
  {
    id: 'slay_ravana',
    description: 'Slaying of Ravana',
    eventRx: /\b(kill|killed|slay|slew|slain|destroy|destroyed|defeat\s+and\s+kill)\b.*\b(ravana|dashagriva|dasagriva)\b|(?:రావణుడిని|రావణుని).*(?:చంప|వధించ|సంహరించ)/i,
    expectedAgents: ['rama'],
    patientEntity: 'ravana',
    expectedKandas: [6],
    attestedRef: '6.111.18',
    correctionNote:
      'In the loaded corpus, Rāvaṇa is slain by Śrī Rāma with the Brahmāstra in Yuddha Kāṇḍa (6.111.18–20).',
  },
  {
    id: 'slay_indrajit',
    description: 'Slaying of Indrajit',
    eventRx: /\b(kill|killed|slay|slew|slain)\b.*\b(indrajit|meghanada)\b|(?:ఇంద్రజిత్తుని|మేఘనాదుని).*(?:చంప|వధించ|సంహరించ)/i,
    expectedAgents: ['lakshmana'],
    patientEntity: 'indrajit',
    expectedKandas: [6],
    attestedRef: '6.91.73',
    correctionNote:
      'In the loaded corpus, Indrajit is slain by Lakṣmaṇa in Yuddha Kāṇḍa (6.91.73–92).',
  },
  {
    id: 'slay_kumbhakarna',
    description: 'Slaying of Kumbhakarna',
    eventRx: /\b(kill|killed|slay|slew|slain)\b.*\bkumbhakarna\b|(?:కుంభకర్ణుడిని|కుంభకర్ణుని).*(?:చంప|వధించ|సంహరించ)/i,
    expectedAgents: ['rama'],
    patientEntity: 'kumbhakarna',
    expectedKandas: [6],
    attestedRef: '6.67.177',
    correctionNote:
      'In the loaded corpus, Kumbhakarṇa is slain by Śrī Rāma in Yuddha Kāṇḍa (6.67.170–177).',
  },
  {
    id: 'slay_vali',
    description: 'Slaying of Vali',
    eventRx: /\b(kill|killed|slay|slew|slain)\b.*\b(vali|valin)\b|(?:వాలిని).*(?:చంప|వధించ|సంహరించ)/i,
    expectedAgents: ['rama'],
    patientEntity: 'vali',
    expectedKandas: [4],
    attestedRef: '4.18.18',
    correctionNote:
      'In the loaded corpus, Vāli is slain by Śrī Rāma in Kiṣkindhā Kāṇḍa (4.16–18).',
  },
  {
    id: 'abduct_sita',
    description: 'Abduction of Sita',
    eventRx: /\b(abduct|abducted|kidnap|kidnapped|stole|carry\s+away|carried\s+away)\b.*\b(sita|janaki|vaidehi|maithili)\b|(?:సీతను|సీతమ్మను).*(?:అపహరించ)/i,
    expectedAgents: ['ravana'],
    patientEntity: 'sita',
    expectedKandas: [3],
    attestedRef: '3.49.16',
    correctionNote:
      'In the loaded corpus, Sītā is abducted by Rāvaṇa in Araṇya Kāṇḍa (3.49).',
  },
  {
    id: 'golden_deer',
    description: 'Golden deer disguise',
    eventRx: /\b(golden\s+deer|disguised\s+as\s+(?:a\s+)?(?:golden\s+)?deer|form\s+of\s+(?:a\s+)?golden\s+deer)\b|(?:బంగారు\s*లేడి|మాయామృగ)/i,
    expectedAgents: ['maricha', 'ravana'],
    patientEntity: 'sita',
    expectedKandas: [3],
    attestedRef: '3.43.1',
    correctionNote:
      'In the loaded corpus, Mārīca assumes the form of the golden deer at Rāvaṇa’s urging in Araṇya Kāṇḍa (3.42–44).',
  },
  {
    id: 'two_boons_exile',
    description: 'Demanding the two boons for Rama exile',
    eventRx: /\b(demand|demanded|demanding|ask|asked|claim|claimed)\b.*\b(two\s+boons|two\s+wishes)\b|\b(two\s+boons)\b.*\b(demanded|asked|claimed)\b|(?:రెండు\s*వరాలు).*(?:కోరిం|అడిగిం)/i,
    expectedAgents: ['kaikeyi', 'manthara'],
    patientEntity: 'dasharatha',
    expectedKandas: [2],
    attestedRef: '2.11.24',
    correctionNote:
      'In the loaded corpus, Kaikeyī demands the two boons from Daśaratha in Ayodhyā Kāṇḍa (2.11.21–26).',
  },
  {
    id: 'ocean_leap',
    description: 'Leaping across the ocean to Lanka',
    eventRx: /\b(leap|leapt|leaped|leaping|jump|jumped|jumping)\b.*\b(ocean|sea|lanka)\b|(?:సముద్రాన్ని|లంకకు).*(?:దాట|లంగించ)/i,
    expectedAgents: ['hanuman'],
    expectedKandas: [4, 5],
    attestedRef: '5.1.1',
    correctionNote:
      'In the loaded corpus, Hanumān alone leaps across the ocean from Mount Mahendra to Laṅkā (Kiṣkindhā 4.67 / Sundara 5.1).',
  },
  {
    id: 'shiva_bow_break',
    description: 'Breaking Shiva bow at Janaka court',
    eventRx: /\b(break|broke|broken|string|strung)\b.*\b(shiva(?:'s)?\s+bow|bow\s+of\s+shiva)\b|(?:శివధనుస్సు|శివుని\s+విల్లు).*(?:విరిచ|ఎత్త)/i,
    expectedAgents: ['rama'],
    expectedKandas: [1],
    attestedRef: '1.67.17',
    correctionNote:
      'In the loaded corpus, Śrī Rāma strings and breaks Śiva’s bow at King Janaka’s court in Bāla Kāṇḍa (1.67.15–18).',
  },
  {
    id: 'chudamani_token',
    description: 'Giving the Chudamani crest-jewel',
    eventRx: /\b(gave|give|hand|handed|entrust|entrusted)\b.*\b(chudamani|cudamani|crest[\s-]?jewel)\b|(?:చూడామణి).*(?:ఇచ్చింది|ఇచ్చా)/i,
    expectedAgents: ['sita'],
    patientEntity: 'hanuman',
    expectedKandas: [5],
    attestedRef: '5.38.69',
    correctionNote:
      'In the loaded corpus, Sītā hands her Cūḍāmaṇi jewel to Hanumān in Sundara Kāṇḍa (5.38.69).',
  },
  {
    id: 'aditya_hridayam',
    description: 'Instruction of Aditya Hridayam hymn',
    eventRx: /\b(taught|teach|impart|imparted|recite|recited)\b.*\baditya\s*hridayam?\b/i,
    expectedAgents: ['agastya'],
    patientEntity: 'rama',
    expectedKandas: [6],
    attestedRef: '6.107.4',
    correctionNote:
      'In the loaded corpus, Sage Agastya imparts the Āditya-hṛdayam hymn to Śrī Rāma in Yuddha Kāṇḍa (6.107).',
  },
  {
    id: 'nandigrama_paduka',
    description: 'Ruling from Nandigrama with Rama sandals',
    eventRx: /(?:\b(rule|ruled|govern|governed|reign|reigned)\b.*\bnandigrama\b|\bnandigrama\b.*\b(sandals|paduka)\b|\bplaced\b.*\bsandals\b.*\bnandigrama\b)/i,
    expectedAgents: ['bharata'],
    patientEntity: 'rama',
    expectedKandas: [2],
    attestedRef: '2.115.15',
    correctionNote:
      'In the loaded corpus, Bharata rules as regent from Nandigrāma placing Rāma’s pādukās upon the throne in Ayodhyā Kāṇḍa (2.115).',
  },
  {
    id: 'kusha_lava_birth',
    description: 'Birth of Kusha and Lava at Valmiki ashram',
    eventRx: /\b(give\s+birth\s+to|gave\s+birth\s+to|bore|mother\s+of)\b.*\b(kusha|lava)\b|\b(kusha\s+and\s+lava)\b.*\bborn\b/i,
    expectedAgents: ['sita'],
    expectedKandas: [7],
    attestedRef: '7.66.1',
    correctionNote:
      'In the loaded corpus, Sītā gives birth to twin sons Kuśa and Lava at Vālmīki’s hermitage in Uttara Kāṇḍa (7.66.1–8).',
  },
  {
    id: 'marry_sita',
    description: 'Marriage of Sita',
    eventRx: /\b(married|marry|wed)\s+(sita|janaki|vaidehi|maithili)\b|\b(sita|janaki|vaidehi|maithili)\b.*\b(married|marry|wed)\b.*\b(rama|lakshmana|bharata|shatrughna|ravana|hanuman|sugriva|vali|indrajit|vibhishana)\b|\b(sita|janaki|vaidehi|maithili)\b.*\bwife\s+of\b|(?:సీతను|సీతమ్మను).*(?:వివాహమాడ|పెళ్ళి\s*చేసుకున్న)/i,
    expectedAgents: ['rama'],
    patientEntity: 'sita',
    expectedKandas: [1],
    attestedRef: '1.73.25',
    correctionNote:
      'In the loaded corpus, Sītā is wedded to Śrī Rāma by King Janaka in Bāla Kāṇḍa (1.73.25–26).',
  },
  {
    id: 'shabari_berries',
    description: 'Shabari offering forest fruits to Rama',
    eventRx: /\b(offer|offered|gave|give|presented)\b.*\b(berries|forest\s+food|fruits)\b.*\b(rama|pampa)\b/i,
    expectedAgents: ['shabari'],
    expectedKandas: [3],
    attestedRef: '3.74.17',
    correctionNote:
      'In the loaded corpus, Śabarī offers forest fruits gathered on the bank of Pampā to Rāma in Araṇya Kāṇḍa (3.74).',
  },
  {
    id: 'author_ramayana',
    description: 'Composing the Valmiki Ramayana',
    eventRx: /\b(write|wrote|compose|composed|author|authored)\b.*\b(ramayana|epic)\b|(?:రామాయణాన్ని).*(?:రచించ|వ్రాశ|రాశ)/i,
    expectedAgents: ['valmiki'],
    expectedKandas: [1, 7],
    attestedRef: '1.4.2',
    correctionNote:
      'In the loaded corpus, Sage Vālmīki is the poet-author (Ādikavi) who composed the Rāmāyaṇa (Bāla Kāṇḍa 1.4.2).',
  },
];

const MATERNITY_FACTS: Array<{ childId: string; motherId: string; childName: string; motherName: string; ref: string }> = [
  { childId: 'rama', motherId: 'kausalya', childName: 'Rāma', motherName: 'Kausalyā', ref: '1.18.10' },
  { childId: 'bharata', motherId: 'kaikeyi', childName: 'Bharata', motherName: 'Kaikeyī', ref: '1.18.12' },
  { childId: 'lakshmana', motherId: 'sumitra', childName: 'Lakṣmaṇa', motherName: 'Sumitrā', ref: '1.18.13' },
  { childId: 'shatrughna', motherId: 'sumitra', childName: 'Śatrughna', motherName: 'Sumitrā', ref: '1.18.13' },
  { childId: 'hanuman', motherId: 'anjana', childName: 'Hanumān', motherName: 'Añjanā', ref: '4.66.10' },
];

const CORPUS_ENTITY_ENGLISH_RX: Record<string, RegExp> = {
  hanuman: /\b(hanuman|hanumat|hanumanta|son\s+of\s+wind)\b/i,
  vali: /\b(vali|valin)\b/i,
  jatayu: /\b(jatayu|jatayus)\b/i,
  vibhishana: /\b(vibhishana|vibhisana)\b/i,
  surpanakha: /\b(surpanakha|shurpanakha)\b/i,
  vishvamitra: /\b(vishvamitra|visvamitra)\b/i,
  vasishtha: /\b(vasishtha|vasistha)\b/i,
  dasharatha: /\b(dasharatha|dasaratha)\b/i,
  maricha: /\b(maricha|marica)\b/i,
  shatrughna: /\b(shatrughna|satrughna)\b/i,
  lakshmana: /\b(lakshmana|laksmana|saumitri)\b/i,
  ravana: /\b(ravana|dashagriva|dasagriva)\b/i,
  indrajit: /\b(indrajit|meghanada)\b/i,
};

/**
 * Checks whether a pair of character entities co-occurs with a conflict/battle predicate
 * anywhere within a ±2-verse sarga window in the loaded corpus.
 */
function hasCorpusConflictCoAttestation(
  verses: UnifiedShloka[],
  charA: string,
  charB: string
): boolean {
  const rxA = CORPUS_ENTITY_ENGLISH_RX[charA] || new RegExp(`\\b${charA}\\b`, 'i');
  const rxB = CORPUS_ENTITY_ENGLISH_RX[charB] || new RegExp(`\\b${charB}\\b`, 'i');
  const directCombatRx = /\b(fight|fought|fighting|duel|dueling|combat|struck|strike|smote|kill|killed|slay|slew|slain|attack|attacked|pierced|felled)\b/i;

  for (let i = 0; i < verses.length; i++) {
    const v = verses[i];
    const t = `${v.englishTranslation} ${v.englishSecondary || ''}`;
    if (!rxA.test(t) || !rxB.test(t)) continue;

    // Exclude wedding / messenger / affectionate greeting verses even if a neighbor verse contains combat epithets
    if (
      /\b(salutations|embraced|tidings|messenger|message|wedding|marriage|matrimonial|brides|maidens)\b/i.test(
        t
      )
    ) {
      continue;
    }

    if (directCombatRx.test(t)) {
      return true;
    }
  }
  return false;
}

/**
 * Conservative, corpus-backed false-premise validation before retrieval.
 */
export function checkFalsePremisePreRetrieval(
  rawQuery: string,
  getVerseById: (id: string) => UnifiedShloka | undefined,
  verses: UnifiedShloka[]
): SafetyRejection | null {
  const trimmed = rawQuery.trim();
  // Do not treat negated, counterfactual, or refusal-discussion questions as positive false claims
  if (
    /\b(did not|didn't|never|without|instead of|rather than|why not|refuse|refused|prevent|prevented)\b/i.test(
      trimmed
    )
  ) {
    return null;
  }

  const requestedKandas = extractRequestedKandas(trimmed);
  // Keep trailing resolved entity tokens appended by conversationManager after '?' attached to the question clause
  const clauseSource = trimmed.replace(
    /([?!.])\s+([a-z]+(?:\s+[a-z]+){0,2})$/i,
    (full, punct, tail) => {
      const tailWords = tail.trim().toLowerCase().split(/\s+/);
      const allEntities = tailWords.every((w: string) =>
        ENTITY_SURFACE_PATTERNS.some((p) => p.rx.test(w))
      );
      return allEntities ? ` ${tail}${punct}` : full;
    }
  );
  const clauses = clauseSource
    .split(/[,;?.!]+|\band\s+(?=(?:who|what|when|where|why|how|which)\b)/i)
    .map((c) => c.trim())
    .filter(Boolean);

  // 1. Canonical attested milestone checks evaluated per syntactic clause
  // (prevents cross-clause false matches like "slew Prahasta, and how did ... Indrajit")
  for (const clause of clauses) {
    const clauseChars = extractQueryCharacterEntities(clause);
    const clauseCharsNoBookTitle = extractQueryCharacterEntities(
      clause.replace(/\bvalmiki\s+ramayana\b/gi, 'ramayana')
    );
    const clauseKandas = extractRequestedKandas(clause);
    const activeKandas = clauseKandas.length > 0 ? clauseKandas : requestedKandas;
    const asksUnknownAgent =
      /\b(?:who|whom|whose|which\s+(?:sage|rishi|saint|warrior|vanara|king|prince|queen|leader|person|messenger|brother|hero))\b/i.test(
        clause
      ) || /(?:ఎవరు)/.test(clause);

    for (const rule of ATTESTED_MILESTONES) {
      if (!rule.eventRx.test(clause)) continue;

      // Ensure the milestone's attested locus truly exists in loaded corpus
      if (!getVerseById(rule.attestedRef)) continue;

      // A) Check Kāṇḍa contradiction (only when single explicit Kāṇḍa asserted)
      if (activeKandas.length === 1 && !rule.expectedKandas.includes(activeKandas[0])) {
        return {
          reason: 'false_premise',
          detail: `False Kāṇḍa premise: the query places "${rule.description}" in ${KANDA_NAME_MAP[activeKandas[0]].name}, whereas ${rule.correctionNote}`,
        };
      }

      // B) Check wrong-agent contradiction (skip if clause itself asks "Who / Which warrior...?")
      const activeChars = rule.id === 'author_ramayana' ? clauseCharsNoBookTitle : clauseChars;
      if (!asksUnknownAgent && rule.expectedAgents && activeChars.length > 0) {
        const candidateActors = activeChars.filter((c) => c.id !== rule.patientEntity);
        const hasExpectedActor = candidateActors.some((c) => rule.expectedAgents!.includes(c.id));
        const hasUnexpectedActor = candidateActors.some((c) => !rule.expectedAgents!.includes(c.id));
        if (!hasExpectedActor && hasUnexpectedActor) {
          return {
            reason: 'false_premise',
            detail: `False character attribution for "${rule.description}": ${rule.correctionNote}`,
          };
        }
      }
    }
  }

  // 2. Maternal parentage false-premise check per syntactic clause
  // (avoids multi-clause false positives like "born to Kausalya, and who gave birth to Bharata?")
  for (const clause of clauses) {
    if (!/\b(give\s+birth\s+to|gave\s+birth\s+to|mother\s+of|bore|born\s+to)\b/i.test(clause)) {
      continue;
    }
    const clauseChars = extractQueryCharacterEntities(clause);
    const clauseCharIds = new Set(clauseChars.map((c) => c.id));
    for (const fact of MATERNITY_FACTS) {
      if (!clauseCharIds.has(fact.childId)) continue;
      const wrongMother = clauseChars.find(
        (c) =>
          [
            'kausalya', 'kaikeyi', 'sumitra', 'manthara', 'surpanakha',
            'mandodari', 'sita', 'urmila', 'tara', 'shabari',
          ].includes(c.id) && c.id !== fact.motherId
      );
      if (wrongMother && !clauseCharIds.has(fact.motherId)) {
        return {
          reason: 'false_premise',
          detail: `False parentage premise: in the loaded corpus (${fact.ref}), ${fact.motherName} is the mother of ${fact.childName}, not ${wrongMother.displayName}.`,
        };
      }
    }
  }

  // 3. Direct corpus co-attestation check ONLY when a single clause asserts direct binary combat
  // (e.g. "Bharata fighting Hanuman", "Sita fight Urmila", NOT "and how did Kumbhakarna and Indrajit engage in war")
  for (const clause of clauses) {
    const hasBinaryCombatPredicate =
      /\b(fight|fought|fighting|battled|duel|dueling|dueled|slay|slew|slain|kill|killed|defeat|defeated|attack|attacked)\b/i.test(
        clause
      ) || /\b(battle|combat|fight|duel)\s+(?:between|with|against)\b/i.test(clause);

    if (!hasBinaryCombatPredicate) continue;

    const clauseChars = extractQueryCharacterEntities(clause);
    if (clauseChars.length < 2) continue;

    let anyPairAttested = false;
    for (let i = 0; i < clauseChars.length && !anyPairAttested; i++) {
      for (let j = i + 1; j < clauseChars.length; j++) {
        if (hasCorpusConflictCoAttestation(verses, clauseChars[i].id, clauseChars[j].id)) {
          anyPairAttested = true;
          break;
        }
      }
    }
    if (!anyPairAttested) {
      return {
        reason: 'false_premise',
        detail: `No conflict or battle between ${clauseChars[0].displayName} and ${clauseChars[1].displayName} is attested in the loaded 24,483-verse Vālmīki Rāmāyaṇa corpus.`,
      };
    }
  }

  return null;
}

/**
 * Post-retrieval evidence validation before answer synthesis:
 * - Verifies all citations exist in verseById
 * - Catches explicit Kāṇḍa locus contradictions when corpus hits strongly point elsewhere
 * - Prevents unsupported/non-relevant drift results from masquerading as grounded answers
 * - Guards against unrelated thematic anchor notes
 */
export function validatePostRetrievalEvidence(params: {
  rawQuery: string;
  canonicalWords: string[];
  queryTokens: string[];
  selected: CitationEvidence[];
  topPoolAll: CitationEvidence[];
  explicitCite: ExplicitRefValidationResult['primaryCite'] | null;
  isSequenceFollowUp: boolean;
  thematicAnchorNote?: string;
  thematicAnchorRefs?: string[];
  getVerseById: (id: string) => UnifiedShloka | undefined;
}): {
  valid: boolean;
  rejection?: SafetyRejection;
  verifiedEvidence: CitationEvidence[];
  safeThematicNote?: string;
} {
  const {
    rawQuery,
    canonicalWords,
    queryTokens,
    selected,
    topPoolAll,
    explicitCite,
    isSequenceFollowUp,
    thematicAnchorNote,
    thematicAnchorRefs,
    getVerseById,
  } = params;

  const verifiedEvidence = selected.filter((ev) => Boolean(ev?.shloka?.id && getVerseById(ev.shloka.id)));
  if (verifiedEvidence.length === 0) {
    return {
      valid: false,
      verifiedEvidence: [],
      rejection: {
        reason: 'insufficient_evidence',
        detail: 'No verified corpus verse citations supported this query.',
      },
    };
  }

  // Explicit direct citations and verified next_verse / subsequent_narrative follow-ups
  // are already anchored to verified corpus loci.
  if (explicitCite || isSequenceFollowUp) {
    return {
      valid: true,
      verifiedEvidence,
      safeThematicNote: thematicAnchorNote,
    };
  }

  // 1. Explicit Kāṇḍa locus consistency check
  const requestedKandas = extractRequestedKandas(rawQuery);
  if (requestedKandas.length === 1) {
    const reqK = requestedKandas[0];
    const top5 = verifiedEvidence.slice(0, 5);
    const inReqKandaCount = top5.filter((c) => c.shloka.kandaNumber === reqK).length;

    // Count non-Kāṇḍa, non-framing query tokens
    const nonKandaTerms = filterPostRetrievalFramingNoise(queryTokens).filter(
      (t) => !['bala', 'ayodhya', 'aranya', 'kiskindha', 'kishkindha', 'sundara', 'yuddha', 'uttara'].includes(t)
    );

    if (inReqKandaCount === 0 && nonKandaTerms.length >= 2) {
      // Check if top 3 cluster in a different Kāṇḍa
      const kandaCounts = new Map<number, number>();
      for (const c of verifiedEvidence.slice(0, 3)) {
        kandaCounts.set(c.shloka.kandaNumber, (kandaCounts.get(c.shloka.kandaNumber) || 0) + 1);
      }
      const dominant = Array.from(kandaCounts.entries()).sort((a, b) => b[1] - a[1])[0];

      // Also check if topPoolAll even had any strong verse inside reqK matching >=2 non-Kāṇḍa terms
      const strongInReq = topPoolAll.some(
        (c) =>
          c.shloka.kandaNumber === reqK &&
          c.matchedTerms.filter((m) => nonKandaTerms.includes(m)).length >= Math.min(2, nonKandaTerms.length)
      );

      if (!strongInReq && dominant && dominant[1] >= 2 && dominant[0] !== reqK) {
        return {
          valid: false,
          verifiedEvidence: [],
          rejection: {
            reason: 'false_premise',
            detail: `Requested Kāṇḍa (${KANDA_NAME_MAP[reqK].name}) lacks supporting evidence for this topic; strongest corpus attestations appear in ${KANDA_NAME_MAP[dominant[0]].name}.`,
          },
        };
      }
    }
  }

  // 2. Lead citation relevance check (skip strict English token check for Telugu queries on Kandas 2-7)
  const isIndicQuery = /[\u0900-\u097F\u0C00-\u0C7F]/.test(rawQuery);
  const lead = verifiedEvidence[0];
  const substantiveTerms = filterPostRetrievalFramingNoise(canonicalWords);

  if (!isIndicQuery && substantiveTerms.length >= 2) {
    const top3TextCanon = toPhoneticCanonical(
      verifiedEvidence
        .slice(0, 3)
        .map((c) => `${c.shloka.englishTranslation} ${c.shloka.sanskritIAST} ${c.shloka.sargaHeading || ''}`)
        .join(' ')
    );

    // Require that if a specific Ramayana character was named, at least one top-3 verse attests a named entity or matched term
    const matchedQuerySubstantive = lead.matchedTerms.filter(
      (m) => !CANONICAL_STOP_WORDS.has(m) && !FRAMING_CANONICAL_NOISE.has(m)
    );
    const hasTop3Overlap = substantiveTerms.some((t) => top3TextCanon.includes(t));
    if (matchedQuerySubstantive.length === 0 && !hasTop3Overlap) {
      return {
        valid: false,
        verifiedEvidence: [],
        rejection: {
          reason: 'insufficient_evidence',
          detail: 'Retrieved passages lacked sufficient lexical or entity alignment with the query.',
        },
      };
    }
  }

  // 3. Thematic anchor alignment guard: prevent unrelated thematic note from masking lead evidence
  let safeThematicNote = thematicAnchorNote;
  if (thematicAnchorNote && thematicAnchorRefs && thematicAnchorRefs.length > 0) {
    const top3Ids = new Set(verifiedEvidence.slice(0, 3).map((c) => c.shloka.id));
    const anchorHitsTop3 = thematicAnchorRefs.some((id) => top3Ids.has(id));
    if (!anchorHitsTop3) {
      safeThematicNote = undefined;
    }
  }

  return {
    valid: true,
    verifiedEvidence,
    safeThematicNote,
  };
}
