import React, { useEffect, useState } from 'react';
import { ArrowRight, BookOpen, Check, Copy, HelpCircle, Plus, RotateCcw, ShieldAlert, Trash2 } from 'lucide-react';
import type {
  ClarificationPromptData,
  ConversationMessage,
  ConversationRecord,
  ConversationSummary,
  ConversationTurnResponse,
  CorpusManifest,
  KandaId,
  ScholarlyResponse,
  UnifiedShloka,
} from './shared/types';
import type { ScholarlyLanguage } from './shared/linguistics';
import { ShlokaCard, type ScriptVisibility } from './components/ShlokaCard';
import { CorpusReader } from './components/CorpusReader';
import { LinguisticWorkbench } from './components/LinguisticWorkbench';
import { ProvenanceCatalog } from './components/ProvenanceCatalog';
import { ApiIntegrationView } from './components/ApiIntegrationView';

type ActiveTab = 'inquiry' | 'reader' | 'transliteration' | 'provenance' | 'api';

const ACTIVE_CONV_STORAGE_KEY = 'adikavya_active_conversation_id';

const CURATED_INQUIRIES: Array<{ label: string; query: string }> = [
  {
    label: 'Qualities of the Ideal Being (Bāla 1.1–2)',
    query: 'What qualities did Valmiki ask Narada about in the opening sarga?',
  },
  {
    label: 'Vibhīṣaṇa Śaraṇāgati (Yuddha 6.18)',
    query: 'Explain Vibhishana saranagati and Rama’s vow of refuge',
  },
  {
    label: 'Telugu Query (తెలుగు)',
    query: 'తపస్వియైన వాల్మీకి నారదుని ఏమి అడిగెను?',
  },
  {
    label: 'Sanskrit IAST Lookup',
    query: 'rāmo vigrahavān dharmaḥ',
  },
  {
    label: 'Direct Citation (5.15.18)',
    query: '5.15.18',
  },
  {
    label: 'Boundary Test (Non-Rāmāyaṇa)',
    query: 'Explain Python machine learning and quantum computing',
  },
];

