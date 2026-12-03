import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { toPhoneticCanonical, tokenizeScholarly } from '../shared/linguistics';
import type {
  ConversationMessage,
  ConversationRecord,
  ConversationSummary,
  ScholarlyResponse,
} from '../shared/types';

const CONVERSATION_ID_REGEX = /^[a-zA-Z0-9_-]{8,64}$/;

const ANAPHORA_MARKERS = new Set([
  'he', 'him', 'his', 'himself', 'she', 'her', 'hers', 'herself',
  'they', 'them', 'their', 'theirs', 'it', 'its', 'this', 'that',
  'these', 'those', 'there', 'here', 'above', 'earlier', 'previous',
  'more', 'next', 'continue', 'further', 'elaborate', 'detail', 'details',
  'also', 'same', 'such', 'what', 'why', 'how', 'when', 'where',
  'अतः', 'सः', 'सा', 'तत्', 'वह', 'उसने', 'उनका', 'उसकी', 'अधिक',
  'అతను', 'ఆమె', 'అది', 'ఇది', 'తరువాత', 'మరింత', 'ఎందుకు', 'ఎలా',
]);

const OUT_OF_DOMAIN_GUARD = new Set([
  'python', 'javascript', 'typescript', 'react', 'html', 'css', 'sql', 'database',
  'docker', 'kubernetes', 'bitcoin', 'crypto', 'stock', 'nasdaq', 'weather',
  'football', 'soccer', 'cricket', 'quantum', 'relativity', 'calculus',
  'recipe', 'pizza', 'mortgage', 'chatgpt', 'openai', 'gemini', 'claude',
  'machine', 'learning', 'programming', 'software', 'compiler',
]);

const KNOWN_ENTITIES = new Set([
  'rama', 'sita', 'lakshmana', 'bharata', 'satrughna', 'hanuman', 'ravana',
  'vibhisana', 'vibhishana', 'valmiki', 'narada', 'visvamitra', 'vasistha',
  'dasaratha', 'kaikeyi', 'kausalya', 'sumitra', 'manthara', 'sugriva',
  'vali', 'angada', 'jambavan', 'jatayu', 'sampati', 'sabari', 'shabari',
  'ahalya', 'marica', 'surpanakha', 'kumbhakarna', 'indrajit', 'agastya',
  'ayodhya', 'lanka', 'mithila', 'dandaka', 'pancavati', 'kiskindha',
  'asokavatika', 'dharma', 'satya', 'tapas', 'saranagati', 'paduka',
  'ramarajya', 'aditya', 'hridaya', 'setu', 'kraunca', 'nisada',
]);

export interface ConversationManagerOptions {
  storageDir: string;
  defaultMaxMessages?: number;
  contextWindowMessages?: number;
}

export class ConversationManager {
  private readonly conversationsDir: string;
  private readonly defaultMaxMessages: number;
  private readonly contextWindowMessages: number;

  constructor(options: ConversationManagerOptions) {
    this.conversationsDir = path.resolve(options.storageDir);
    const envMax = Number(process.env.CONVERSATION_MAX_MESSAGES || 40);
    const configuredMax = options.defaultMaxMessages ?? (Number.isFinite(envMax) ? envMax : 40);
    this.defaultMaxMessages = Math.max(2, Math.min(200, Math.floor(configuredMax)));
    this.contextWindowMessages = Math.max(2, Math.min(20, options.contextWindowMessages ?? 6));
    fs.mkdirSync(this.conversationsDir, { recursive: true });
  }

