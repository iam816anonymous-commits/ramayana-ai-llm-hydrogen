import type { ScholarlyLanguage, SupportedScript } from './linguistics';

export type KandaId =
  | 'bala'
  | 'ayodhya'
  | 'aranya'
  | 'kishkindha'
  | 'sundara'
  | 'yuddha'
  | 'uttara';

export interface KandaMetadata {
  id: KandaId;
  number: number;
  nameIAST: string;
  nameEnglish: string;
  nameDevanagari: string;
  nameTelugu: string;
  sargaCount: number;
  shlokaCount: number;
  summary: string;
}

export type SourceRepoId = 'venkatreddy' | 'iitk_shloka_dataset' | 'gitapress';

export interface UnifiedShloka {
  /** Canonical ID, e.g. "1.1.1" */
  id: string;
  kandaId: KandaId;
  kandaNumber: number;
  kandaName: string;
  sarga: number;
  shloka: number;
  /** Devanagari Sanskrit text */
  sanskritDevanagari: string;
  /** IAST transliteration (computed or curated) */
  sanskritIAST: string;
  /** Sanskrit rendered directly in Telugu script (తెలుగు లిపి) */
  sanskritTeluguScript: string;
  /** Word-by-word gloss (pratipadartha) */
  wordByWord: string;
  /** Primary English scholarly translation */
  englishTranslation: string;
  /** Secondary English recension (e.g. Gita Press / Venkatreddy M.N. Dutt) when distinct */
  englishSecondary?: string;
  /** Telugu translation (తెలుగు తాత్పర్యం) from Venkatreddy / Telugu Wikisource when available */
  teluguTranslation?: string;
  /** Hindi translation (हिन्दी अनुवाद) from Venkatreddy when available */
  hindiTranslation?: string;
  /** Sarga contextual heading from Gita Press / summary */
  sargaHeading?: string;
  /** Verified source repositories contributing to this verse */
  sources: SourceRepoId[];
}

export interface CorpusManifest {
  totalShlokas: number;
  totalSargas: number;
  kandas: KandaMetadata[];
  sources: Array<{
    id: SourceRepoId;
    title: string;
    repository: string;
    languages: string[];
    description: string;
    verseCount: number;
  }>;
  builtAt: string;
}

export interface CitationEvidence {
  shloka: UnifiedShloka;
  citationLabel: string;
  score: number;
  matchedTerms: string[];
  matchReason: string;
}

export interface ScholarlyResponse {
  query: string;
  detectedLanguage: ScholarlyLanguage;
  detectedScript: SupportedScript;
  inScope: boolean;
  confidence: number;
  /** Structured scholarly prose generated strictly from retrieved corpus verses */
  thesis: string;
  exposition: Array<{
    heading: string;
    body: string;
    citationIds: string[];
  }>;
  linguisticNote?: string;
  recensionNote?: string;
  /** Verified primary source citations */
  citations: CitationEvidence[];
  /** Query canonicalization & neural inference trace */
  analysisTrace: {
    canonicalTokens: string[];
    directCitationMatch: string | null;
    corpusCoverageCount: number;
    processingMs: number;
    safetyDecision?: {
      status: 'answered' | 'rejected';
      reason?:
        | 'empty'
        | 'out_of_domain'
        | 'invalid_citation'
        | 'false_premise'
        | 'insufficient_evidence';
      detail?: string;
    };
    neuralInference?: {
      intent: string;
      intentConfidence: number;
      inScopeProbability: number;
      semanticNeighbors: Array<{ term: string; similarity: number }>;
      embeddingDim: number;
      vocabSize: number;
    };
  };
}

export type ConversationRole = 'user' | 'assistant';
export type ConversationMessageKind = 'scholarly' | 'clarification';

export interface ClarificationPromptData {
  originalQuery: string;
  clarificationQuestion: string;
  candidateReferents: string[];
  candidateDisplayNames: string[];
  referentCategory?: string;
}

export interface ConversationMessage {
  id: string;
  conversationId: string;
  role: ConversationRole;
  content: string;
  timestamp: string;
  kind?: ConversationMessageKind;
  scholarlyResponse?: ScholarlyResponse;
  clarification?: ClarificationPromptData;
}

export interface ConversationRecord {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  maxMessages: number;
  messages: ConversationMessage[];
}

export interface ConversationSummary {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messageCount: number;
}

export interface RetrievalSargaRef {
  kandaNumber: number;
  kandaId: KandaId;
  sarga: number;
}

export interface RetrievalContext {
  isFollowUp: boolean;
  isTopicShift: boolean;
  recentUserQuestions: string[];
  resolvedEntities: string[];
  topicSummary?: string;
  kandaNumbers: number[];
  sargaRefs: RetrievalSargaRef[];
  citedVerseIds: string[];
  sequenceHint?: 'next_verse' | 'subsequent_narrative';
}

export interface ConversationTurnContextApplied {
  usedPriorContext: boolean;
  effectiveQuery: string;
  resolvedEntities: string[];
  ambiguous?: boolean;
  candidateReferents?: string[];
  referentCategory?: string;
  clarificationNote?: string;
  retrievalContext?: RetrievalContext;
}

export interface ConversationTurnResponse {
  needsClarification: boolean;
  clarification?: ClarificationPromptData;
  conversation: ConversationRecord;
  userMessage: ConversationMessage;
  assistantMessage: ConversationMessage;
  scholarlyResponse: ScholarlyResponse | null;
  contextApplied: ConversationTurnContextApplied;
}