const LANGUAGE_OPTIONS: Array<{ id: 'auto' | ScholarlyLanguage; label: string }> = [
  { id: 'auto', label: 'Auto-Detect' },
  { id: 'en', label: 'English' },
  { id: 'te', label: 'తెలుగు (Telugu)' },
  { id: 'sa', label: 'संस्कृतम् (Sanskrit)' },
  { id: 'hi', label: 'हिन्दी (Hindi)' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('inquiry');
  const [manifest, setManifest] = useState<CorpusManifest | null>(null);
  const [manifestError, setManifestError] = useState<string | null>(null);

  const [queryInput, setQueryInput] = useState('');
  const [languagePref, setLanguagePref] = useState<'auto' | ScholarlyLanguage>('auto');
  const [response, setResponse] = useState<ScholarlyResponse | null>(null);
  const [loadingQuery, setLoadingQuery] = useState(false);
  const [queryError, setQueryError] = useState<string | null>(null);
  const [highlightedVerseId, setHighlightedVerseId] = useState<string | null>(null);

  // Persistent conversation state
  const [activeConversation, setActiveConversation] = useState<ConversationRecord | null>(null);
  const [conversationList, setConversationList] = useState<ConversationSummary[]>([]);
  const [restoreIdInput, setRestoreIdInput] = useState('');
  const [conversationError, setConversationError] = useState<string | null>(null);
  const [copiedConvId, setCopiedConvId] = useState(false);
  const [selectedMessageId, setSelectedMessageId] = useState<string | null>(null);
  const [contextApplied, setContextApplied] = useState<ConversationTurnResponse['contextApplied'] | null>(null);
  const [activeClarification, setActiveClarification] = useState<ClarificationPromptData | null>(null);

  const [readerTarget, setReaderTarget] = useState<{
    kandaId: KandaId;
    sarga: number;
    shloka?: number;
  } | null>(null);

  const [visibility, setVisibility] = useState<ScriptVisibility>({
    devanagari: true,
    iast: true,
    teluguScript: true,
    english: true,
    teluguTranslation: true,
    wordByWord: true,
    hindiTranslation: false,
  });

  const toggleVisibility = (key: keyof ScriptVisibility) => {
    setVisibility((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const refreshConversationList = async () => {
    try {
      const res = await fetch('/api/conversations');
      if (res.ok) {
        const data = (await res.json()) as { conversations: ConversationSummary[] };
        setConversationList(data.conversations || []);
      }
    } catch {
      // Ignore background list refresh failures
    }
  };

  const normalizeClarificationData = (
    raw?: Partial<ClarificationPromptData> | null,
    fallbackText?: string
  ): ClarificationPromptData => {
    const rawIds = Array.isArray(raw?.candidateReferents)
      ? raw!.candidateReferents.filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
      : [];
    const rawNames = Array.isArray(raw?.candidateDisplayNames)
      ? raw!.candidateDisplayNames.filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
      : [];
    const candidateDisplayNames =
      rawNames.length > 0
        ? rawNames
        : rawIds.map((id) => id.trim().charAt(0).toUpperCase() + id.trim().slice(1));
    const question =
      typeof raw?.clarificationQuestion === 'string' && raw.clarificationQuestion.trim()
        ? raw.clarificationQuestion.trim()
        : typeof fallbackText === 'string' && fallbackText.trim()
          ? fallbackText.trim()
          : 'Could you clarify which character or location your question refers to?';
    return {
      originalQuery: typeof raw?.originalQuery === 'string' ? raw.originalQuery : '',
      clarificationQuestion: question,
      candidateReferents: rawIds,
      candidateDisplayNames,
      referentCategory: typeof raw?.referentCategory === 'string' ? raw.referentCategory : undefined,
    };
  };

  const applyRestoredConversation = (conv: ConversationRecord) => {
    setActiveConversation(conv);
    setConversationError(null);
    setContextApplied(null);
    try {
      localStorage.setItem(ACTIVE_CONV_STORAGE_KEY, conv.id);
    } catch {
      // ignore storage failure
    }
    const lastAssistant = [...conv.messages]
      .reverse()
      .find((m) => m.role === 'assistant');

    if (
      lastAssistant &&
      (lastAssistant.kind === 'clarification' ||
        (lastAssistant.clarification && !lastAssistant.scholarlyResponse))
    ) {
      setResponse(null);
      setActiveClarification(
        normalizeClarificationData(lastAssistant.clarification, lastAssistant.content)
      );
      setSelectedMessageId(lastAssistant.id);
    } else if (lastAssistant?.scholarlyResponse) {
      setActiveClarification(null);
      setResponse(lastAssistant.scholarlyResponse);
      setSelectedMessageId(lastAssistant.id);
    } else {
      setActiveClarification(null);
      setResponse(null);
      setSelectedMessageId(null);
    }
  };

  const createNewConversation = async (clearResponse = true): Promise<ConversationRecord | null> => {
    setConversationError(null);
    try {
      const res = await fetch('/api/conversations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || `Failed to create conversation (${res.status})`);
      }
      const conv = (await res.json()) as ConversationRecord;
      setActiveConversation(conv);
      setContextApplied(null);
      if (clearResponse) {
        setActiveClarification(null);
        setResponse(null);
        setSelectedMessageId(null);
        setQueryInput('');
      }
      try {
        localStorage.setItem(ACTIVE_CONV_STORAGE_KEY, conv.id);
      } catch {
        // ignore storage error
      }
      await refreshConversationList();
      return conv;
    } catch (err: any) {
      setConversationError(err?.message || 'Unable to start new conversation');
      return null;
    }
  };

  const restoreConversationById = async (idToRestore: string) => {
    const trimmed = idToRestore.trim();
    if (!trimmed) return;
    setConversationError(null);
    try {
      const res = await fetch(`/api/conversations/${encodeURIComponent(trimmed)}`);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || `Conversation not found (${res.status})`);
      }
      const conv = (await res.json()) as ConversationRecord;
      applyRestoredConversation(conv);
      setRestoreIdInput('');
    } catch (err: any) {
      setConversationError(err?.message || 'Unable to restore conversation');
    }
  };

  const deleteActiveConversation = async () => {
    if (!activeConversation) return;
    setConversationError(null);
    try {
      const res = await fetch(`/api/conversations/${encodeURIComponent(activeConversation.id)}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || `Failed to delete conversation (${res.status})`);
      }
      try {
        localStorage.removeItem(ACTIVE_CONV_STORAGE_KEY);
      } catch {
        // ignore
      }
      setActiveConversation(null);
      setActiveClarification(null);
      setResponse(null);
      setSelectedMessageId(null);
      setContextApplied(null);
      await refreshConversationList();
    } catch (err: any) {
      setConversationError(err?.message || 'Unable to delete conversation');
    }
  };

  const runInquiry = async (qText: string, langOverride?: 'auto' | ScholarlyLanguage) => {
    const trimmed = qText.trim();
    if (!trimmed) return;
    setLoadingQuery(true);
    setQueryError(null);
    setConversationError(null);
    setHighlightedVerseId(null);

    const activeLang = langOverride ?? languagePref;

    try {
      let targetConvId = activeConversation?.id;
      if (!targetConvId) {
        const created = await createNewConversation(false);
        targetConvId = created?.id;
      }

      if (targetConvId) {
        const res = await fetch(`/api/conversations/${encodeURIComponent(targetConvId)}/messages`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            content: trimmed,
            language: activeLang === 'auto' ? undefined : activeLang,
          }),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.error || `Query failed (${res.status})`);
        }
        const turn = (await res.json()) as ConversationTurnResponse;
        setActiveConversation(turn.conversation);
        setSelectedMessageId(turn.assistantMessage.id);
        setContextApplied(turn.contextApplied);
        if (turn.needsClarification || turn.contextApplied?.ambiguous) {
          // Clear stale citations from any previous scholarly response
          setResponse(null);
          setActiveClarification(
            normalizeClarificationData(
              turn.clarification,
              turn.assistantMessage?.content || turn.contextApplied?.clarificationNote
            )
          );
        } else {
          setActiveClarification(null);
          setResponse(turn.scholarlyResponse);
        }
        setQueryInput('');
        refreshConversationList();
      } else {
        // Fallback stateless query if conversation creation failed
        const res = await fetch('/api/query', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            query: trimmed,
            language: activeLang === 'auto' ? undefined : activeLang,
          }),
        });
        if (!res.ok) {
          throw new Error(`Query failed (${res.status})`);
        }
        const data = (await res.json()) as ScholarlyResponse;
        setActiveClarification(null);
        setResponse(data);
      }
    } catch (err: any) {
      setQueryError(err?.message || 'Unable to execute scholarly inquiry');
    } finally {
      setLoadingQuery(false);
    }
  };

  useEffect(() => {
    fetch('/api/manifest')
      .then((r) => {
        if (!r.ok) throw new Error('Failed to load corpus manifest');
        return r.json();
      })
      .then((data: CorpusManifest) => {
        setManifest(data);
      })
      .catch((err) => {
        setManifestError(err?.message || 'Failed to connect to corpus server');
      });

    refreshConversationList();

    // Restore persisted active conversation if saved in localStorage
    let savedId: string | null = null;
    try {
      savedId = localStorage.getItem(ACTIVE_CONV_STORAGE_KEY);
    } catch {
      savedId = null;
    }

    if (savedId) {
      fetch(`/api/conversations/${encodeURIComponent(savedId)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((conv: ConversationRecord | null) => {
          if (conv && conv.id && Array.isArray(conv.messages)) {
            applyRestoredConversation(conv);
          } else {
            try {
              localStorage.removeItem(ACTIVE_CONV_STORAGE_KEY);
            } catch {
              // ignore storage error
            }
            setConversationError(
              'The previously active conversation could not be restored. Enter a question below or start a new session.'
            );
          }
        })
        .catch(() => {
          setConversationError(
            'Unable to restore the saved conversation right now. Enter a question below or try restoring again.'
          );
        });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleOpenInReader = (shloka: UnifiedShloka) => {
    setReaderTarget({
      kandaId: shloka.kandaId,
      sarga: shloka.sarga,
      shloka: shloka.shloka,
    });
    setActiveTab('reader');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAnalyzeVerse = (shloka: UnifiedShloka) => {
    const q = shloka.id;
    setQueryInput(q);
    setActiveTab('inquiry');
    runInquiry(q);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenKanda = (kandaId: KandaId) => {
    setReaderTarget({ kandaId, sarga: 1 });
    setActiveTab('reader');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleWorkbenchQuery = (text: string) => {
    setQueryInput(text);
    setActiveTab('inquiry');
    runInquiry(text);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const scriptToggles: Array<{ key: keyof ScriptVisibility; label: string }> = [
    { key: 'devanagari', label: 'Devanagari' },
    { key: 'iast', label: 'IAST' },
    { key: 'teluguScript', label: 'తెలుగు లిపి' },
    { key: 'english', label: 'English' },
    { key: 'teluguTranslation', label: 'తెలుగు తాత్పర్యం' },
    { key: 'wordByWord', label: 'Pratipadārtha' },
    { key: 'hindiTranslation', label: 'हिन्दी' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#FBF9F5] text-[#1C1917]">
      {/* Top Bar Contract: Exactly 3 zones separated by gap-8 */}
      <header className="border-b border-[#D6CEBE] bg-[#FBF9F5]">
        <div className="max-w-[1440px] mx-auto px-6 lg:px-10 py-4 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('inquiry')}
            className="text-2xl font-display font-bold tracking-tight text-[#1C1917] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Ādikāvya
          </button>

          {/* Zone 2: 5 concise single-line text navigation links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#57534E]">
            {(
              [
                ['inquiry', 'Inquiry'],
                ['reader', 'Corpus Reader'],
                ['transliteration', 'Transliteration'],
                ['provenance', 'Provenance'],
                ['api', 'API Access'],
              ] as Array<[ActiveTab, string]>
            ).map(([tabId, label]) => {
              const active = activeTab === tabId;
              return (
                <button
                  key={tabId}
                  type="button"
                  onClick={() => setActiveTab(tabId)}
                  className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'text-[#1C1917] border-[#9A3412]'
                      : 'border-transparent hover:text-[#1C1917]'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => {
                setReaderTarget({ kandaId: 'bala', sarga: 1, shloka: 1 });
                setActiveTab('reader');
              }}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#1C1917] text-[#FBF9F5] hover:bg-[#9A3412] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Open Bāla 1.1</span>
            </button>
          </div>
        </div>

        {/* Mobile Nav Row */}
        <nav className="flex md:hidden items-center gap-5 px-6 pb-3 overflow-x-auto text-xs font-medium text-[#57534E]">
          {(
            [
              ['inquiry', 'Inquiry'],
              ['reader', 'Corpus Reader'],
              ['transliteration', 'Transliteration'],
              ['provenance', 'Provenance'],
              ['api', 'API Access'],
            ] as Array<[ActiveTab, string]>
          ).map(([tabId, label]) => {
            const active = activeTab === tabId;
            return (
              <button
                key={tabId}
                type="button"
                onClick={() => setActiveTab(tabId)}
                className={`py-1 border-b-2 whitespace-nowrap shrink-0 cursor-pointer ${
                  active ? 'text-[#1C1917] border-[#9A3412]' : 'border-transparent'
                }`}
              >
                {label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {manifestError && (
          <div className="max-w-[1440px] mx-auto px-6 lg:px-10 pt-6">
            <div className="p-4 border border-[#9A3412] bg-[#FAF5EE] text-sm text-[#7C2D12]">
              {manifestError}
            </div>
          </div>
        )}

        {activeTab === 'inquiry' && (
          <div className="max-w-[1440px] mx-auto px-6 lg:px-10 py-8 lg:py-10">
            {/* Editorial Inquiry Masthead */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch pb-10 border-b border-[#D6CEBE]">
              <div className="lg:col-span-8 flex flex-col justify-between space-y-6">
                <div>
                  <div className="text-xs tracking-widest uppercase text-[#9A3412]">
                    Vālmīki Rāmāyaṇa · {manifest ? `${manifest.totalShlokas.toLocaleString()} Ślokas · ${manifest.totalSargas} Sargas` : '7 Kāṇḍas'} · Zero External AI
                  </div>
                  <h1 className="text-4xl sm:text-5xl font-display font-semibold text-[#1C1917] mt-2 leading-[1.12] text-balance max-w-3xl">
                    Scholarly Textual Intelligence Grounded Exclusively in Vālmīki’s Corpus
                  </h1>
                  <p className="mt-3 text-base leading-relaxed text-[#44403C] max-w-2xl">
                    Built from scratch over the Venkatreddy multi-language edition, IITK-derived shloka & pratipadārtha dataset, and Gita Press Gorakhpur recension. Query in Sanskrit (Devanagari, IAST, Harvard-Kyoto), Telugu, English, or Hindi.
                  </p>
                </div>

                {/* Inquiry Console */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    runInquiry(queryInput);
                  }}
                  className="border border-[#D6CEBE] bg-[#F3EFE7]/80 p-4 sm:p-5 space-y-4"
                >
                  <div className="flex flex-col sm:flex-row gap-3">
                    <input
                      type="text"
                      value={queryInput}
                      onChange={(e) => setQueryInput(e.target.value)}
                      placeholder="Ask about a verse, character, dharma theme, or enter a citation (e.g. 1.1.1 or Sundara 15.18)..."
                      aria-label="Scholarly inquiry input"
                      className="flex-1 px-4 py-3 text-base bg-[#FBF9F5] border border-[#D6CEBE] text-[#1C1917] placeholder:text-[#78716C] focus:outline-none focus:border-[#9A3412]"
                    />
                    <button
                      type="submit"
                      disabled={loadingQuery || !queryInput.trim()}
                      className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-medium bg-[#9A3412] text-[#FBF9F5] hover:bg-[#7C2D12] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>{loadingQuery ? 'Consulting Corpus...' : 'Consult Corpus'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Response Language Segmented Control */}
                  <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-[#E5DEC9]">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs text-[#57534E] mr-1">Scholarly Output:</span>
                      {LANGUAGE_OPTIONS.map((opt) => {
                        const active = languagePref === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              setLanguagePref(opt.id);
                              if (queryInput.trim()) runInquiry(queryInput, opt.id);
                            }}
                            className={`px-2.5 py-1 text-xs border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                              active
                                ? 'bg-[#1C1917] text-[#FBF9F5] border-[#1C1917]'
                                : 'bg-[#FBF9F5] text-[#44403C] border-[#D6CEBE] hover:border-[#9A3412]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>

                    <span className="text-xs text-[#78716C]">
                      Strict corpus-only discipline · Zero speculation
                    </span>
                  </div>
                </form>

                {/* Curated Sample Prompts */}
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs text-[#78716C] mr-1">Exemplar Inquiries:</span>
                  {CURATED_INQUIRIES.map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => {
                        setQueryInput(item.query);
                        runInquiry(item.query);
                      }}
                      className="px-3 py-1.5 text-xs bg-[#FBF9F5] border border-[#D6CEBE] text-[#292524] hover:border-[#9A3412] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Archival Photograph Column */}
              <div className="lg:col-span-4">
                <figure className="h-full flex flex-col">
                  <div className="relative flex-1 min-h-[220px] border border-[#D6CEBE] bg-[#EAE3D5] overflow-hidden">
                    <img
                      src="/src/assets/images/archival_manuscript_codex_1796281020449.jpg"
                      alt="Archival palm-leaf Sanskrit manuscript codex tied with crimson cord on limestone"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <figcaption className="text-xs font-serif italic text-[#57534E] mt-2">
                    Palm-leaf Devanagari witness · Unified across Venkatreddy, IITK-derived Shloka, and Gita Press corpora.
                  </figcaption>
                </figure>
              </div>
            </section>

            {/* Persistent Conversation Memory Bar */}
            <section className="mt-6 border border-[#D6CEBE] bg-[#F3EFE7]/60 px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3 text-xs text-[#57534E]">
                <span className="uppercase tracking-wider font-medium text-[#1C1917]">
                  Session Memory
                </span>
                <span aria-hidden="true">·</span>
                {activeConversation ? (
                  <>
                    <span className="font-mono text-[#9A3412] tabular-nums">
                      ID {activeConversation.id.slice(0, 8)}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(activeConversation.id).catch(() => {});
                        setCopiedConvId(true);
                        setTimeout(() => setCopiedConvId(false), 1500);
                      }}
                      className="inline-flex items-center gap-1 text-[#57534E] hover:text-[#1C1917] cursor-pointer whitespace-nowrap shrink-0"
                      title={`Copy full conversation ID: ${activeConversation.id}`}
                    >
                      {copiedConvId ? (
                        <Check className="w-3.5 h-3.5 text-[#14532D]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedConvId ? 'Copied ID' : 'Copy Full ID'}</span>
                    </button>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {activeConversation.messages.length} / {activeConversation.maxMessages} messages
                    </span>
                  </>
                ) : (
                  <span>No active session</span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {conversationList.length > 0 && (
                  <select
                    aria-label="Restore saved conversation"
                    value={activeConversation?.id || ''}
                    onChange={(e) => {
                      if (e.target.value) restoreConversationById(e.target.value);
                    }}
                    className="max-w-[230px] truncate px-2.5 py-1.5 text-xs bg-[#FBF9F5] border border-[#D6CEBE] text-[#1C1917] focus:outline-none focus:border-[#9A3412]"
                  >
                    <option value="">Saved Conversations ({conversationList.length})</option>
                    {conversationList.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title} ({c.messageCount})
                      </option>
                    ))}
                  </select>
                )}

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    restoreConversationById(restoreIdInput);
                  }}
                  className="flex items-center gap-1.5"
                >
                  <input
                    type="text"
                    value={restoreIdInput}
                    onChange={(e) => setRestoreIdInput(e.target.value)}
                    placeholder="Restore by ID..."
                    aria-label="Restore conversation by ID"
                    className="w-36 px-2.5 py-1.5 text-xs bg-[#FBF9F5] border border-[#D6CEBE] text-[#1C1917] placeholder:text-[#78716C] focus:outline-none focus:border-[#9A3412]"
                  />
                  <button
                    type="submit"
                    disabled={!restoreIdInput.trim()}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs bg-[#FBF9F5] border border-[#D6CEBE] text-[#1C1917] hover:border-[#9A3412] disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Restore</span>
                  </button>
                </form>

                <button
                  type="button"
                  onClick={() => createNewConversation(true)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-[#1C1917] text-[#FBF9F5] hover:bg-[#9A3412] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Conversation</span>
                </button>

                {activeConversation && (
                  <button
                    type="button"
                    onClick={deleteActiveConversation}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs border border-[#D6CEBE] bg-[#FBF9F5] text-[#7C2D12] hover:border-[#9A3412] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    title="Delete current conversation"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                )}
              </div>
            </section>

            {/* Conversation Error */}
            {conversationError && (
              <div className="mt-4 p-4 border border-[#9A3412] bg-[#FAF5EE] text-xs text-[#7C2D12]">
                {conversationError}
              </div>
            )}

            {/* Chronological Conversation History */}
            {activeConversation && activeConversation.messages.length > 0 && (
              <section className="mt-6 border border-[#D6CEBE] bg-[#FBF9F5] p-5">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E5DEC9]">
                  <span className="text-xs tracking-widest uppercase text-[#57534E]">
                    Conversation Transcript · Chronological Order ({activeConversation.messages.length} messages)
                  </span>
                  {contextApplied?.usedPriorContext && (
                    <span className="text-xs font-mono text-[#9A3412]">
                      Prior context applied: {contextApplied.resolvedEntities.join(' · ')}
                    </span>
                  )}
                </div>

                <div className="mt-3 divide-y divide-[#EFE9DC] max-h-64 overflow-y-auto pr-1">
                  {activeConversation.messages.map((msg: ConversationMessage, idx: number) => {
                    const isSelected = msg.id === selectedMessageId;
                    const isClarificationMsg =
                      msg.role === 'assistant' &&
                      (msg.kind === 'clarification' || (Boolean(msg.clarification) && !msg.scholarlyResponse));
                    const normalizedClarif = isClarificationMsg
                      ? normalizeClarificationData(msg.clarification, msg.content)
                      : null;
                    const timeStr = new Date(msg.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    });
                    return (
                      <div
                        key={msg.id}
                        className={`py-2.5 px-3 transition-colors ${
                          isSelected ? 'bg-[#FAF5EE]' : ''
                        }`}
                      >
                        <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                          <div className="flex items-baseline gap-2">
                            <span className="font-mono text-[#78716C] tabular-nums">
                              {String(idx + 1).padStart(2, '0')}.
                            </span>
                            <span
                              className={`font-medium ${
                                msg.role === 'user'
                                  ? 'text-[#9A3412]'
                                  : isClarificationMsg
                                    ? 'text-[#9A3412]'
                                    : 'text-[#1E3A8A]'
                              }`}
                            >
                              {msg.role === 'user'
                                ? 'Scholar'
                                : isClarificationMsg
                                  ? 'Ādikāvya · Clarification Needed'
                                  : 'Ādikāvya'}
                            </span>
                            <span aria-hidden="true" className="text-[#78716C]">·</span>
                            <span className="text-[#78716C] tabular-nums">{timeStr}</span>
                          </div>

                          {isClarificationMsg && normalizedClarif ? (
                            <button
                              type="button"
                              onClick={() => {
                                setResponse(null);
                                setActiveClarification(normalizedClarif);
                                setSelectedMessageId(msg.id);
                              }}
                              className="text-xs text-[#9A3412] hover:underline cursor-pointer whitespace-nowrap shrink-0"
                            >
                              {isSelected ? 'Awaiting Clarification' : 'View Clarification'}
                            </button>
                          ) : msg.role === 'assistant' && msg.scholarlyResponse ? (
                            <button
                              type="button"
                              onClick={() => {
                                setActiveClarification(null);
                                setResponse(msg.scholarlyResponse!);
                                setSelectedMessageId(msg.id);
                              }}
                              className="text-xs text-[#1E3A8A] hover:underline cursor-pointer whitespace-nowrap shrink-0"
                            >
                              {isSelected ? 'Viewing Citations' : 'Inspect Turn'}
                            </button>
                          ) : null}
                        </div>
                        <p
                          className={`mt-1 text-sm text-[#292524] ${
                            isClarificationMsg ? '' : 'line-clamp-2'
                          }`}
                        >
                          {isClarificationMsg && normalizedClarif
                            ? normalizedClarif.clarificationQuestion
                            : msg.role === 'assistant' && msg.scholarlyResponse
                              ? msg.scholarlyResponse.thesis
                              : msg.content}
                        </p>
                        {isClarificationMsg &&
                          normalizedClarif &&
                          normalizedClarif.candidateDisplayNames.length > 0 && (
                            <p className="mt-1 text-xs text-[#57534E]">
                              Possible referents: {normalizedClarif.candidateDisplayNames.join(' · ')}
                            </p>
                          )}
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Query Error */}
            {queryError && (
              <div className="mt-8 p-5 border border-[#9A3412] bg-[#FAF5EE] text-sm text-[#7C2D12]">
                {queryError}
              </div>
            )}

            {/* Empty Inquiry State (No unsolicited query or conversation created on launch) */}
            {!response && !activeClarification && !queryError && !loadingQuery && (
              <section className="mt-10">
                <div className="max-w-3xl border border-[#D6CEBE] bg-[#F3EFE7]/50 p-8">
                  <div className="text-xs tracking-widest uppercase text-[#9A3412]">
                    Archive Ready · Awaiting Inquiry
                  </div>
                  <h2 className="text-2xl font-display font-semibold text-[#1C1917] mt-2">
                    Begin a Corpus-Grounded Rāmāyaṇa Inquiry
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-[#57534E]">
                    Enter a question in English, Sanskrit (Devanagari, IAST, Harvard-Kyoto), Telugu, or Hindi, select an exemplar inquiry above, or restore an earlier session by ID. No conversation is created until you submit a question or click New Conversation.
                  </p>
                </div>
              </section>
            )}

            {/* Ambiguity Clarification View (Never displays stale scholarly citations) */}
            {activeClarification && !response && (
              <section className="mt-10">
                <div className="max-w-3xl border border-[#9A3412]/50 bg-[#FAF5EE] p-8">
                  <div className="flex items-center gap-2.5 text-xs tracking-widest uppercase text-[#9A3412]">
                    <HelpCircle className="w-4 h-4" />
                    <span>Clarification Required · Ambiguous Reference</span>
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-display font-semibold text-[#1C1917] mt-3 text-balance">
                    {activeClarification.clarificationQuestion}
                  </h2>
                  {activeClarification.originalQuery && (
                    <p className="mt-3 text-sm text-[#57534E]">
                      Original inquiry:{' '}
                      <span className="italic text-[#1C1917]">
                        “{activeClarification.originalQuery}”
                      </span>
                    </p>
                  )}

                  {activeClarification.candidateDisplayNames.length > 0 && (
                    <div className="mt-6 pt-5 border-t border-[#E5DEC9]">
                      <div className="text-xs uppercase tracking-wider text-[#57534E] mb-3">
                        Select the intended referent or submit a clarified question above
                      </div>
                      <div className="flex flex-wrap gap-2.5">
                        {activeClarification.candidateDisplayNames.map((name) => (
                          <button
                            key={name}
                            type="button"
                            disabled={loadingQuery}
                            onClick={() => runInquiry(name)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-[#FBF9F5] border border-[#9A3412] text-[#9A3412] hover:bg-[#9A3412] hover:text-[#FBF9F5] disabled:opacity-50 transition-colors cursor-pointer"
                          >
                            <span>Clarify: {name}</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </section>
            )}

            {/* Scholarly Output Section */}
            {response && (
              <section className="mt-10">
                {!response.inScope ? (
                  /* Corpus-Boundary Refusal View */
                  <div className="max-w-3xl border border-[#9A3412]/50 bg-[#FAF5EE] p-8">
                    <div className="flex items-center gap-2.5 text-xs tracking-widest uppercase text-[#9A3412]">
                      <ShieldAlert className="w-4 h-4" />
                      <span>Corpus-Boundary Enforcement · Out of Scope</span>
                    </div>
                    <h2 className="text-2xl sm:text-3xl font-display font-semibold text-[#1C1917] mt-3 text-balance">
                      {response.thesis}
                    </h2>
                    {response.exposition.map((sec) => (
                      <div key={sec.heading} className="mt-4 pt-4 border-t border-[#E5DEC9]">
                        <div className="text-xs uppercase tracking-wider text-[#57534E]">
                          {sec.heading}
                        </div>
                        <p className="mt-2 text-base leading-relaxed text-[#292524]">
                          {sec.body}
                        </p>
                      </div>
                    ))}
                    <div className="mt-6 pt-4 border-t border-[#E5DEC9] text-xs text-[#78716C] tabular-nums">
                      Corpus screened: {response.analysisTrace.corpusCoverageCount.toLocaleString()} ślokas · Latency: {response.analysisTrace.processingMs} ms
                    </div>
                  </div>
                ) : (
                  /* 2-Column Asymmetric Scholarly Synthesis + Verified Citation Apparatus */
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
                    {/* Left 7 Columns: Scholarly Discourse */}
                    <div className="lg:col-span-7 space-y-8">
                      <div className="border-b border-[#D6CEBE] pb-6">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#57534E]">
                          <span className="uppercase tracking-widest text-[#9A3412] font-medium">
                            Scholarly Synthesis
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>Language: {response.detectedLanguage.toUpperCase()}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            {response.citations.length} Verified Citations
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            {response.analysisTrace.processingMs} ms
                          </span>
                        </div>

                        <h2 className="text-2xl sm:text-3xl font-display font-semibold text-[#1C1917] mt-3 leading-snug text-balance">
                          {response.thesis}
                        </h2>
                      </div>

                      <div className="space-y-8 max-w-2xl">
                        {response.exposition.map((sec, idx) => (
                          <div key={sec.heading} className="space-y-3">
                            <h3 className="text-lg font-display font-semibold text-[#1C1917]">
                              0{idx + 1}. {sec.heading}
                            </h3>
                            <p
                              className={`text-base leading-[1.75] text-[#292524] ${
                                idx === 0
                                  ? 'first-letter:text-5xl first-letter:font-display first-letter:font-semibold first-letter:float-left first-letter:mr-3 first-letter:leading-none first-letter:text-[#9A3412]'
                                  : ''
                              }`}
                            >
                              {sec.body}
                            </p>

                            {sec.citationIds.length > 0 && (
                              <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
                                <span className="text-[#78716C]">Attested Loci:</span>
                                {sec.citationIds.map((cid) => {
                                  const ev = response.citations.find((c) => c.shloka.id === cid);
                                  const label = ev ? ev.citationLabel : cid;
                                  return (
                                    <button
                                      key={cid}
                                      type="button"
                                      onClick={() => {
                                        setHighlightedVerseId(cid);
                                        const el = document.getElementById(`verse-${cid}`);
                                        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                                      }}
                                      className="font-mono text-[#1E3A8A] hover:underline cursor-pointer tabular-nums"
                                    >
                                      [{label}]
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>

                      {/* Linguistic & Recension Footnotes */}
                      <div className="border-t border-[#D6CEBE] pt-6 space-y-2 text-xs leading-relaxed text-[#57534E] max-w-2xl">
                        {response.linguisticNote && (
                          <p>
                            <span className="font-medium text-[#1C1917]">Linguistic Pipeline: </span>
                            {response.linguisticNote}
                          </p>
                        )}
                        {response.recensionNote && (
                          <p>
                            <span className="font-medium text-[#1C1917]">Textual Provenance: </span>
                            {response.recensionNote}
                          </p>
                        )}
                        {response.analysisTrace.neuralInference && (
                          <div className="pt-2 border-t border-[#E5DEC9] space-y-1">
                            <p>
                              <span className="font-medium text-[#1C1917]">Neural Inference (64-D SGNS + 2-Layer MLP): </span>
                              Intent <span className="font-mono text-[#9A3412]">{response.analysisTrace.neuralInference.intent.replace('_', ' ')}</span> ({Math.round(response.analysisTrace.neuralInference.intentConfidence * 100)}%) · Domain Gatekeeper <span className="font-mono tabular-nums">{Math.round(response.analysisTrace.neuralInference.inScopeProbability * 100)}%</span>
                            </p>
                            {response.analysisTrace.neuralInference.semanticNeighbors.length > 0 && (
                              <p className="font-mono text-[11px] text-[#78716C]">
                                Learned Embedding Neighbors:{' '}
                                {response.analysisTrace.neuralInference.semanticNeighbors
                                  .map((n) => `${n.term} (${n.similarity})`)
                                  .join(' · ')}
                              </p>
                            )}
                          </div>
                        )}
                        {response.analysisTrace.canonicalTokens.length > 0 && (
                          <p className="font-mono text-[11px] text-[#78716C]">
                            Canonical Stem Tokens: {response.analysisTrace.canonicalTokens.join(' · ')}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Right 5 Columns: Critical Apparatus & Cited Shlokas */}
                    <aside className="lg:col-span-5 space-y-5">
                      <div className="border-b border-[#D6CEBE] pb-4">
                        <div className="text-xs tracking-widest uppercase text-[#57534E]">
                          Primary Textual Apparatus
                        </div>
                        <div className="flex flex-wrap gap-1.5 mt-3">
                          {scriptToggles.map((item) => {
                            const active = visibility[item.key];
                            return (
                              <button
                                key={item.key}
                                type="button"
                                onClick={() => toggleVisibility(item.key)}
                                className={`px-2.5 py-1 text-xs border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                                  active
                                    ? 'bg-[#9A3412] text-[#FBF9F5] border-[#9A3412]'
                                    : 'bg-[#FBF9F5] text-[#57534E] border-[#D6CEBE] hover:text-[#1C1917]'
                                }`}
                              >
                                {item.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="space-y-4">
                        {response.citations.map((ev) => (
                          <div key={ev.shloka.id} className="space-y-1.5">
                            <div className="flex items-center justify-between text-[11px] text-[#78716C]">
                              <span>{ev.matchReason}</span>
                              <span className="font-mono tabular-nums">Relevance {ev.score}</span>
                            </div>
                            <ShlokaCard
                              shloka={ev.shloka}
                              visibility={visibility}
                              compact
                              highlighted={highlightedVerseId === ev.shloka.id}
                              onOpenInReader={handleOpenInReader}
                            />
                          </div>
                        ))}
                      </div>
                    </aside>
                  </div>
                )}
              </section>
            )}
          </div>
        )}

        {activeTab === 'reader' && manifest && (
          <CorpusReader
            manifest={manifest}
            initialTarget={readerTarget}
            visibility={visibility}
            onToggleVisibility={toggleVisibility}
            onAnalyzeVerse={handleAnalyzeVerse}
          />
        )}

        {activeTab === 'transliteration' && (
          <LinguisticWorkbench onQueryCorpus={handleWorkbenchQuery} />
        )}

        {activeTab === 'provenance' && manifest && (
          <ProvenanceCatalog manifest={manifest} onOpenKanda={handleOpenKanda} />
        )}

        {activeTab === 'api' && <ApiIntegrationView />}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-[#D6CEBE] bg-[#F3EFE7]/60 mt-16">
        <div className="max-w-[1440px] mx-auto px-6 lg:px-10 py-6 flex flex-wrap items-center justify-between gap-4 text-xs text-[#57534E]">
          <div>
            Ādikāvya Scholarly Archive · Vālmīki Rāmāyaṇa Corpus ({manifest ? `${manifest.totalShlokas.toLocaleString()} ślokas` : '7 Kāṇḍas'})
          </div>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => setActiveTab('provenance')}
              className="hover:text-[#1C1917] transition-colors cursor-pointer"
            >
              Data Sources & Architecture
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('transliteration')}
              className="hover:text-[#1C1917] transition-colors cursor-pointer"
            >
              Sanskrit & Telugu Transliteration
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