  public isValidId(id: string): boolean {
    return typeof id === 'string' && CONVERSATION_ID_REGEX.test(id);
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
    fs.writeFileSync(tmpPath, JSON.stringify(record, null, 2), 'utf8');
    fs.renameSync(tmpPath, filePath);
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

    const tUser = new Date();
    const tAssistant = new Date(tUser.getTime() + 1);

    const userMessage: ConversationMessage = {
      id: crypto.randomUUID(),
      conversationId: rec.id,
      role: 'user',
      content: params.userContent,
      timestamp: tUser.toISOString(),
    };

    const assistantMessage: ConversationMessage = {
      id: crypto.randomUUID(),
      conversationId: rec.id,
      role: 'assistant',
      content: params.assistantContent,
      timestamp: tAssistant.toISOString(),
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

  /**
   * Resolves follow-up pronouns and elliptical queries against this conversation's
   * recent history only (never across conversations) without modifying retrieval internals.
   */
  public resolveConversationalContext(
    conversation: ConversationRecord,
    newQuery: string
  ): {
    usedPriorContext: boolean;
    effectiveQuery: string;
    resolvedEntities: string[];
  } {
    const trimmed = newQuery.trim();
    if (!trimmed || conversation.messages.length === 0) {
      return {
        usedPriorContext: false,
        effectiveQuery: trimmed,
        resolvedEntities: [],
      };
    }

    const canonCurrent = toPhoneticCanonical(trimmed);
    const currentWords = canonCurrent.split(/\s+/).filter(Boolean);
    const surfaceWords = trimmed
      .toLowerCase()
      .replace(/[।॥.,;:!?'"()\[\]{}]/g, ' ')
      .split(/\s+/)
      .filter(Boolean);

    // Do not inject prior context onto an explicit out-of-domain query
    const hasOutOfDomainTerm = currentWords.some((w) => OUT_OF_DOMAIN_GUARD.has(w));
    const currentHasEntity = currentWords.some((w) => KNOWN_ENTITIES.has(w));
    const currentHasExplicitCitation = /\b[1-7]\s*[.\-:]\s*\d{1,3}\s*[.\-:]\s*\d{1,3}\b/.test(trimmed);

    if ((hasOutOfDomainTerm && !currentHasEntity) || currentHasExplicitCitation) {
      return {
        usedPriorContext: false,
        effectiveQuery: trimmed,
        resolvedEntities: [],
      };
    }

    const hasAnaphora =
      surfaceWords.some((w) => ANAPHORA_MARKERS.has(w)) ||
      currentWords.some((w) => ANAPHORA_MARKERS.has(w));
    const isEllipticalFollowUp = !currentHasEntity && surfaceWords.length <= 6;

    if (!hasAnaphora && !isEllipticalFollowUp) {
      return {
        usedPriorContext: false,
        effectiveQuery: trimmed,
        resolvedEntities: [],
      };
    }

    // Inspect only the recent context window from THIS conversation
    const recent = conversation.messages.slice(-this.contextWindowMessages);
    const entityScores = new Map<string, number>();
    let lastCitedKanda: string | null = null;
    let lastCitedSarga: number | null = null;
    let lastCitedShloka: number | null = null;
    let hadInScopeTurn = false;

    for (let i = 0; i < recent.length; i++) {
      const msg = recent[i];
      const recencyWeight = i + 1;

      if (msg.role === 'user') {
        const toks = tokenizeScholarly(msg.content);
        for (const tok of toks) {
          if (KNOWN_ENTITIES.has(tok)) {
            entityScores.set(tok, (entityScores.get(tok) ?? 0) + 3 * recencyWeight);
          } else if (tok.length >= 4 && !ANAPHORA_MARKERS.has(tok)) {
            entityScores.set(tok, (entityScores.get(tok) ?? 0) + recencyWeight);
          }
        }
      } else if (msg.role === 'assistant' && msg.scholarlyResponse?.inScope) {
        hadInScopeTurn = true;
        const sr = msg.scholarlyResponse;
        for (const tok of sr.analysisTrace.canonicalTokens || []) {
          if (KNOWN_ENTITIES.has(tok)) {
            entityScores.set(tok, (entityScores.get(tok) ?? 0) + 2 * recencyWeight);
          }
        }
        const topCite = sr.citations?.[0]?.shloka;
        if (topCite) {
          lastCitedKanda = topCite.kandaName;
          lastCitedSarga = topCite.sarga;
          lastCitedShloka = topCite.shloka;
        }
      }
    }

    if (!hadInScopeTurn && entityScores.size === 0) {
      return {
        usedPriorContext: false,
        effectiveQuery: trimmed,
        resolvedEntities: [],
      };
    }

    // Handle explicit sequential continuation ("what happened next", "next verse")
    if (
      /\b(next verse|following verse|next shloka|continue|what happened next)\b/i.test(trimmed) &&
      lastCitedKanda &&
      lastCitedSarga !== null &&
      lastCitedShloka !== null
    ) {
      const kandaNum = recent
        .slice()
        .reverse()
        .find((m) => m.scholarlyResponse?.citations?.[0]?.shloka)?.scholarlyResponse?.citations[0]
        .shloka.kandaNumber;
      if (kandaNum) {
        const nextId = `${kandaNum}.${lastCitedSarga}.${lastCitedShloka + 1}`;
        return {
          usedPriorContext: true,
          effectiveQuery: nextId,
          resolvedEntities: [lastCitedKanda, nextId],
        };
      }
    }

    const currentSet = new Set(currentWords);
    const rankedEntities = Array.from(entityScores.entries())
      .filter(([term]) => !currentSet.has(term) && !ANAPHORA_MARKERS.has(term))
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([term]) => term);

    if (rankedEntities.length === 0) {
      return {
        usedPriorContext: false,
        effectiveQuery: trimmed,
        resolvedEntities: [],
      };
    }

    return {
      usedPriorContext: true,
      effectiveQuery: `${trimmed} ${rankedEntities.join(' ')}`,
      resolvedEntities: rankedEntities,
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
