import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { toPhoneticCanonical, tokenizeScholarly } from '../shared/linguistics';
import type {
  ClarificationPromptData,
  ConversationMessage,
  ConversationRecord,
  ConversationSummary,
  KandaId,
  RetrievalContext,
  RetrievalSargaRef,
  ScholarlyResponse,
} from '../shared/types';

const CONVERSATION_ID_REGEX = /^[a-zA-Z0-9_-]{8,64}$/;

export type EntityCategory = 'male_character' | 'female_character' | 'location' | 'concept';
export type ReferentCategory = EntityCategory | 'plural_character' | 'any';

export interface ContextResolutionResult {
  usedPriorContext: boolean;
  effectiveQuery: string;
  resolvedEntities: string[];
  ambiguous: boolean;
  candidateReferents?: string[];
  referentCategory?: ReferentCategory;
  clarificationNote?: string;
  retrievalContext?: RetrievalContext;
}

interface EntityDefinition {
  id: string;
  displayName: string;
  category: EntityCategory;
  /** Canonical / stripped-diacritic whole-word forms that safely match in any script */
  aliases: string[];
  /** Extra stems produced by Sanskrit/Telugu inflection stripping (only matched when Devanagari/Telugu/IAST is present) */
  inflectedStems?: string[];
}

const ENTITY_REGISTRY: EntityDefinition[] = [
  // --- Male Characters ---
  {
    id: 'rama',
    displayName: 'Rama',
    category: 'male_character',
    aliases: ['rama', 'ramachandra', 'ramacandra', 'raghava', 'raghuvara', 'dasarathi', 'dasharathi', 'kausaleya', 'kakutstha', 'ramudu', 'ramayya'],
    inflectedStems: ['ram'],
  },
  {
    id: 'lakshmana',
    displayName: 'Lakshmana',
    category: 'male_character',
    aliases: ['lakshmana', 'laksmana', 'lakshman', 'laksman', 'saumitri', 'sumitranandana'],
  },
  {
    id: 'bharata',
    displayName: 'Bharata',
    category: 'male_character',
    aliases: ['bharata', 'barata', 'bharat', 'kaikeyinandan'],
    inflectedStems: ['barat'],
  },
  {
    id: 'shatrughna',
    displayName: 'Shatrughna',
    category: 'male_character',
    aliases: ['shatrughna', 'satrughna', 'satrugna', 'shatrughn'],
  },
  {
    id: 'hanuman',
    displayName: 'Hanuman',
    category: 'male_character',
    aliases: ['hanuman', 'hanumant', 'hanumanta', 'anjaneya', 'maruti', 'pavanaputra', 'vayuputra', 'kesarinandana'],
  },
  {
    id: 'ravana',
    displayName: 'Ravana',
    category: 'male_character',
    aliases: ['ravana', 'ravan', 'dashagriva', 'dasagriva', 'dashanana', 'dasanana', 'lankesa', 'lankesvara', 'paulastya'],
  },
  {
    id: 'vibhishana',
    displayName: 'Vibhishana',
    category: 'male_character',
    aliases: ['vibhishana', 'vibhisana', 'vibisana', 'vibhishan', 'vibisan'],
  },
  {
    id: 'dasharatha',
    displayName: 'Dasharatha',
    category: 'male_character',
    aliases: ['dasharatha', 'dasaratha', 'dasarata', 'dasharath'],
  },
  {
    id: 'valmiki',
    displayName: 'Valmiki',
    category: 'male_character',
    aliases: ['valmiki', 'valmika', 'adikavi'],
  },
  {
    id: 'narada',
    displayName: 'Narada',
    category: 'male_character',
    aliases: ['narada', 'narad'],
  },
  {
    id: 'vishvamitra',
    displayName: 'Vishvamitra',
    category: 'male_character',
    aliases: ['vishvamitra', 'visvamitra', 'kaushika', 'kausika'],
  },
  {
    id: 'vasishtha',
    displayName: 'Vasishtha',
    category: 'male_character',
    aliases: ['vasishtha', 'vasistha', 'vasista'],
  },
  {
    id: 'sugriva',
    displayName: 'Sugriva',
    category: 'male_character',
    aliases: ['sugriva', 'sugriv'],
  },
  {
    id: 'vali',
    displayName: 'Vali',
    category: 'male_character',
    aliases: ['vali', 'valin', 'baali'],
  },
  {
    id: 'angada',
    displayName: 'Angada',
    category: 'male_character',
    aliases: ['angada', 'angad'],
  },
  {
    id: 'jambavan',
    displayName: 'Jambavan',
    category: 'male_character',
    aliases: ['jambavan', 'jambavat', 'jambavanta'],
  },
  {
    id: 'jatayu',
    displayName: 'Jatayu',
    category: 'male_character',
    aliases: ['jatayu', 'jatayus'],
  },
  {
    id: 'sampati',
    displayName: 'Sampati',
    category: 'male_character',
    aliases: ['sampati'],
  },
  {
    id: 'maricha',
    displayName: 'Maricha',
    category: 'male_character',
    aliases: ['maricha', 'marica'],
  },
  {
    id: 'kumbhakarna',
    displayName: 'Kumbhakarna',
    category: 'male_character',
    aliases: ['kumbhakarna', 'kumbakarna'],
  },
  {
    id: 'indrajit',
    displayName: 'Indrajit',
    category: 'male_character',
    aliases: ['indrajit', 'meghanada', 'meganada'],
  },
  {
    id: 'agastya',
    displayName: 'Agastya',
    category: 'male_character',
    aliases: ['agastya'],
  },
  {
    id: 'guha',
    displayName: 'Guha',
    category: 'male_character',
    aliases: ['guha', 'nishadaraja', 'nisadaraja'],
  },
  {
    id: 'janaka',
    displayName: 'Janaka',
    category: 'male_character',
    aliases: ['janaka', 'videha'],
  },
  {
    id: 'kushadhvaja',
    displayName: 'Kushadhvaja',
    category: 'male_character',
    aliases: ['kushadhvaja', 'kusadvaja'],
  },
  {
    id: 'lava',
    displayName: 'Lava',
    category: 'male_character',
    aliases: ['lava'],
  },
  {
    id: 'kusha',
    displayName: 'Kusha',
    category: 'male_character',
    aliases: ['kusha', 'kusa'],
  },
  {
    id: 'kabandha',
    displayName: 'Kabandha',
    category: 'male_character',
    aliases: ['kabandha', 'kabanda'],
  },
  {
    id: 'khara',
    displayName: 'Khara',
    category: 'male_character',
    aliases: ['khara'],
  },
  {
    id: 'dushana',
    displayName: 'Dushana',
    category: 'male_character',
    aliases: ['dushana', 'dusana'],
  },
  {
    id: 'nala',
    displayName: 'Nala',
    category: 'male_character',
    aliases: ['nala'],
  },
  {
    id: 'nila',
    displayName: 'Nila',
    category: 'male_character',
    aliases: ['nila'],
  },

  // --- Female Characters ---
  {
    id: 'sita',
    displayName: 'Sita',
    category: 'female_character',
    aliases: ['sita', 'seeta', 'seetha', 'janaki', 'vaidehi', 'vaidehii', 'maithili', 'maitili', 'bhumija', 'sitay', 'sitamma'],
    inflectedStems: ['sit'],
  },
  {
    id: 'kaikeyi',
    displayName: 'Kaikeyi',
    category: 'female_character',
    aliases: ['kaikeyi', 'kaikeyii'],
  },
  {
    id: 'kausalya',
    displayName: 'Kausalya',
    category: 'female_character',
    aliases: ['kausalya', 'kaushalya'],
  },
  {
    id: 'sumitra',
    displayName: 'Sumitra',
    category: 'female_character',
    aliases: ['sumitra'],
  },
  {
    id: 'manthara',
    displayName: 'Manthara',
    category: 'female_character',
    aliases: ['manthara', 'mantara'],
  },
  {
    id: 'shabari',
    displayName: 'Shabari',
    category: 'female_character',
    aliases: ['shabari', 'sabari'],
  },
  {
    id: 'ahalya',
    displayName: 'Ahalya',
    category: 'female_character',
    aliases: ['ahalya'],
  },
  {
    id: 'surpanakha',
    displayName: 'Surpanakha',
    category: 'female_character',
    aliases: ['surpanakha', 'shurpanakha', 'surpanaka'],
  },
  {
    id: 'mandodari',
    displayName: 'Mandodari',
    category: 'female_character',
    aliases: ['mandodari'],
  },
  {
    id: 'tara',
    displayName: 'Tara',
    category: 'female_character',
    aliases: ['tara'],
  },
  {
    id: 'anjana',
    displayName: 'Anjana',
    category: 'female_character',
    aliases: ['anjana', 'anjani'],
  },
  {
    id: 'trijata',
    displayName: 'Trijata',
    category: 'female_character',
    aliases: ['trijata'],
  },
  {
    id: 'tataka',
    displayName: 'Tataka',
    category: 'female_character',
    aliases: ['tataka', 'tadaka'],
  },
  {
    id: 'urmila',
    displayName: 'Urmila',
    category: 'female_character',
    aliases: ['urmila'],
  },
  {
    id: 'anasuya',
    displayName: 'Anasuya',
    category: 'female_character',
    aliases: ['anasuya', 'anasuyaa'],
  },

  // --- Locations & Sacred Geography ---
  {
    id: 'ayodhya',
    displayName: 'Ayodhya',
    category: 'location',
    aliases: ['ayodhya', 'ayodya', 'saketa', 'kosala'],
  },
  {
    id: 'lanka',
    displayName: 'Lanka',
    category: 'location',
    aliases: ['lanka', 'lankapuri', 'trikuta'],
  },
  {
    id: 'mithila',
    displayName: 'Mithila',
    category: 'location',
    aliases: ['mithila', 'mitila'],
  },
  {
    id: 'dandaka',
    displayName: 'Dandakaranya',
    category: 'location',
    aliases: ['dandaka', 'dandakaranya'],
  },
  {
    id: 'panchavati',
    displayName: 'Panchavati',
    category: 'location',
    aliases: ['panchavati', 'pancavati'],
  },
  {
    id: 'kishkindha',
    displayName: 'Kishkindha',
    category: 'location',
    aliases: ['kishkindha', 'kiskindha', 'kiskinda', 'kishkinda'],
  },
  {
    id: 'ashokavatika',
    displayName: 'Ashokavatika',
    category: 'location',
    aliases: ['ashokavatika', 'asokavatika', 'ashokavana', 'asokavana'],
  },
  {
    id: 'chitrakuta',
    displayName: 'Chitrakuta',
    category: 'location',
    aliases: ['chitrakuta', 'citrakuta'],
  },
  {
    id: 'nandigrama',
    displayName: 'Nandigrama',
    category: 'location',
    aliases: ['nandigrama'],
  },
  {
    id: 'mahendragiri',
    displayName: 'Mahendragiri',
    category: 'location',
    aliases: ['mahendragiri', 'mahendra'],
  },
  {
    id: 'pampa',
    displayName: 'Pampa',
    category: 'location',
    aliases: ['pampa', 'pampasar'],
  },
  {
    id: 'sarayu',
    displayName: 'Sarayu',
    category: 'location',
    aliases: ['sarayu'],
  },
  {
    id: 'rishyamuka',
    displayName: 'Rishyamuka',
    category: 'location',
    aliases: ['rishyamuka', 'rsyamuka', 'risyamuka'],
  },
  {
    id: 'godavari',
    displayName: 'Godavari',
    category: 'location',
    aliases: ['godavari'],
  },
  {
    id: 'siddhashrama',
    displayName: 'Siddhashrama',
    category: 'location',
    aliases: ['siddhashrama', 'siddhasrama'],
  },
  {
    id: 'janasthana',
    displayName: 'Janasthana',
    category: 'location',
    aliases: ['janasthana', 'janastana'],
  },

  // --- Canonical Concepts / Episodes (fallback for "it"/"that") ---
  {
    id: 'saranagati',
    displayName: 'Sharanagati',
    category: 'concept',
    aliases: ['saranagati', 'sharanagati', 'refuge'],
  },
  {
    id: 'paduka',
    displayName: 'Paduka',
    category: 'concept',
    aliases: ['paduka', 'sandals'],
  },
  {
    id: 'ramarajya',
    displayName: 'Ramarajya',
    category: 'concept',
    aliases: ['ramarajya'],
  },
  {
    id: 'setu',
    displayName: 'Setu',
    category: 'concept',
    aliases: ['setu', 'ramasetu'],
  },
  {
    id: 'agnipariksha',
    displayName: 'Agnipariksha',
    category: 'concept',
    aliases: ['agnipariksha', 'agnipariksa'],
  },
];

const ENTITY_BY_ID = new Map<string, EntityDefinition>();
const ALIAS_TO_ENTITY = new Map<string, EntityDefinition>();
const INFLECTED_STEM_TO_ENTITY = new Map<string, EntityDefinition>();

for (const def of ENTITY_REGISTRY) {
  ENTITY_BY_ID.set(def.id, def);
  for (const alias of def.aliases) {
    ALIAS_TO_ENTITY.set(alias, def);
  }
  for (const stem of def.inflectedStems || []) {
    INFLECTED_STEM_TO_ENTITY.set(stem, def);
  }
}

const MALE_PRONOUNS = new Set(['he', 'him', 'his', 'himself', 'అతను', 'అతడు', 'ఆయన', 'सः']);
const FEMALE_PRONOUNS = new Set(['she', 'her', 'hers', 'herself', 'ఆమె', 'सा']);
const PLURAL_PRONOUNS = new Set(['they', 'them', 'their', 'theirs', 'themselves', 'వారు', 'ते']);
const OBJECT_ONLY_PRONOUNS = new Set(['him', 'them']);
const LOCATION_ANAPHORA = new Set([
  'there', 'here', 'अत्र', 'तत्र', 'అక్కడ', 'ఇక్కడ',
]);
const LOCATION_NOUN_CUES = new Set([
  'place', 'location', 'city', 'kingdom', 'forest', 'island', 'ashram',
  'hermitage', 'grove', 'mountain', 'river', 'hill', 'spot', 'region',
]);
const GENERAL_ANAPHORA = new Set([
  'it', 'its', 'itself', 'this', 'that', 'these', 'those',
  'above', 'earlier', 'previous', 'more', 'next', 'continue', 'further',
  'elaborate', 'detail', 'details', 'same', 'such',
  'अतः', 'तत्', 'वह', 'उसने', 'उनका', 'उसकी', 'अधिक',
  'అది', 'ఇది', 'తరువాత', 'మరింత',
]);

const ANAPHORA_MARKERS = new Set([
  ...MALE_PRONOUNS,
  ...FEMALE_PRONOUNS,
  ...PLURAL_PRONOUNS,
  ...LOCATION_ANAPHORA,
  ...GENERAL_ANAPHORA,
]);

const PURE_ELLIPSIS_STARTERS = new Set([
  'why', 'how', 'when', 'where', 'elaborate', 'continue', 'more', 'details',
  'what happened', 'tell me more', 'explain more', 'and then', 'after that',
  'ఎందుకు', 'ఎలా', 'తరువాత',
]);

const OUT_OF_DOMAIN_GUARD = new Set([
  'python', 'javascript', 'typescript', 'reactjs', 'html', 'css', 'sql', 'database',
  'docker', 'kubernetes', 'bitcoin', 'crypto', 'stock', 'stocks', 'nasdaq', 'weather',
  'forecast', 'temperature', 'rain', 'climate', 'football', 'soccer', 'cricket',
  'quantum', 'relativity', 'calculus', 'integral', 'derivative', 'recipe', 'pizza',
  'mortgage', 'chatgpt', 'openai', 'gemini', 'claude', 'machine', 'learning', 'neural',
  'network', 'networks', 'programming', 'coding', 'software', 'compiler', 'algorithm',
  'linux', 'einstein', 'newton', 'darwin', 'photosynthesis', 'capital', 'france',
  'paris', 'london', 'tokyo', 'mumbai', 'hyderabad', 'bangalore', 'mars', 'jupiter',
  'laptop', 'smartphone', 'iphone', 'android', 'netflix', 'movie', 'election', 'tax',
  'gps', 'everest', 'meters', 'kilometers', 'internet', 'wifi', 'email', 'robot',
  'robots', 'spaceship', 'rocket', 'airplane', 'submarine', 'nuclear', 'laser',
  'computer', 'computers', 'telephone', 'telephones', 'phone', 'railway', 'railways',
  'train', 'trains', 'helicopter', 'electricity', 'skyscraper', 'camera', 'television', 'radio',
  'penguin', 'kangaroo',
  'dinosaur', 'dinosaurs', 'socrates', 'plato', 'aristotle', 'napoleon', 'waterloo',
  'shakespeare', 'zeus', 'athena', 'mahabharata', 'mahabharat', 'bhagavad', 'gita',
  'bhagavadgita', 'kurukshetra', 'pandava', 'pandavas', 'kaurava', 'kauravas',
  'yudhishthira', 'yudhistira', 'duryodhana', 'bhishma', 'bisma', 'karna', 'dronacharya',
  'shakuni', 'sakuni', 'draupadi', 'kunti', 'abhimanyu', 'ashwatthama', 'vidura',
  'dhritarashtra', 'hastinapura', 'indraprastha', 'dushasana', 'shishupala', 'jarasandha',
]);

const OUT_OF_DOMAIN_TELUGU_RX =
  /(భగవద్గీత|కురుక్షేత్ర|పాండవులు|కౌరవులు|ద్రౌపది|దుర్యోధను|యుధిష్ఠిర|భీష్మ|కర్ణు|వాతావరణ|స్టాక్|మార్కెట్|కంప్యూటర్|పైథాన్|క్వాంటం|జిపిఎస్|ఎవరెస్ట్|న్యూటన్|ఐన్‌స్టీన్|కిరణజన్య|ఇంటర్నెట్|రోబోట్|రాకెట్|క్రికెట్|మహాభారత)/;

function stripDiacriticsLower(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[।॥.,;:!?'"()\[\]{}<>—–\-]/g, ' ');
}

function extractCanonicalEntities(text: string): EntityDefinition[] {
  if (!text) return [];
  const hasIndicOrIAST = /[\u0900-\u097F\u0C00-\u0C7Fāīūṛṝḷḹṁṃḥṅñṭḍṇśṣ]/i.test(text);

  const surfaceWords = stripDiacriticsLower(text).split(/\s+/).filter(Boolean);
  const phoneticWords = toPhoneticCanonical(text).split(/\s+/).filter(Boolean);
  const scholarlyTokens = tokenizeScholarly(text);

  const found = new Map<string, EntityDefinition>();

  const inspectToken = (tok: string, allowInflectedStem: boolean) => {
    const direct = ALIAS_TO_ENTITY.get(tok);
    if (direct) {
      found.set(direct.id, direct);
      return;
    }
    // Strip simple English possessive/plural 's' suffix when matching entity names (e.g. "lakshmana's" -> "lakshmanas")
    if (tok.endsWith('s') && tok.length > 4) {
      const noS = ALIAS_TO_ENTITY.get(tok.slice(0, -1));
      if (noS) {
        found.set(noS.id, noS);
        return;
      }
    }
    if (allowInflectedStem) {
      const stemmed = INFLECTED_STEM_TO_ENTITY.get(tok);
      if (stemmed) {
        found.set(stemmed.id, stemmed);
      }
    }
  };

  for (const tok of surfaceWords) inspectToken(tok, false);
  for (const tok of phoneticWords) inspectToken(tok, hasIndicOrIAST);
  for (const tok of scholarlyTokens) inspectToken(tok, hasIndicOrIAST);

  return Array.from(found.values());
}

const VALID_KANDA_IDS = new Set<KandaId>([
  'bala',
  'ayodhya',
  'aranya',
  'kishkindha',
  'sundara',
  'yuddha',
  'uttara',
]);

function findEarliestMatchingEntityWordIndex(
  surfaceWords: string[],
  targetCategory: ReferentCategory
): number {
  for (let i = 0; i < surfaceWords.length; i++) {
    const tok = surfaceWords[i];
    let def = ALIAS_TO_ENTITY.get(tok);
    if (!def && tok.endsWith('s') && tok.length > 4) {
      def = ALIAS_TO_ENTITY.get(tok.slice(0, -1));
    }
    if (!def) continue;
    if (
      targetCategory === 'any' ||
      targetCategory === 'plural_character' ||
      def.category === targetCategory
    ) {
      return i;
    }
  }
  return -1;
}

function findEarliestActivePronounWordIndex(
  surfaceWords: string[],
  targetCategory: ReferentCategory
): number {
  const pronounSet =
    targetCategory === 'male_character'
      ? MALE_PRONOUNS
      : targetCategory === 'female_character'
        ? FEMALE_PRONOUNS
        : targetCategory === 'location'
          ? LOCATION_ANAPHORA
          : targetCategory === 'plural_character'
            ? PLURAL_PRONOUNS
            : GENERAL_ANAPHORA;

  for (let i = 0; i < surfaceWords.length; i++) {
    if (pronounSet.has(surfaceWords[i])) {
      return i;
    }
  }
  return -1;
}

function detectSequenceHint(
  rawQuery: string
): 'next_verse' | 'subsequent_narrative' | undefined {
  if (
    /\b(next verse|following verse|next shloka|next sloka|subsequent verse)\b/i.test(
      rawQuery
    )
  ) {
    return 'next_verse';
  }
  if (
    /\b(immediately after|after that|what happened after|what happened next|subsequently|following that|then what happened)\b/i.test(
      rawQuery
    )
  ) {
    return 'subsequent_narrative';
  }
  return undefined;
}

export interface ConversationManagerOptions {
  storageDir: string;
  defaultMaxMessages?: number;
  contextWindowMessages?: number;
  verifyVerseId?: (verseId: string) => boolean;
}

export class ConversationManager {
  private readonly conversationsDir: string;
  private readonly defaultMaxMessages: number;
  private readonly contextWindowMessages: number;
  private readonly verifyVerseId?: (verseId: string) => boolean;
  /**
   * In-memory FIFO promise chains keyed by conversation ID.
   * NOTE: Protects read-modify-write sequences within a single server process only;
   * multi-process concurrency would require OS file locks or an external database.
   */
  private readonly writeQueues = new Map<string, Promise<unknown>>();

  constructor(options: ConversationManagerOptions) {
    this.conversationsDir = path.resolve(options.storageDir);
    const envMax = Number(process.env.CONVERSATION_MAX_MESSAGES || 40);
    const configuredMax = options.defaultMaxMessages ?? (Number.isFinite(envMax) ? envMax : 40);
    this.defaultMaxMessages = Math.max(2, Math.min(200, Math.floor(configuredMax)));
    this.contextWindowMessages = Math.max(2, Math.min(20, options.contextWindowMessages ?? 6));
    this.verifyVerseId = options.verifyVerseId;
    fs.mkdirSync(this.conversationsDir, { recursive: true });
  }

  public isValidId(id: string): boolean {
    return typeof id === 'string' && CONVERSATION_ID_REGEX.test(id);
  }

  /**
   * Executes operations targeting the same conversation ID sequentially while
   * allowing operations on different conversation IDs to proceed independently.
   * A failed operation never blocks subsequent queued operations.
   */
  public async runSerialized<T>(
    conversationId: string,
    operation: () => Promise<T> | T
  ): Promise<T> {
    const key = this.isValidId(conversationId) ? conversationId : '__invalid__';
    const previous = this.writeQueues.get(key) ?? Promise.resolve();

    const runPromise = previous
      .catch(() => undefined)
      .then(() => operation());

    const tail = runPromise.then(
      () => undefined,
      () => undefined
    );
    this.writeQueues.set(key, tail);

    tail.then(() => {
      if (this.writeQueues.get(key) === tail) {
        this.writeQueues.delete(key);
      }
    });

    return runPromise;
  }

  private getFilePath(id: string): string {
    if (!this.isValidId(id)) {
      throw new Error('Invalid conversation ID format');
    }
    return path.join(this.conversationsDir, `${id}.json`);
  }

  private writeAtomic(record: ConversationRecord): void {
    const filePath = this.getFilePath(record.id);
    const tmpPath = `${filePath}.${crypto.randomBytes(6).toString('hex')}.tmp`;
    try {
      fs.writeFileSync(tmpPath, JSON.stringify(record, null, 2), 'utf8');
      fs.renameSync(tmpPath, filePath);
    } catch (err) {
      try {
        if (fs.existsSync(tmpPath)) {
          fs.unlinkSync(tmpPath);
        }
      } catch {
        // Ignore secondary temp-cleanup error
      }
      throw err;
    }
  }

  private readRecord(id: string): ConversationRecord | null {
    if (!this.isValidId(id)) return null;
    const filePath = path.join(this.conversationsDir, `${id}.json`);
    if (!fs.existsSync(filePath)) return null;
    try {
      const raw = JSON.parse(fs.readFileSync(filePath, 'utf8')) as ConversationRecord;
      if (!raw || raw.id !== id || !Array.isArray(raw.messages)) return null;
      return raw;
    } catch {
      return null;
    }
  }

  public createConversation(params?: { title?: string; maxMessages?: number }): ConversationRecord {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const rawTitle = typeof params?.title === 'string' ? params.title.trim() : '';
    const title = rawTitle ? rawTitle.slice(0, 120) : 'New Scholarly Inquiry';
    const requestedMax = Number(params?.maxMessages);
    const maxMessages =
      Number.isFinite(requestedMax) && requestedMax >= 2
        ? Math.min(200, Math.floor(requestedMax))
        : this.defaultMaxMessages;

    const record: ConversationRecord = {
      id,
      title,
      createdAt: now,
      updatedAt: now,
      maxMessages,
      messages: [],
    };

    this.writeAtomic(record);
    return record;
  }

  public getConversation(id: string): ConversationRecord | null {
    const rec = this.readRecord(id);
    if (!rec) return null;
    // Ensure strict chronological order
    rec.messages.sort((a, b) => a.timestamp.localeCompare(b.timestamp));
    return rec;
  }

  public listConversations(limit = 30): ConversationSummary[] {
    if (!fs.existsSync(this.conversationsDir)) return [];
    const files = fs.readdirSync(this.conversationsDir).filter((f) => f.endsWith('.json'));
    const summaries: ConversationSummary[] = [];

    for (const file of files) {
      const id = file.replace(/\.json$/, '');
      const rec = this.readRecord(id);
      if (!rec) continue;
      summaries.push({
        id: rec.id,
        title: rec.title,
        createdAt: rec.createdAt,
        updatedAt: rec.updatedAt,
        messageCount: rec.messages.length,
      });
    }

    summaries.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    return summaries.slice(0, Math.max(1, limit));
  }

  public deleteConversation(id: string): boolean {
    if (!this.isValidId(id)) return false;
    const filePath = path.join(this.conversationsDir, `${id}.json`);
    if (!fs.existsSync(filePath)) return false;
    fs.unlinkSync(filePath);
    return true;
  }

  private allocateMonotonicTimestamps(rec: ConversationRecord): {
    userIso: string;
    assistantIso: string;
  } {
    const lastTs =
      rec.messages.length > 0 ? Date.parse(rec.messages[rec.messages.length - 1].timestamp) : 0;
    const nowMs = Date.now();
    const userMs = Math.max(nowMs, Number.isFinite(lastTs) && lastTs > 0 ? lastTs + 1 : nowMs);
    const assistantMs = userMs + 1;
    return {
      userIso: new Date(userMs).toISOString(),
      assistantIso: new Date(assistantMs).toISOString(),
    };
  }

  private formatDisplayName(candidateId: string): string {
    const clean = typeof candidateId === 'string' ? candidateId.trim().toLowerCase() : '';
    if (!clean) return '';
    const known = ENTITY_BY_ID.get(clean);
    if (known) return known.displayName;
    return clean.charAt(0).toUpperCase() + clean.slice(1);
  }

  private formatReadableChoiceList(names: string[]): string {
    if (names.length === 0) return '';
    if (names.length === 1) return names[0];
    if (names.length === 2) return `${names[0]} or ${names[1]}`;
    return `${names.slice(0, -1).join(', ')}, or ${names[names.length - 1]}`;
  }

  /**
   * Builds a safe clarification payload even if resolver metadata is partially missing or malformed.
   */
  public buildClarificationPrompt(
    originalQuery: string,
    contextApplied?: Partial<ContextResolutionResult> | null
  ): ClarificationPromptData {
    const safeQuery = typeof originalQuery === 'string' ? originalQuery.trim() : '';
    const rawCandidates = Array.isArray(contextApplied?.candidateReferents)
      ? contextApplied!.candidateReferents
      : [];

    const candidateReferents: string[] = [];
    const seen = new Set<string>();
    for (const item of rawCandidates) {
      if (typeof item !== 'string') continue;
      const normalized = item.trim().toLowerCase();
      if (!normalized || seen.has(normalized)) continue;
      seen.add(normalized);
      candidateReferents.push(normalized);
    }

    const candidateDisplayNames = candidateReferents
      .map((id) => this.formatDisplayName(id))
      .filter(Boolean);

    const referentCategory =
      typeof contextApplied?.referentCategory === 'string'
        ? contextApplied.referentCategory
        : undefined;

    const categoryNoun =
      referentCategory === 'male_character' || referentCategory === 'female_character'
        ? 'character'
        : referentCategory === 'location'
          ? 'location'
          : 'referent';

    let clarificationQuestion = '';
    if (candidateDisplayNames.length >= 2) {
      clarificationQuestion = `Could you clarify which ${categoryNoun} you mean in "${safeQuery}" — ${this.formatReadableChoiceList(candidateDisplayNames)}?`;
    } else if (
      typeof contextApplied?.clarificationNote === 'string' &&
      contextApplied.clarificationNote.trim()
    ) {
      clarificationQuestion = contextApplied.clarificationNote.trim();
    } else {
      clarificationQuestion = `Could you clarify which character or location your question "${safeQuery}" refers to?`;
    }

    return {
      originalQuery: safeQuery,
      clarificationQuestion,
      candidateReferents,
      candidateDisplayNames,
      referentCategory,
    };
  }

  public appendClarificationExchange(params: {
    conversationId: string;
    userContent: string;
    clarification: ClarificationPromptData;
  }): {
    conversation: ConversationRecord;
    userMessage: ConversationMessage;
    assistantMessage: ConversationMessage;
  } {
    const rec = this.getConversation(params.conversationId);
    if (!rec) {
      throw new Error(`Conversation ${params.conversationId} not found`);
    }

    const { userIso, assistantIso } = this.allocateMonotonicTimestamps(rec);

    const userMessage: ConversationMessage = {
      id: crypto.randomUUID(),
      conversationId: rec.id,
      role: 'user',
      content: params.userContent,
      timestamp: userIso,
    };

    const assistantMessage: ConversationMessage = {
      id: crypto.randomUUID(),
      conversationId: rec.id,
      role: 'assistant',
      kind: 'clarification',
      content: params.clarification.clarificationQuestion,
      timestamp: assistantIso,
      clarification: params.clarification,
    };

    rec.messages.push(userMessage, assistantMessage);

    const cap = rec.maxMessages || this.defaultMaxMessages;
    if (rec.messages.length > cap) {
      rec.messages = rec.messages.slice(-cap);
    }

    if (rec.title === 'New Scholarly Inquiry' && params.userContent.trim()) {
      rec.title = params.userContent.trim().slice(0, 88);
    }

    rec.updatedAt = assistantMessage.timestamp;
    this.writeAtomic(rec);

    return {
      conversation: rec,
      userMessage,
      assistantMessage,
    };
  }

  public appendExchange(params: {
    conversationId: string;
    userContent: string;
    assistantContent: string;
    scholarlyResponse: ScholarlyResponse;
  }): {
    conversation: ConversationRecord;
    userMessage: ConversationMessage;
    assistantMessage: ConversationMessage;
  } {
    const rec = this.getConversation(params.conversationId);
    if (!rec) {
      throw new Error(`Conversation ${params.conversationId} not found`);
    }

    const { userIso, assistantIso } = this.allocateMonotonicTimestamps(rec);

    const userMessage: ConversationMessage = {
      id: crypto.randomUUID(),
      conversationId: rec.id,
      role: 'user',
      content: params.userContent,
      timestamp: userIso,
    };

    const assistantMessage: ConversationMessage = {
      id: crypto.randomUUID(),
      conversationId: rec.id,
      role: 'assistant',
      kind: 'scholarly',
      content: params.assistantContent,
      timestamp: assistantIso,
      scholarlyResponse: params.scholarlyResponse,
    };

    rec.messages.push(userMessage, assistantMessage);

    // Enforce configurable message history cap (keep most recent N messages)
    const cap = rec.maxMessages || this.defaultMaxMessages;
    if (rec.messages.length > cap) {
      rec.messages = rec.messages.slice(-cap);
    }

    // Set conversation title from the first user prompt if still default
    if (rec.title === 'New Scholarly Inquiry' && params.userContent.trim()) {
      rec.title = params.userContent.trim().slice(0, 88);
    }

    rec.updatedAt = assistantMessage.timestamp;
    this.writeAtomic(rec);

    return {
      conversation: rec,
      userMessage,
      assistantMessage,
    };
  }

  private detectTargetReferentCategory(surfaceWords: string[], rawQuery: string): {
    hasAnaphora: boolean;
    hasObjectOnlyPronoun: boolean;
    targetCategory: ReferentCategory;
    isElliptical: boolean;
  } {
    const wordSet = new Set(surfaceWords);
    const lowerJoined = surfaceWords.join(' ');

    const hasFemale = surfaceWords.some((w) => FEMALE_PRONOUNS.has(w));
    const hasMale = surfaceWords.some((w) => MALE_PRONOUNS.has(w));
    const hasPlural = surfaceWords.some((w) => PLURAL_PRONOUNS.has(w));
    const hasObjectOnlyPronoun = surfaceWords.some((w) => OBJECT_ONLY_PRONOUNS.has(w));
    const hasLocationAnaphora =
      surfaceWords.some((w) => LOCATION_ANAPHORA.has(w)) ||
      /\b(that|this|the same)\s+(place|city|kingdom|forest|island|ashram|hermitage|grove|mountain|river|hill|spot|region)\b/i.test(
        rawQuery
      );
    const hasLocationNoun = surfaceWords.some((w) => LOCATION_NOUN_CUES.has(w));
    const hasGeneralAnaphora = surfaceWords.some((w) => GENERAL_ANAPHORA.has(w));

    // Female/male pronouns take strict precedence over generic interrogatives like "where"
    // (e.g., "Where was she kept?" asks for a location *about* Sita, not a prior location)
    if (hasFemale && !hasMale) {
      return {
        hasAnaphora: true,
        hasObjectOnlyPronoun,
        targetCategory: 'female_character',
        isElliptical: false,
      };
    }
    if (hasMale && !hasFemale) {
      return {
        hasAnaphora: true,
        hasObjectOnlyPronoun,
        targetCategory: 'male_character',
        isElliptical: false,
      };
    }
    if (hasLocationAnaphora || (hasLocationNoun && hasGeneralAnaphora)) {
      return {
        hasAnaphora: true,
        hasObjectOnlyPronoun: false,
        targetCategory: 'location',
        isElliptical: false,
      };
    }
    if (hasPlural) {
      return {
        hasAnaphora: true,
        hasObjectOnlyPronoun,
        targetCategory: 'plural_character',
        isElliptical: false,
      };
    }
    if (hasGeneralAnaphora) {
      return {
        hasAnaphora: true,
        hasObjectOnlyPronoun: false,
        targetCategory: 'any',
        isElliptical: false,
      };
    }

    // Genuine short elliptical follow-ups without explicit pronouns (e.g., "Why?", "Tell me more", "What happened next?")
    const isShortFollowUp =
      surfaceWords.length <= 4 &&
      (wordSet.size <= 2 ||
        PURE_ELLIPSIS_STARTERS.has(lowerJoined) ||
        /^(why|how|when|and then|what happened|which kanda|which sarga|elaborate|tell me more|explain further)\b/i.test(
          lowerJoined
        ));

    return {
      hasAnaphora: false,
      hasObjectOnlyPronoun: false,
      targetCategory: 'any',
      isElliptical: isShortFollowUp,
    };
  }

  private analyzeTurnShift(
    queryText: string,
    prevMsg?: ConversationMessage
  ): {
    trimmed: string;
    surfaceWords: string[];
    currentEntities: EntityDefinition[];
    currentEntityIds: Set<string>;
    currentHasExplicitCitation: boolean;
    hasOutOfDomainTerm: boolean;
    isClarificationReply: boolean;
    hasAnaphora: boolean;
    hasObjectOnlyPronoun: boolean;
    targetCategory: ReferentCategory;
    isElliptical: boolean;
    sequenceHint: 'next_verse' | 'subsequent_narrative' | undefined;
    isTopicBoundary: boolean;
  } {
    const trimmed = queryText.trim();
    const surfaceWords = stripDiacriticsLower(trimmed).split(/\s+/).filter(Boolean);
    const canonWords = toPhoneticCanonical(trimmed).split(/\s+/).filter(Boolean);

    const currentEntities = extractCanonicalEntities(trimmed);
    const currentEntityIds = new Set(currentEntities.map((e) => e.id));
    const currentHasExplicitCitation =
      /\b\d{1,4}\s*[.\-:]\s*\d{1,4}\s*[.\-:]\s*\d{1,4}\b/.test(trimmed) ||
      /\b(?:kanda|kāṇḍa|canto)\s*(?:0|[89]|[1-9]\d+)\b/i.test(trimmed) ||
      /\b(?:0|[89]|[1-9]\d+|eighth|ninth|tenth|eleventh|twelfth|zeroth)\s*(?:th|st|nd|rd)?\s*(?:kanda|kāṇḍa|canto)\b/i.test(
        trimmed
      ) ||
      /(?:sarga|chapter|canto|सर्ग|సర్గ)\s*\d{1,4}/i.test(trimmed) ||
      (/\b(bala|baala|bāla|ayodhya|ayodhyā|aranya|araṇya|kishkindha|kiṣkindhā|kiskindha|sundara|yuddha|yudha|uttara)\b/i.test(
        trimmed
      ) &&
        /\b\d{1,4}\s*[.\-:]\s*\d{1,4}\b/.test(trimmed));

    const hasOutOfDomainTerm =
      OUT_OF_DOMAIN_TELUGU_RX.test(trimmed) ||
      surfaceWords.some((w) => OUT_OF_DOMAIN_GUARD.has(w)) ||
      canonWords.some((w) => OUT_OF_DOMAIN_GUARD.has(w));

    const isClarificationReply = Boolean(
      prevMsg?.role === 'assistant' &&
        prevMsg.kind === 'clarification' &&
        prevMsg.clarification?.originalQuery &&
        currentEntities.length === 1 &&
        surfaceWords.length <= 4
    );

    const { hasAnaphora, hasObjectOnlyPronoun, targetCategory, isElliptical } =
      this.detectTargetReferentCategory(surfaceWords, trimmed);
    const sequenceHint = detectSequenceHint(trimmed);

    const hasMatchingCurrentEntity =
      targetCategory === 'male_character'
        ? currentEntities.some((e) => e.category === 'male_character')
        : targetCategory === 'female_character'
          ? currentEntities.some((e) => e.category === 'female_character')
          : targetCategory === 'location'
            ? currentEntities.some((e) => e.category === 'location')
            : currentEntities.length > 0;

    const earliestPronounIdx = hasAnaphora
      ? findEarliestActivePronounWordIndex(surfaceWords, targetCategory)
      : -1;
    const earliestEntityIdx = hasMatchingCurrentEntity
      ? findEarliestMatchingEntityWordIndex(surfaceWords, targetCategory)
      : -1;

    const pronounPrecedesNewEntity =
      earliestPronounIdx >= 0 &&
      earliestEntityIdx >= 0 &&
      earliestPronounIdx < earliestEntityIdx;

    const currentSatisfiesTarget =
      !hasObjectOnlyPronoun &&
      !pronounPrecedesNewEntity &&
      hasMatchingCurrentEntity;

    const isTopicBoundary =
      !isClarificationReply &&
      (hasOutOfDomainTerm ||
        currentHasExplicitCitation ||
        (currentEntities.length > 0 && (!hasAnaphora || currentSatisfiesTarget)) ||
        (!hasAnaphora && !isElliptical && !sequenceHint));

    return {
      trimmed,
      surfaceWords,
      currentEntities,
      currentEntityIds,
      currentHasExplicitCitation,
      hasOutOfDomainTerm,
      isClarificationReply,
      hasAnaphora,
      hasObjectOnlyPronoun,
      targetCategory,
      isElliptical,
      sequenceHint,
      isTopicBoundary,
    };
  }

  /**
   * Finds the start index of the active conversational topic within `recent`
   * by locating the latest explicit topic shift, standalone query, or explicit citation.
   * Historical messages before this boundary remain persisted/displayed but do not
   * leak into retrieval context for follow-ups of the newer topic.
   */
  private findActiveTopicStartIndex(recent: ConversationMessage[]): number {
    let activeStart = 0;
    for (let i = 1; i < recent.length; i++) {
      const msg = recent[i];
      if (msg.role !== 'user' || typeof msg.content !== 'string' || !msg.content.trim()) {
        continue;
      }
      const prevMsg = i > 0 ? recent[i - 1] : undefined;
      const analysis = this.analyzeTurnShift(msg.content, prevMsg);
      if (analysis.isTopicBoundary) {
        activeStart = i;
      }
    }
    return activeStart;
  }

  private buildEmptyRetrievalContext(isTopicShift: boolean): RetrievalContext {
    return {
      isFollowUp: false,
      isTopicShift,
      recentUserQuestions: [],
      resolvedEntities: [],
      kandaNumbers: [],
      sargaRefs: [],
      citedVerseIds: [],
    };
  }

  private buildFollowUpRetrievalContext(params: {
    recent: ConversationMessage[];
    resolvedEntities: string[];
    sequenceHint?: 'next_verse' | 'subsequent_narrative';
    topicSummary?: string;
  }): RetrievalContext {
    const { recent, resolvedEntities, sequenceHint, topicSummary } = params;

    const recentUserQuestions = recent
      .filter((m) => m.role === 'user' && typeof m.content === 'string' && m.content.trim())
      .slice(-2)
      .map((m) => m.content.trim().slice(0, 200));

    const kandaNumbers: number[] = [];
    const seenKandas = new Set<number>();
    const sargaRefs: RetrievalSargaRef[] = [];
    const seenSargas = new Set<string>();
    const citedVerseIds: string[] = [];
    const seenVerses = new Set<string>();

    // Prefer the latest relevant in-scope assistant response within the active topic slice,
    // only supplementing from earlier same-topic responses in the same Kanda when < 4 citations.
    let anchorKandaNumber: number | null = null;
    let foundLatestRelevantAssistant = false;

    for (let i = recent.length - 1; i >= 0; i--) {
      const msg = recent[i];
      if (
        msg.role !== 'assistant' ||
        msg.kind === 'clarification' ||
        !msg.scholarlyResponse?.inScope
      ) {
        continue;
      }

      const citations = Array.isArray(msg.scholarlyResponse.citations)
        ? msg.scholarlyResponse.citations.slice(0, 4)
        : [];

      const isLatestAssistant = !foundLatestRelevantAssistant;
      if (citations.length > 0) {
        foundLatestRelevantAssistant = true;
      }

      for (const cite of citations) {
        const shloka = cite?.shloka;
        if (!shloka || typeof shloka !== 'object') continue;

        const cleanId = typeof shloka.id === 'string' ? shloka.id.trim() : '';
        if (!cleanId) continue;
        if (this.verifyVerseId && !this.verifyVerseId(cleanId)) {
          continue;
        }

        const kNum = Number(shloka.kandaNumber);
        const sNum = Number(shloka.sarga);
        const kId = shloka.kandaId;
        const hasValidKanda = Number.isInteger(kNum) && kNum >= 1 && kNum <= 7;

        if (isLatestAssistant && anchorKandaNumber === null && hasValidKanda) {
          anchorKandaNumber = kNum;
        }

        // When supplementing from an earlier assistant turn in the same topic slice,
        // require same Kanda alignment so unrelated older passages are never aggregated.
        if (!isLatestAssistant && anchorKandaNumber !== null && hasValidKanda && kNum !== anchorKandaNumber) {
          continue;
        }

        if (!seenVerses.has(cleanId) && citedVerseIds.length < 4) {
          seenVerses.add(cleanId);
          citedVerseIds.push(cleanId);
        }

        if (hasValidKanda && !seenKandas.has(kNum) && kandaNumbers.length < 2) {
          seenKandas.add(kNum);
          kandaNumbers.push(kNum);
        }

        if (
          typeof kId === 'string' &&
          VALID_KANDA_IDS.has(kId as KandaId) &&
          hasValidKanda &&
          Number.isInteger(sNum) &&
          sNum >= 1
        ) {
          const sKey = `${kId}:${sNum}`;
          if (!seenSargas.has(sKey) && sargaRefs.length < 3) {
            seenSargas.add(sKey);
            sargaRefs.push({
              kandaNumber: kNum,
              kandaId: kId as KandaId,
              sarga: sNum,
            });
          }
        }
      }

      if (citedVerseIds.length >= 4) {
        break;
      }
    }

    const displayNames = resolvedEntities
      .map((id) => ENTITY_BY_ID.get(id)?.displayName || id)
      .filter(Boolean);

    const computedSummary =
      topicSummary ||
      (displayNames.length > 0
        ? `Continuing discussion of ${displayNames.join(', ')}`
        : recentUserQuestions.length > 0
          ? `Follow-up to: ${recentUserQuestions[recentUserQuestions.length - 1].slice(0, 120)}`
          : undefined);

    return {
      isFollowUp: true,
      isTopicShift: false,
      recentUserQuestions,
      resolvedEntities: [...resolvedEntities],
      topicSummary: computedSummary,
      kandaNumbers,
      sargaRefs,
      citedVerseIds,
      ...(sequenceHint ? { sequenceHint } : {}),
    };
  }

  /**
   * Resolves follow-up pronouns and elliptical queries against this conversation's
   * active topic history only (never across conversations or across prior topic shifts)
   * without modifying retrieval internals.
   */
  public resolveConversationalContext(
    conversation: ConversationRecord,
    newQuery: string
  ): ContextResolutionResult {
    const trimmed = newQuery.trim();
    if (!trimmed || conversation.messages.length === 0) {
      return {
        usedPriorContext: false,
        effectiveQuery: trimmed,
        resolvedEntities: [],
        ambiguous: false,
        retrievalContext: this.buildEmptyRetrievalContext(false),
      };
    }

    const recent = conversation.messages.slice(-this.contextWindowMessages);
    const activeTopicStartIdx = this.findActiveTopicStartIndex(recent);
    const activeTopicMessages = recent.slice(activeTopicStartIdx);
    const lastMsg = conversation.messages[conversation.messages.length - 1];

    const turn = this.analyzeTurnShift(trimmed, lastMsg);

    // Never inject prior Ramayana context onto out-of-domain questions or explicit verse citations
    if (turn.hasOutOfDomainTerm || turn.currentHasExplicitCitation) {
      return {
        usedPriorContext: false,
        effectiveQuery: trimmed,
        resolvedEntities: [],
        ambiguous: false,
        retrievalContext: this.buildEmptyRetrievalContext(true),
      };
    }

    // If the immediately preceding turn was a clarification prompt and the user replies briefly
    // with one of the candidate names (e.g., "Rama" or "I meant Rama"), combine it with the
    // original ambiguous question so the scholarly engine answers the full intended inquiry.
    if (turn.isClarificationReply && lastMsg?.clarification?.originalQuery) {
      const chosen = turn.currentEntities[0];
      const orig = lastMsg.clarification.originalQuery.trim();
      if (orig) {
        const resolved = [chosen.id];
        return {
          usedPriorContext: true,
          effectiveQuery: `${orig} ${chosen.id}`,
          resolvedEntities: resolved,
          ambiguous: false,
          referentCategory: chosen.category,
          retrievalContext: this.buildFollowUpRetrievalContext({
            recent: activeTopicMessages,
            resolvedEntities: resolved,
            topicSummary: `Clarified inquiry regarding ${chosen.displayName}`,
          }),
        };
      }
    }

    if (turn.isTopicBoundary) {
      return {
        usedPriorContext: false,
        effectiveQuery: trimmed,
        resolvedEntities: [],
        ambiguous: false,
        retrievalContext: this.buildEmptyRetrievalContext(true),
      };
    }

    const { currentEntityIds, targetCategory, sequenceHint } = turn;

    // Inspect only the active topic slice within THIS conversation
    interface ScoredCandidate {
      def: EntityDefinition;
      totalScore: number;
      userScore: number;
      assistantScore: number;
      lastUserTurnIdx: number;
      lastAnyTurnIdx: number;
    }

    const candidates = new Map<string, ScoredCandidate>();
    const addScore = (
      def: EntityDefinition,
      turnIdx: number,
      userDelta: number,
      assistantDelta: number
    ) => {
      const existing = candidates.get(def.id) ?? {
        def,
        totalScore: 0,
        userScore: 0,
        assistantScore: 0,
        lastUserTurnIdx: -1,
        lastAnyTurnIdx: -1,
      };
      existing.userScore += userDelta;
      existing.assistantScore += assistantDelta;
      existing.totalScore += userDelta + assistantDelta;
      if (userDelta > 0) existing.lastUserTurnIdx = Math.max(existing.lastUserTurnIdx, turnIdx);
      existing.lastAnyTurnIdx = Math.max(existing.lastAnyTurnIdx, turnIdx);
      candidates.set(def.id, existing);
    };

    let lastCitedKanda: string | null = null;
    let lastCitedVerseId: string | null = null;
    let hadInScopeTurn = false;

    for (let i = 0; i < activeTopicMessages.length; i++) {
      const msg = activeTopicMessages[i];
      const recencyWeight = i + 1;

      if (msg.role === 'user') {
        const nextMsg = activeTopicMessages[i + 1];
        const pairedAssistantRejected = Boolean(
          nextMsg &&
            nextMsg.role === 'assistant' &&
            nextMsg.kind !== 'clarification' &&
            nextMsg.scholarlyResponse?.inScope === false
        );
        if (!pairedAssistantRejected) {
          const entities = extractCanonicalEntities(msg.content);
          for (const def of entities) {
            addScore(def, i, 12 * recencyWeight, 0);
          }
        }
      } else if (
        msg.role === 'assistant' &&
        msg.kind !== 'clarification' &&
        msg.scholarlyResponse?.inScope
      ) {
        hadInScopeTurn = true;
        const sr = msg.scholarlyResponse;

        // Deduplicate per assistant message so repeated mentions across citations + thesis
        // do not inflate incidental verse characters above explicit user subjects.
        const bestAssistantMention = new Map<string, { def: EntityDefinition; weight: number }>();
        const recordAssistantMention = (def: EntityDefinition, weight: number) => {
          const prev = bestAssistantMention.get(def.id);
          if (!prev || weight > prev.weight) {
            bestAssistantMention.set(def.id, { def, weight });
          }
        };

        const citations = Array.isArray(sr.citations) ? sr.citations.slice(0, 3) : [];
        for (let cIdx = 0; cIdx < citations.length; cIdx++) {
          const shloka = citations[cIdx]?.shloka;
          if (!shloka) continue;
          const citationText = [
            shloka.sargaHeading || '',
            shloka.englishTranslation || '',
            shloka.sanskritIAST || '',
          ].join(' ');
          const citeEntities = extractCanonicalEntities(citationText);
          const citeWeight = cIdx === 0 ? 2.5 * recencyWeight : 1.5 * recencyWeight;
          for (const def of citeEntities) {
            recordAssistantMention(def, citeWeight);
          }
        }

        const thesisEntities = extractCanonicalEntities(sr.thesis || '');
        for (const def of thesisEntities) {
          recordAssistantMention(def, 1.5 * recencyWeight);
        }

        for (const { def, weight } of bestAssistantMention.values()) {
          addScore(def, i, 0, weight);
        }

        const topCite = citations[0]?.shloka;
        if (topCite && typeof topCite.id === 'string' && topCite.id.trim()) {
          const cleanId = topCite.id.trim();
          if (!this.verifyVerseId || this.verifyVerseId(cleanId)) {
            lastCitedKanda = typeof topCite.kandaName === 'string' ? topCite.kandaName : null;
            lastCitedVerseId = cleanId;
          }
        }
      }
    }

    if (!hadInScopeTurn && candidates.size === 0) {
      return {
        usedPriorContext: false,
        effectiveQuery: trimmed,
        resolvedEntities: [],
        ambiguous: false,
        retrievalContext: this.buildEmptyRetrievalContext(false),
      };
    }

    // Handle explicit next-verse requests via verified retrieval context hints (never fabricate IDs)
    if (sequenceHint === 'next_verse') {
      const retrievalContext = this.buildFollowUpRetrievalContext({
        recent: activeTopicMessages,
        resolvedEntities: lastCitedVerseId ? [lastCitedVerseId] : [],
        sequenceHint: 'next_verse',
        topicSummary: lastCitedVerseId
          ? `Sequential verse continuation after ${lastCitedVerseId}`
          : 'Sequential verse continuation',
      });
      const hasValidReference = retrievalContext.citedVerseIds.length > 0;
      return {
        usedPriorContext: hasValidReference,
        effectiveQuery: trimmed,
        resolvedEntities: lastCitedKanda && lastCitedVerseId ? [lastCitedKanda, lastCitedVerseId] : [],
        ambiguous: false,
        referentCategory: 'any',
        retrievalContext,
      };
    }

    // Filter out entities already present in the current query, then apply category constraints
    const pool = Array.from(candidates.values()).filter((c) => {
      if (currentEntityIds.has(c.def.id)) return false;
      if (targetCategory === 'male_character') return c.def.category === 'male_character';
      if (targetCategory === 'female_character') return c.def.category === 'female_character';
      if (targetCategory === 'location') return c.def.category === 'location';
      if (targetCategory === 'plural_character') {
        return c.def.category === 'male_character' || c.def.category === 'female_character';
      }
      return true;
    });

    if (pool.length === 0) {
      return {
        usedPriorContext: false,
        effectiveQuery: trimmed,
        resolvedEntities: [],
        ambiguous: false,
        referentCategory: targetCategory,
        retrievalContext: sequenceHint === 'subsequent_narrative' && lastCitedVerseId
          ? this.buildFollowUpRetrievalContext({
              recent: activeTopicMessages,
              resolvedEntities: [],
              sequenceHint: 'subsequent_narrative',
            })
          : this.buildEmptyRetrievalContext(false),
      };
    }

    // Rank candidates: higher totalScore first, then more recent user mention, then more recent any mention
    pool.sort((a, b) => {
      if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
      if (b.lastUserTurnIdx !== a.lastUserTurnIdx) return b.lastUserTurnIdx - a.lastUserTurnIdx;
      return b.lastAnyTurnIdx - a.lastAnyTurnIdx;
    });

    // Plural pronouns ("they", "them", "their") naturally resolve to top active characters together
    if (targetCategory === 'plural_character') {
      const topChars = pool
        .filter((c) => c.totalScore >= pool[0].totalScore * 0.6)
        .slice(0, 3)
        .map((c) => c.def.id);
      return {
        usedPriorContext: true,
        effectiveQuery: `${trimmed} ${topChars.join(' ')}`,
        resolvedEntities: topChars,
        ambiguous: false,
        referentCategory: targetCategory,
        retrievalContext: this.buildFollowUpRetrievalContext({
          recent: activeTopicMessages,
          resolvedEntities: topChars,
          sequenceHint,
        }),
      };
    }

    // Singular pronoun or specific location resolution: check for genuine ambiguity
    const top1 = pool[0];
    const top2 = pool[1];

    const isSingularCategory =
      targetCategory === 'male_character' ||
      targetCategory === 'female_character' ||
      targetCategory === 'location';

    if (isSingularCategory && top2) {
      const coForegroundedInSameLatestUserTurn =
        top1.lastUserTurnIdx >= 0 &&
        top1.lastUserTurnIdx === top2.lastUserTurnIdx;

      const comparablySalientInRecentContext =
        top2.totalScore >= top1.totalScore * 0.72 &&
        (top2.userScore > 0 || (top1.userScore === 0 && top2.lastAnyTurnIdx === top1.lastAnyTurnIdx));

      if (coForegroundedInSameLatestUserTurn || comparablySalientInRecentContext) {
        const ambiguousCandidates = pool.filter(
          (c) =>
            (c.userScore > 0 || top1.userScore === 0) &&
            ((top1.lastUserTurnIdx >= 0 && c.lastUserTurnIdx === top1.lastUserTurnIdx) ||
              c.totalScore >= top1.totalScore * 0.72)
        );
        const candidateIds = ambiguousCandidates.slice(0, 4).map((c) => c.def.id);
        const candidateNames = ambiguousCandidates.slice(0, 4).map((c) => c.def.displayName);
        const categoryLabel =
          targetCategory === 'male_character'
            ? 'male character'
            : targetCategory === 'female_character'
              ? 'female character'
              : 'location';

        return {
          usedPriorContext: false,
          effectiveQuery: trimmed,
          resolvedEntities: [],
          ambiguous: true,
          candidateReferents: candidateIds,
          referentCategory: targetCategory,
          clarificationNote: `Ambiguous referent: "${trimmed}" could refer to ${candidateNames.join(' or ')} (${categoryLabel}s in recent context). Please specify which one.`,
          retrievalContext: this.buildEmptyRetrievalContext(false),
        };
      }
    }

    // For general 'any' queries ("Tell me more", "Why?", "What happened immediately after that?"),
    // prefer character/location over concept; for subsequent_narrative keep up to 2 co-foregrounded characters
    if (targetCategory === 'any') {
      const nonConcepts = pool.filter((c) => c.def.category !== 'concept');
      const basePool = nonConcepts.length > 0 ? nonConcepts : pool;
      const chosen = basePool[0];
      const resolved =
        sequenceHint === 'subsequent_narrative'
          ? basePool
              .filter(
                (c) =>
                  c.lastUserTurnIdx >= 0 &&
                  c.lastUserTurnIdx === chosen.lastUserTurnIdx
              )
              .slice(0, 2)
              .map((c) => c.def.id)
          : [chosen.def.id];
      const finalResolved = resolved.length > 0 ? resolved : [chosen.def.id];
      return {
        usedPriorContext: true,
        effectiveQuery: `${trimmed} ${finalResolved.join(' ')}`,
        resolvedEntities: finalResolved,
        ambiguous: false,
        referentCategory: chosen.def.category,
        retrievalContext: this.buildFollowUpRetrievalContext({
          recent: activeTopicMessages,
          resolvedEntities: finalResolved,
          sequenceHint,
        }),
      };
    }

    // Single unambiguous singular character or location referent
    const resolved = [top1.def.id];
    return {
      usedPriorContext: true,
      effectiveQuery: `${trimmed} ${top1.def.id}`,
      resolvedEntities: resolved,
      ambiguous: false,
      referentCategory: targetCategory,
      retrievalContext: this.buildFollowUpRetrievalContext({
        recent: activeTopicMessages,
        resolvedEntities: resolved,
        sequenceHint,
      }),
    };
  }

  public formatAssistantContent(res: ScholarlyResponse): string {
    const parts: string[] = [res.thesis];
    for (const sec of res.exposition) {
      parts.push(`${sec.heading}: ${sec.body}`);
    }
    return parts.join('\n\n');
  }
}
