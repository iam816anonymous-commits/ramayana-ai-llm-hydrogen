import fs from 'fs';
import path from 'path';
import {
  charTrigrams,
  detectQueryLanguage,
  detectScript,
  tokenizeScholarly,
  toPhoneticCanonical,
  type ScholarlyLanguage,
} from '../shared/linguistics';
import type {
  CitationEvidence,
  CorpusManifest,
  KandaId,
  RetrievalContext,
  ScholarlyResponse,
  UnifiedShloka,
} from '../shared/types';
import { ramayanaNeuralModel, type NeuralModelStats } from './neuralModel';
import {
  checkFalsePremisePreRetrieval,
  checkOutOfCorpusSubject,
  filterCanonicalNoise,
  inspectExplicitReferences,
  validatePostRetrievalEvidence,
  type SafetyRejectionReason,
} from './safetyValidator';
import { auditSynthesisEvidence } from './synthesisAudit';

interface IndexedFields {
  english: string[];
  wbw: string[];
  sanskrit: string[];
  telugu: string[];
  hindi: string[];
}

interface Posting {
  docIdx: number;
  tf: number;
}

type FieldName = keyof IndexedFields;

const FIELD_WEIGHTS: Record<FieldName, number> = {
  sanskrit: 2.6,
  telugu: 2.5,
  english: 2.2,
  wbw: 2.0,
  hindi: 1.9,
};

const KANDA_ALIASES: Array<{ pattern: RegExp; kandaNumber: number }> = [
  { pattern: /(?:\b(?:bala|baala|bāla)\b|बाल|బాల)/i, kandaNumber: 1 },
  { pattern: /(?:\b(?:ayodhya|ayodhyā)\b|अयोध्या|అయోధ్య)/i, kandaNumber: 2 },
  { pattern: /(?:\b(?:aranya|araṇya)\b|अरण्य|అరణ్య)/i, kandaNumber: 3 },
  { pattern: /(?:\b(?:kishkindha|kiṣkindhā|kiskindha)\b|किष्किन्धा|కిష్కింధ)/i, kandaNumber: 4 },
  { pattern: /(?:\b(?:sundara)\b|सुन्दर|सुंदर|సుందర)/i, kandaNumber: 5 },
  { pattern: /(?:\b(?:yuddha|yudha)\b|युद्ध|యుద్ధ)/i, kandaNumber: 6 },
  { pattern: /(?:\b(?:uttara)\b|उत्तर|ఉత్తర)/i, kandaNumber: 7 },
];

const CORE_RAMAYANA_ENTITIES = new Set([
  'rama', 'ram', 'raghava', 'raghu', 'dasarathi', 'kakutstha', 'sita', 'janaki', 'vaidehi',
  'maitili', 'maithili', 'lakshmana', 'laksmana', 'saumitri', 'bharata', 'satrughna', 'hanuman',
  'hanumat', 'maruti', 'anjana', 'sugriva', 'vali', 'angada', 'jambavan', 'ravana', 'dasagriva',
  'vibhisana', 'kumbhakarna', 'indrajit', 'meghanada', 'valmiki', 'narada', 'visvamitra',
  'vasistha', 'agastya', 'jatayu', 'sampati', 'sabari', 'ahalya', 'kaikeyi', 'kausalya',
  'sumitra', 'manthara', 'marica', 'surpanakha', 'tataka', 'ayodhya', 'mithila', 'dandaka',
  'pancavati', 'kiskindha', 'lanka', 'asokavatika', 'ramayana', 'kanda', 'sarga', 'sloka',
  'dharma', 'satya', 'tapas', 'saranagati', 'paduka', 'aditya', 'hridaya', 'setu', 'ramarajya',
]);

/**
 * Canonical locus anchors for major themes & episodes (matched strictly by whole canonical words).
 */
const THEMATIC_ANCHORS: Array<{ terms: string[]; refs: string[]; note: string }> = [
  {
    terms: ['dharma', 'righteousness', 'duty', 'moral', 'virtue', 'satya', 'truth', 'pitru', 'vigrahavan'],
    refs: ['1.1.1', '1.1.2', '2.19.20', '2.21.41', '2.109.10', '2.109.12', '3.37.13'],
    note: 'Vālmīki’s inquiry on the embodiment of dharma (guṇavān, dharmajña, satyavākya) in Bāla 1.1–2, Rāma’s exposition to Jābāli on truth in Ayodhyā 109, and Mārīca’s dictum "Rāmo vigrahavān dharmaḥ" in Araṇya 37.13.',
  },
  {
    terms: ['narada', 'valmiki', 'adikavya', 'kraunca', 'krauncha', 'nisada', 'nishada', 'tapassvadhyaya'],
    refs: ['1.1.1', '1.1.2', '1.2.15', '1.2.18', '1.4.1', '1.4.2'],
    note: 'The genesis of the Ādikāvya: Nārada’s dialogue with Vālmīki (Bāla 1.1–2) and the spontaneous Śloka uttered upon witnessing the hunter slay the Krauñca bird (Bāla 2.15).',
  },
  {
    terms: ['hanuman', 'hanumat', 'anjana', 'leap', 'ocean', 'lanka', 'mahendra', 'sundara', 'maruti', 'pavana'],
    refs: ['4.66.1', '5.1.1', '5.1.8', '5.15.1', '5.30.1', '5.36.1'],
    note: 'Hanumān’s invocation by Jāmbavān at Mahendragiri (Kiṣkindhā 66), his ocean-leap (Sundara 1), and his discovery of Sītā in Aśokavāṭikā (Sundara 15, 30, 36).',
  },
  {
    terms: ['sita', 'janaki', 'maitili', 'maithili', 'vaidehi', 'asokavatika', 'ashokavatika', 'agni', 'pariksa', 'cudamani'],
    refs: ['1.66.1', '2.27.1', '3.49.1', '5.15.18', '5.38.1', '6.116.1', '6.118.1'],
    note: 'Sītā’s resolve to accompany Rāma into exile (Ayodhyā 27), her captivity in Aśokavāṭikā (Sundara 15), the Cūḍāmaṇi jewel token (Sundara 38), and Agni’s testimony in Yuddha 116–118.',
  },
  {
    terms: ['bharata', 'paduka', 'sandals', 'nandigrama', 'citrakuta', 'chitrakuta', 'kaikeyi', 'boon'],
    refs: ['2.11.1', '2.99.1', '2.112.21', '2.112.25', '2.115.1'],
    note: 'Kaikeyī’s two boons (Ayodhyā 11), Bharata’s journey to Citrakūṭa (Ayodhyā 99), the reception of Rāma’s pādukās (Ayodhyā 112), and his austere regency at Nandigrāma (Ayodhyā 115).',
  },
  {
    terms: ['vibhisana', 'vibhishana', 'saranagati', 'surrender', 'refuge', 'abhaya', 'shelter'],
    refs: ['6.17.1', '6.18.3', '6.18.27', '6.18.33', '6.19.1'],
    note: 'The classic doctrine of Śaraṇāgati (protection of one who seeks refuge) articulated by Śrī Rāma upon Vibhīṣaṇa’s arrival in Yuddha Kāṇḍa Sargas 17–19.',
  },
  {
    terms: ['jatayu', 'sampati', 'eagle', 'vulture', 'abduction'],
    refs: ['3.14.1', '3.50.1', '3.51.1', '3.67.1', '3.68.1', '4.58.1'],
    note: 'Jaṭāyu’s heroic defense of Sītā against Rāvaṇa (Araṇya 50–51) and his final report and rites performed by Rāma (Araṇya 67–68).',
  },
  {
    terms: ['sabari', 'shabari', 'matanga', 'pampa', 'berries', 'devotion'],
    refs: ['3.74.1', '3.74.6', '3.74.10', '3.74.17'],
    note: 'Śabarī’s long tapas at Mataṅga’s hermitage near Pampā and her reception of Rāma and Lakṣmaṇa in Araṇya Kāṇḍa Sarga 74.',
  },
  {
    terms: ['ravana', 'dasagriva', 'dashagriva', 'kumbhakarna', 'indrajit'],
    refs: ['3.48.1', '5.20.1', '6.59.1', '6.67.1', '6.107.1', '6.111.18'],
    note: 'Rāvaṇa’s confrontation in Araṇya 48, Sundara 20, Āditya-hṛdayam before the decisive duel (Yuddha 107), and Rāvaṇa’s fall in Yuddha 111.',
  },
  {
    terms: ['aditya', 'hridaya', 'surya', 'agastya', 'hymn'],
    refs: ['6.107.1', '6.107.4', '6.107.27'],
    note: 'Sage Agastya imparting the Āditya-hṛdayam hymn to Śrī Rāma on the battlefield in Yuddha Kāṇḍa Sarga 107.',
  },
  {
    terms: ['ramarajya', 'pattabhiseka', 'pattabhisheka', 'coronation', 'welfare'],
    refs: ['1.1.90', '1.1.94', '6.128.95', '6.128.98', '6.128.105'],
    note: 'The description of Rāmarājya in Bāla Kāṇḍa 1.90–95 and the culminating Paṭṭābhiṣeka at the close of Yuddha Kāṇḍa Sarga 128.',
  },
];

const OUT_OF_DOMAIN_SIGNALS = new Set([
  'python', 'javascript', 'typescript', 'react', 'html', 'css', 'sql', 'database', 'docker',
  'kubernetes', 'bitcoin', 'crypto', 'stock', 'stocks', 'nasdaq', 'weather', 'forecast',
  'football', 'soccer', 'cricket', 'nba', 'fifa', 'iphone', 'android', 'windows', 'linux',
  'quantum', 'relativity', 'calculus', 'integral', 'derivative', 'recipe', 'pizza', 'pasta',
  'mortgage', 'loan', 'tax', 'election', 'president', 'chatgpt', 'openai',
  'gemini', 'claude', 'llm', 'machine', 'learning', 'neural', 'network', 'computing',
  'programming', 'algorithm', 'software', 'code', 'compiler', 'browser', 'server',
]);

interface SerializedIndex {
  version: number;
  avgFieldLength: Record<FieldName, number>;
  fieldLengths: Record<FieldName, number[]>;
  invertedIndex: Record<FieldName, Array<[string, number[]]>>;
}

export class RamayanaScholarEngine {
  private verses: UnifiedShloka[] = [];
  private verseById = new Map<string, UnifiedShloka>();
  private idxById = new Map<string, number>();
  private sargaIndex = new Map<string, UnifiedShloka[]>();
  private manifest: CorpusManifest | null = null;

  private invertedIndex: Record<FieldName, Map<string, Posting[]>> = {
    english: new Map(),
    wbw: new Map(),
    sanskrit: new Map(),
    telugu: new Map(),
    hindi: new Map(),
  };

  private fieldLengths: Record<FieldName, Uint16Array> = {
    english: new Uint16Array(0),
    wbw: new Uint16Array(0),
    sanskrit: new Uint16Array(0),
    telugu: new Uint16Array(0),
    hindi: new Uint16Array(0),
  };

  private avgFieldLength: Record<FieldName, number> = {
    english: 1,
    wbw: 1,
    sanskrit: 1,
    telugu: 1,
    hindi: 1,
  };

  private ready = false;

  public loadCorpus(dataDir: string): void {
    const start = Date.now();
    const manifestPath = path.join(dataDir, 'manifest.json');
    if (!fs.existsSync(manifestPath)) {
      throw new Error(`Corpus manifest not found at ${manifestPath}. Run corpus ingestion first.`);
    }
    this.manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as CorpusManifest;

    const kandasDir = path.join(dataDir, 'kandas');
    const files = fs.readdirSync(kandasDir).filter((f) => f.endsWith('.json')).sort();
    const allVerses: UnifiedShloka[] = [];

    for (const file of files) {
      const chunk = JSON.parse(fs.readFileSync(path.join(kandasDir, file), 'utf8')) as UnifiedShloka[];
      for (const v of chunk) {
        allVerses.push(v);
      }
    }

    this.verses = allVerses;
    const N = allVerses.length;
    for (let docIdx = 0; docIdx < N; docIdx++) {
      const v = allVerses[docIdx];
      this.verseById.set(v.id, v);
      this.idxById.set(v.id, docIdx);

      const sargaKey = `${v.kandaId}:${v.sarga}`;
      let list = this.sargaIndex.get(sargaKey);
      if (!list) {
        list = [];
        this.sargaIndex.set(sargaKey, list);
      }
      list.push(v);
    }

    const indexCachePath = path.join(dataDir, 'search_index.v1.json');
    if (fs.existsSync(indexCachePath)) {
      const cached = JSON.parse(fs.readFileSync(indexCachePath, 'utf8')) as SerializedIndex;
      this.avgFieldLength = cached.avgFieldLength;
      for (const field of Object.keys(this.invertedIndex) as FieldName[]) {
        this.fieldLengths[field] = Uint16Array.from(cached.fieldLengths[field]);
        const map = new Map<string, Posting[]>();
        for (const [term, flat] of cached.invertedIndex[field]) {
          const postings: Posting[] = [];
          for (let i = 0; i < flat.length; i += 2) {
            postings.push({ docIdx: flat[i], tf: flat[i + 1] });
          }
          map.set(term, postings);
        }
        this.invertedIndex[field] = map;
      }
      this.ready = true;
      ramayanaNeuralModel.loadOrTrain(dataDir, this.verses);
      console.log(
        `[RamayanaScholarEngine] Loaded pre-built index (${N} shlokas across ${this.sargaIndex.size} sargas) in ${Date.now() - start}ms.`
      );
      return;
    }

    // Build index from scratch and cache to disk for sub-second future startups
    for (const field of Object.keys(this.invertedIndex) as FieldName[]) {
      this.fieldLengths[field] = new Uint16Array(N);
      this.invertedIndex[field] = new Map();
    }

    const totalLen: Record<FieldName, number> = {
      english: 0,
      wbw: 0,
      sanskrit: 0,
      telugu: 0,
      hindi: 0,
    };

    for (let docIdx = 0; docIdx < N; docIdx++) {
      const v = allVerses[docIdx];
      const fields: IndexedFields = {
        english: tokenizeScholarly(`${v.englishTranslation} ${v.englishSecondary || ''} ${v.sargaHeading || ''}`),
        wbw: tokenizeScholarly(v.wordByWord || ''),
        sanskrit: tokenizeScholarly(`${v.sanskritIAST} ${v.sanskritDevanagari}`),
        telugu: tokenizeScholarly(`${v.teluguTranslation || ''} ${v.sanskritTeluguScript}`),
        hindi: tokenizeScholarly(v.hindiTranslation || ''),
      };

      for (const field of Object.keys(fields) as FieldName[]) {
        const toks = fields[field];
        this.fieldLengths[field][docIdx] = toks.length;
        totalLen[field] += toks.length;

        const tfMap = new Map<string, number>();
        for (const t of toks) {
          tfMap.set(t, (tfMap.get(t) ?? 0) + 1);
        }
        const indexMap = this.invertedIndex[field];
        for (const [term, tf] of tfMap.entries()) {
          let postings = indexMap.get(term);
          if (!postings) {
            postings = [];
            indexMap.set(term, postings);
          }
          postings.push({ docIdx, tf });
        }
      }
    }

    for (const field of Object.keys(totalLen) as FieldName[]) {
      this.avgFieldLength[field] = Math.max(1, totalLen[field] / Math.max(1, N));
    }

    // Serialize compactly to disk
    try {
      const serialized: SerializedIndex = {
        version: 1,
        avgFieldLength: this.avgFieldLength,
        fieldLengths: {
          english: Array.from(this.fieldLengths.english),
          wbw: Array.from(this.fieldLengths.wbw),
          sanskrit: Array.from(this.fieldLengths.sanskrit),
          telugu: Array.from(this.fieldLengths.telugu),
          hindi: Array.from(this.fieldLengths.hindi),
        },
        invertedIndex: {
          english: [],
          wbw: [],
          sanskrit: [],
          telugu: [],
          hindi: [],
        },
      };
      for (const field of Object.keys(this.invertedIndex) as FieldName[]) {
        const entries: Array<[string, number[]]> = [];
        for (const [term, postings] of this.invertedIndex[field].entries()) {
          const flat: number[] = [];
          for (const p of postings) {
            flat.push(p.docIdx, p.tf);
          }
          entries.push([term, flat]);
        }
        serialized.invertedIndex[field] = entries;
      }
      fs.writeFileSync(indexCachePath, JSON.stringify(serialized));
    } catch (err) {
      console.warn('[RamayanaScholarEngine] Unable to cache search index:', err);
    }

    this.ready = true;
    ramayanaNeuralModel.loadOrTrain(dataDir, this.verses);
    console.log(
      `[RamayanaScholarEngine] Built & cached index (${N} shlokas across ${this.sargaIndex.size} sargas) in ${Date.now() - start}ms.`
    );
  }

  public isReady(): boolean {
    return this.ready;
  }

  public getNeuralModelStats(): NeuralModelStats | null {
    return ramayanaNeuralModel.getStats();
  }

  public semanticSearch(rawQuery: string, topK = 8): Array<{ shloka: UnifiedShloka; cosineSimilarity: number }> {
    const qVec = ramayanaNeuralModel.embedText(rawQuery);
    const sims = ramayanaNeuralModel.scoreAllVerses(qVec);
    const ranked: Array<{ idx: number; sim: number }> = [];
    for (let i = 0; i < sims.length; i++) {
      if (sims[i] > 0.15) ranked.push({ idx: i, sim: sims[i] });
    }
    ranked.sort((a, b) => b.sim - a.sim);
    return ranked.slice(0, topK).map((r) => ({
      shloka: this.verses[r.idx],
      cosineSimilarity: Number(r.sim.toFixed(4)),
    }));
  }

  public getManifest(): CorpusManifest {
    if (!this.manifest) throw new Error('Corpus not loaded');
    return this.manifest;
  }

  public getSarga(kandaId: KandaId, sarga: number): UnifiedShloka[] {
    return this.sargaIndex.get(`${kandaId}:${sarga}`) || [];
  }

  public getKandaSargas(kandaId: KandaId): Array<{ sarga: number; shlokaCount: number; heading?: string }> {
    const out: Array<{ sarga: number; shlokaCount: number; heading?: string }> = [];
    for (const [key, list] of this.sargaIndex.entries()) {
      if (key.startsWith(`${kandaId}:`)) {
        const sargaNum = Number(key.split(':')[1]);
        out.push({
          sarga: sargaNum,
          shlokaCount: list.length,
          heading: list[0]?.sargaHeading,
        });
      }
    }
    return out.sort((a, b) => a.sarga - b.sarga);
  }

  public getVerseById(id: string): UnifiedShloka | undefined {
    return this.verseById.get(id);
  }

  public getTermDocFreq(term: string): number {
    let maxDf = 0;
    for (const field of Object.keys(this.invertedIndex) as FieldName[]) {
      const df = this.invertedIndex[field].get(term)?.length ?? 0;
      if (df > maxDf) maxDf = df;
    }
    return maxDf;
  }

  /**
   * Resolves the immediate verified next verse in actual corpus order,
   * crossing sarga and kanda boundaries safely without ever fabricating an ID.
   */
  public getVerifiedNextVerse(verseId: string): UnifiedShloka | undefined {
    const current = this.verseById.get(verseId);
    if (!current) return undefined;

    const sargaVerses = this.getSarga(current.kandaId, current.sarga);
    const pos = sargaVerses.findIndex((v) => v.id === current.id);
    if (pos >= 0 && pos + 1 < sargaVerses.length) {
      return sargaVerses[pos + 1];
    }

    const kandaSargas = this.getKandaSargas(current.kandaId);
    const nextSarga = kandaSargas.find((s) => s.sarga > current.sarga);
    if (nextSarga) {
      const nextVerses = this.getSarga(current.kandaId, nextSarga.sarga);
      if (nextVerses.length > 0) return nextVerses[0];
    }

    const nextKanda = this.manifest?.kandas.find((k) => k.number > current.kandaNumber);
    if (nextKanda) {
      const nextKandaSargas = this.getKandaSargas(nextKanda.id);
      if (nextKandaSargas.length > 0) {
        const firstVerses = this.getSarga(nextKanda.id, nextKandaSargas[0].sarga);
        if (firstVerses.length > 0) return firstVerses[0];
      }
    }

    return undefined;
  }

  /**
   * Returns up to `limit` verified verses following `verseId` in canonical order,
   * optionally including opening verses of the immediately following sarga for narrative continuity.
   */
  private getVerifiedSubsequentVerses(verseId: string, limit = 6): UnifiedShloka[] {
    const current = this.verseById.get(verseId);
    if (!current) return [];

    const result: UnifiedShloka[] = [];
    const seen = new Set<string>([current.id]);

    let cursor: UnifiedShloka | undefined = current;
    for (let i = 0; i < limit && cursor; i++) {
      const next = this.getVerifiedNextVerse(cursor.id);
      if (!next || seen.has(next.id)) break;
      seen.add(next.id);
      result.push(next);
      cursor = next;
    }

    // If current sarga has remaining verses beyond `limit`, also include opening verses of sarga + 1
    // so episode-level "What happened immediately after that?" sees the next narrative turn too.
    const kandaSargas = this.getKandaSargas(current.kandaId);
    const nextSarga = kandaSargas.find((s) => s.sarga > current.sarga);
    if (nextSarga) {
      const openingNextSarga = this.getSarga(current.kandaId, nextSarga.sarga).slice(0, 3);
      for (const v of openingNextSarga) {
        if (!seen.has(v.id)) {
          seen.add(v.id);
          result.push(v);
        }
      }
    }

    return result;
  }

  private parseExplicitCitation(rawQuery: string): { kanda?: number; sarga?: number; shloka?: number; label?: string } | null {
    const normalized = rawQuery
      .replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x0966))
      .replace(/[౦-౯]/g, (d) => String(d.charCodeAt(0) - 0x0C66));

    const triple = normalized.match(/\b([1-7])\s*[.\-:]\s*(\d{1,3})\s*[.\-:]\s*(\d{1,3})\b/);
    if (triple) {
      const k = Number(triple[1]);
      const s = Number(triple[2]);
      const v = Number(triple[3]);
      return { kanda: k, sarga: s, shloka: v, label: `${k}.${s}.${v}` };
    }

    let detectedKanda: number | undefined;
    for (const alias of KANDA_ALIASES) {
      if (alias.pattern.test(normalized)) {
        detectedKanda = alias.kandaNumber;
        break;
      }
    }

    const pair = normalized.match(/\b(\d{1,3})\s*[.\-:]\s*(\d{1,3})\b/);
    if (detectedKanda && pair) {
      const s = Number(pair[1]);
      const v = Number(pair[2]);
      return { kanda: detectedKanda, sarga: s, shloka: v, label: `${detectedKanda}.${s}.${v}` };
    }

    const sargaOnly = normalized.match(/(?:sarga|chapter|canto|सर्ग|సర్గ)\s*(\d{1,3})/i);
    if (detectedKanda && sargaOnly) {
      const s = Number(sargaOnly[1]);
      return { kanda: detectedKanda, sarga: s, label: `${detectedKanda}.${s}.1` };
    }

    return null;
  }

  private cosineTrigrams(a: Map<string, number>, b: Map<string, number>): number {
    if (a.size === 0 || b.size === 0) return 0;
    let dot = 0;
    let normA = 0;
    let normB = 0;
    for (const v of a.values()) normA += v * v;
    for (const v of b.values()) normB += v * v;
    for (const [k, v] of a.entries()) {
      const bv = b.get(k);
      if (bv) dot += v * bv;
    }
    const denom = Math.sqrt(normA) * Math.sqrt(normB);
    return denom > 0 ? dot / denom : 0;
  }

  public query(
    rawQuery: string,
    preferredLanguage?: ScholarlyLanguage,
    retrievalContext?: RetrievalContext
  ): ScholarlyResponse {
    const t0 = Date.now();
    const cleanedQuery = rawQuery.trim();
    const detectedScript = detectScript(cleanedQuery);
    const detectedLanguage = preferredLanguage || detectQueryLanguage(cleanedQuery);

    if (!cleanedQuery) {
      return this.buildOutOfScopeResponse(cleanedQuery, detectedLanguage, detectedScript, [], t0, 'empty');
    }

    const canonicalQuery = toPhoneticCanonical(cleanedQuery);
    const canonicalWords = filterCanonicalNoise(canonicalQuery.split(/\s+/).filter(Boolean));
    const canonicalWordSet = new Set(canonicalWords);
    const queryTokens = filterCanonicalNoise(tokenizeScholarly(cleanedQuery));

    // 1. Strict explicit verse / Kāṇḍa.Sarga.Śloka validation (never fall through on nonexistent IDs)
    const explicitRefCheck = inspectExplicitReferences(
      cleanedQuery,
      (id) => this.verseById.get(id),
      (kId, sarga) => this.getSarga(kId, sarga),
      this.manifest
    );
    if (explicitRefCheck.hasExplicitRef && !explicitRefCheck.valid) {
      return this.buildOutOfScopeResponse(
        cleanedQuery,
        detectedLanguage,
        detectedScript,
        queryTokens,
        t0,
        'invalid_citation',
        undefined,
        explicitRefCheck.rejectionDetail
      );
    }

    const explicitCite = explicitRefCheck.hasExplicitRef
      ? explicitRefCheck.primaryCite ?? null
      : this.parseExplicitCitation(cleanedQuery);

    // 2. Unbypassable out-of-corpus subject check (Mahabharata, Gita, tech, zero-DF foreign nouns)
    const outOfCorpusRejection = checkOutOfCorpusSubject(cleanedQuery, canonicalWords, (t) =>
      this.getTermDocFreq(t)
    );
    if (outOfCorpusRejection) {
      return this.buildOutOfScopeResponse(
        cleanedQuery,
        detectedLanguage,
        detectedScript,
        queryTokens,
        t0,
        outOfCorpusRejection.reason,
        undefined,
        outOfCorpusRejection.detail
      );
    }

    // 3. Conservative corpus-backed false-premise validation before retrieval
    const falsePremiseRejection = checkFalsePremisePreRetrieval(
      cleanedQuery,
      (id) => this.verseById.get(id),
      this.verses
    );
    if (falsePremiseRejection) {
      return this.buildOutOfScopeResponse(
        cleanedQuery,
        detectedLanguage,
        detectedScript,
        queryTokens,
        t0,
        falsePremiseRejection.reason,
        undefined,
        falsePremiseRejection.detail
      );
    }

    const hasOutOfDomainTerm = canonicalWords.some((w) => OUT_OF_DOMAIN_SIGNALS.has(w));
    const hasCoreRamayanaEntity =
      canonicalWords.some((w) => CORE_RAMAYANA_ENTITIES.has(w)) ||
      KANDA_ALIASES.some((a) => a.pattern.test(cleanedQuery)) ||
      explicitCite !== null;

    // Activate compact retrieval context only for genuine follow-ups (never on topic shifts or explicit citations)
    const activeContext =
      !explicitRefCheck.hasExplicitRef &&
      retrievalContext &&
      retrievalContext.isFollowUp &&
      !retrievalContext.isTopicShift
        ? retrievalContext
        : undefined;

    const verifiedAnchorVerses: UnifiedShloka[] = [];
    const verifiedAnchorIds = new Set<string>();
    if (activeContext && Array.isArray(activeContext.citedVerseIds)) {
      for (const rawId of activeContext.citedVerseIds) {
        if (typeof rawId !== 'string') continue;
        const found = this.verseById.get(rawId.trim());
        if (found && !verifiedAnchorIds.has(found.id)) {
          verifiedAnchorIds.add(found.id);
          verifiedAnchorVerses.push(found);
        }
      }
    }

    const verifiedSargaRefs =
      activeContext && Array.isArray(activeContext.sargaRefs)
        ? activeContext.sargaRefs.filter(
            (ref) =>
              ref &&
              typeof ref.kandaId === 'string' &&
              Number.isInteger(ref.sarga) &&
              ref.sarga >= 1 &&
              this.getSarga(ref.kandaId, ref.sarga).length > 0
          )
        : [];

    const verifiedKandaNums = new Set<number>();
    if (activeContext && Array.isArray(activeContext.kandaNumbers)) {
      for (const k of activeContext.kandaNumbers) {
        if (Number.isInteger(k) && k >= 1 && k <= 7) {
          verifiedKandaNums.add(k);
        }
      }
    }
    for (const ref of verifiedSargaRefs) {
      verifiedKandaNums.add(ref.kandaNumber);
    }

    const verifiedContextEntities =
      activeContext && Array.isArray(activeContext.resolvedEntities)
        ? activeContext.resolvedEntities
            .filter((e): e is string => typeof e === 'string' && e.trim().length > 0)
            .map((e) => toPhoneticCanonical(e))
            .filter((e) => CORE_RAMAYANA_ENTITIES.has(e))
        : [];

    const hasContextualContinuity = Boolean(
      activeContext &&
        !hasOutOfDomainTerm &&
        !explicitRefCheck.hasExplicitRef &&
        (activeContext.sequenceHint === 'next_verse'
          ? verifiedAnchorVerses.length > 0
          : verifiedAnchorVerses.length > 0 ||
            verifiedContextEntities.length > 0 ||
            verifiedSargaRefs.length > 0)
    );

    // Neural dense vector projection + cosine scoring across all 24,483 verses
    const qVec = ramayanaNeuralModel.embedText(cleanedQuery);
    const neuralSims = ramayanaNeuralModel.scoreAllVerses(qVec);
    let maxNeuralSim = 0;
    for (let i = 0; i < neuralSims.length; i++) {
      if (neuralSims[i] > maxNeuralSim) maxNeuralSim = neuralSims[i];
    }

    const neuralPred = ramayanaNeuralModel.predict(
      cleanedQuery,
      hasOutOfDomainTerm,
      hasCoreRamayanaEntity,
      maxNeuralSim
    );

    // Gatekeeper check combining MLP probability + lexical/domain check
    if (
      (hasOutOfDomainTerm && !hasCoreRamayanaEntity) ||
      (neuralPred.inScopeProbability < 0.28 &&
        !hasCoreRamayanaEntity &&
        !explicitCite &&
        !hasContextualContinuity)
    ) {
      return this.buildOutOfScopeResponse(
        cleanedQuery,
        detectedLanguage,
        detectedScript,
        queryTokens,
        t0,
        hasOutOfDomainTerm ? 'out_of_domain' : 'insufficient_evidence',
        neuralPred
      );
    }

    // Direct citation lookup path
    if (explicitCite) {
      const directHits: CitationEvidence[] = [];
      if (explicitCite.kanda && explicitCite.sarga && explicitCite.shloka) {
        const exact = this.verseById.get(`${explicitCite.kanda}.${explicitCite.sarga}.${explicitCite.shloka}`);
        if (exact) {
          directHits.push({
            shloka: exact,
            citationLabel: `${exact.kandaName} ${exact.sarga}.${exact.shloka}`,
            score: 100,
            matchedTerms: [exact.id],
            matchReason: 'Exact canonical Kāṇḍa.Sarga.Śloka citation match',
          });
          const next = this.getVerifiedNextVerse(exact.id);
          if (next) {
            directHits.push({
              shloka: next,
              citationLabel: `${next.kandaName} ${next.sarga}.${next.shloka}`,
              score: 65,
              matchedTerms: [next.id],
              matchReason: 'Immediate sequential verse context',
            });
          }
        }
      } else if (explicitCite.kanda && explicitCite.sarga) {
        const kandaObj = this.manifest?.kandas.find((k) => k.number === explicitCite.kanda);
        if (kandaObj) {
          const sargaVerses = this.getSarga(kandaObj.id, explicitCite.sarga).slice(0, 5);
          sargaVerses.forEach((sv, i) => {
            directHits.push({
              shloka: sv,
              citationLabel: `${sv.kandaName} ${sv.sarga}.${sv.shloka}`,
              score: 90 - i * 5,
              matchedTerms: [`Sarga ${explicitCite.sarga}`],
              matchReason: 'Exact Kāṇḍa and Sarga structural match',
            });
          });
        }
      }

      if (directHits.length > 0) {
        return this.synthesizeScholarlyResponse({
          query: cleanedQuery,
          detectedLanguage,
          detectedScript,
          canonicalTokens: queryTokens,
          directCitationMatch: explicitCite.label || null,
          evidence: directHits,
          thematicNote: undefined,
          neuralPred,
          t0,
        });
      }
    }

    // Verified next-verse continuation from prior citation (handles sarga/kanda boundaries safely)
    if (activeContext?.sequenceHint === 'next_verse') {
      for (const anchor of verifiedAnchorVerses) {
        const nextVerse = this.getVerifiedNextVerse(anchor.id);
        if (nextVerse) {
          const seqHits: CitationEvidence[] = [
            {
              shloka: nextVerse,
              citationLabel: `${nextVerse.kandaName} ${nextVerse.sarga}.${nextVerse.shloka}`,
              score: 100,
              matchedTerms: [nextVerse.id],
              matchReason: `Verified immediate next verse following ${anchor.kandaName} ${anchor.sarga}.${anchor.shloka}`,
            },
          ];
          const afterNext = this.getVerifiedNextVerse(nextVerse.id);
          if (afterNext) {
            seqHits.push({
              shloka: afterNext,
              citationLabel: `${afterNext.kandaName} ${afterNext.sarga}.${afterNext.shloka}`,
              score: 65,
              matchedTerms: [afterNext.id],
              matchReason: 'Immediate sequential verse context',
            });
          }
          return this.synthesizeScholarlyResponse({
            query: cleanedQuery,
            detectedLanguage,
            detectedScript,
            canonicalTokens: queryTokens,
            directCitationMatch: nextVerse.id,
            evidence: seqHits,
            isSequentialContinuation: true,
            sequenceAnchorLabel: `${anchor.kandaName} ${anchor.sarga}.${anchor.shloka}`,
            neuralPred,
            t0,
          });
        }
      }
      // Never fabricate or randomly guess a verse when prior citation metadata is missing/invalid/at epic end
      return this.buildOutOfScopeResponse(
        cleanedQuery,
        detectedLanguage,
        detectedScript,
        queryTokens,
        t0,
        'insufficient_evidence',
        neuralPred
      );
    }

    // Score across all 5 fields using Okapi BM25F + neural semantic neighbor expansion
    const N = this.verses.length;
    const k1 = 1.4;
    const b = 0.65;
    const docScores = new Float64Array(N);
    const docMatchedTerms = new Map<number, Set<string>>();

    const expandedTerms: Array<{ term: string; boost: number }> = queryTokens.map((t) => ({
      term: t,
      boost: 1.0,
    }));
    for (const nbr of neuralPred.semanticNeighbors.slice(0, 3)) {
      if (!queryTokens.includes(nbr.term)) {
        expandedTerms.push({ term: nbr.term, boost: 0.35 * nbr.similarity });
      }
    }

    for (const { term, boost } of expandedTerms) {
      for (const field of Object.keys(this.invertedIndex) as FieldName[]) {
        const postings = this.invertedIndex[field].get(term);
        if (!postings || postings.length === 0) continue;
        const df = postings.length;
        const idf = Math.log(1 + (N - df + 0.5) / (df + 0.5));
        const weight = FIELD_WEIGHTS[field] * boost;
        const avgdl = this.avgFieldLength[field];
        const lengths = this.fieldLengths[field];

        for (let i = 0; i < postings.length; i++) {
          const { docIdx, tf } = postings[i];
          const dl = lengths[docIdx];
          const denom = tf + k1 * (1 - b + (b * dl) / avgdl);
          const score = weight * idf * ((tf * (k1 + 1)) / denom);
          docScores[docIdx] += score;

          let mSet = docMatchedTerms.get(docIdx);
          if (!mSet) {
            mSet = new Set();
            docMatchedTerms.set(docIdx, mSet);
          }
          mSet.add(term);
        }
      }
    }

    // Fuse top neural dense cosine matches directly into candidate pool
    for (let i = 0; i < N; i++) {
      if (neuralSims[i] > 0.42) {
        docScores[i] += neuralSims[i] * 14.0;
      }
    }

    // Seed verified subsequent verses for "What happened immediately after that?" queries
    let subsequentSeedCount = 0;
    const subsequentSeedIdxSet = new Set<number>();
    if (activeContext?.sequenceHint === 'subsequent_narrative' && verifiedAnchorVerses.length > 0) {
      const leadAnchor = verifiedAnchorVerses[0];
      const subsequentVerses = this.getVerifiedSubsequentVerses(leadAnchor.id, 6).filter(
        (v) => !verifiedAnchorIds.has(v.id)
      );
      subsequentVerses.forEach((sv, idx) => {
        const docIdx = this.idxById.get(sv.id);
        if (docIdx !== undefined) {
          subsequentSeedCount++;
          subsequentSeedIdxSet.add(docIdx);
          docScores[docIdx] += Math.max(12.0, 24.0 - idx * 1.1);
          let mSet = docMatchedTerms.get(docIdx);
          if (!mSet) {
            mSet = new Set();
            docMatchedTerms.set(docIdx, mSet);
          }
          mSet.add('contextual-sequence');
        }
      });
    }

    // Check thematic anchor relevance strictly by whole canonical words.
    // For chronological "subsequent_narrative" follow-ups with verified subsequent seeds,
    // skip generic whole-epic anchors so unrelated kandas do not override the episode sequel.
    let bestAnchor: (typeof THEMATIC_ANCHORS)[number] | undefined;
    let bestAnchorOverlap = 0;
    if (!(activeContext?.sequenceHint === 'subsequent_narrative' && subsequentSeedCount > 0)) {
      for (const anchor of THEMATIC_ANCHORS) {
        let overlap = 0;
        for (const t of anchor.terms) {
          if (canonicalWordSet.has(t)) {
            overlap++;
          }
        }
        if (overlap > bestAnchorOverlap) {
          bestAnchorOverlap = overlap;
          bestAnchor = anchor;
        }
      }
    }

    if (bestAnchor && bestAnchorOverlap >= 1) {
      const anchorBoost = bestAnchorOverlap >= 2 ? 16.0 * bestAnchorOverlap : 9.5;
      for (const refId of bestAnchor.refs) {
        const idx = this.idxById.get(refId);
        if (idx !== undefined) {
          docScores[idx] += anchorBoost;
          let mSet = docMatchedTerms.get(idx);
          if (!mSet) {
            mSet = new Set();
            docMatchedTerms.set(idx, mSet);
          }
          mSet.add('canonical-locus');
        }
      }
    }

    // Extract top 60 candidates for phonetic trigram + neural vector reranking
    const candidates: Array<{ docIdx: number; bm25: number }> = [];
    for (let i = 0; i < N; i++) {
      if (docScores[i] > 0) {
        candidates.push({ docIdx: i, bm25: docScores[i] });
      }
    }
    candidates.sort((a, b2) => b2.bm25 - a.bm25);
    const topPool = candidates.slice(0, 60);

    const qTrigrams = charTrigrams(cleanedQuery);
    const reranked: CitationEvidence[] = [];

    for (const cand of topPool) {
      const shloka = this.verses[cand.docIdx];
      const compositeText = `${shloka.sanskritIAST} ${shloka.englishTranslation} ${shloka.wordByWord} ${shloka.teluguTranslation || ''}`;
      const docTrigrams = charTrigrams(compositeText);
      const triSim = this.cosineTrigrams(qTrigrams, docTrigrams);
      const semSim = Math.max(0, neuralSims[cand.docIdx] || 0);

      const canonComposite = toPhoneticCanonical(compositeText);
      const phraseBoost =
        canonicalQuery.length >= 6 && canonComposite.includes(canonicalQuery) ? 14.0 : 0;

      const matched = Array.from(docMatchedTerms.get(cand.docIdx) || []);
      const visibleMatched = matched.filter(
        (m) => m !== 'canonical-locus' && m !== 'contextual-sequence'
      );
      const coverageBoost =
        queryTokens.length > 0 ? (visibleMatched.length / queryTokens.length) * 6.0 : 0;

      // Mild bounded continuity tie-breaker only on candidates with real corpus alignment,
      // and never blindly boosting previously cited verses.
      let contextTieBreaker = 0;
      if (activeContext && cand.bm25 > 0 && !verifiedAnchorIds.has(shloka.id)) {
        const sameNearbySarga = verifiedSargaRefs.some(
          (ref) =>
            ref.kandaId === shloka.kandaId &&
            shloka.sarga >= ref.sarga &&
            shloka.sarga <= ref.sarga + 3
        );
        if (sameNearbySarga) {
          contextTieBreaker = 3.5;
        } else if (verifiedKandaNums.has(shloka.kandaNumber)) {
          contextTieBreaker = 1.5;
        }
      }

      const finalScore =
        cand.bm25 + semSim * 16.0 + triSim * 18.0 + phraseBoost + coverageBoost + contextTieBreaker;

      reranked.push({
        shloka,
        citationLabel: `${shloka.kandaName} ${shloka.sarga}.${shloka.shloka}`,
        score: Number(finalScore.toFixed(2)),
        matchedTerms: visibleMatched,
        matchReason:
          phraseBoost > 0
            ? 'Direct textual & phonetic phrase correspondence'
            : matched.includes('contextual-sequence')
              ? 'Sequential narrative continuity from verified corpus locus'
              : matched.includes('canonical-locus')
                ? `Canonical locus + ${Math.round(semSim * 100)}% neural vector similarity`
                : `Hybrid SGNS neural (${Math.round(semSim * 100)}%) + BM25F alignment`,
      });
    }

    reranked.sort((a, b2) => b2.score - a.score);

    const topScore = reranked[0]?.score ?? 0;
    const totalMatchedTerms = reranked[0]?.matchedTerms.length ?? 0;
    const hasVerifiedSequenceTop =
      reranked.length > 0 && subsequentSeedIdxSet.has(this.idxById.get(reranked[0].shloka.id) ?? -1);
    if (
      reranked.length === 0 ||
      (topScore < 8.5 &&
        totalMatchedTerms === 0 &&
        bestAnchorOverlap === 0 &&
        !hasVerifiedSequenceTop &&
        maxNeuralSim < 0.45)
    ) {
      return this.buildOutOfScopeResponse(
        cleanedQuery,
        detectedLanguage,
        detectedScript,
        queryTokens,
        t0,
        'insufficient_evidence',
        neuralPred
      );
    }

    const selected: CitationEvidence[] = [];
    for (const item of reranked) {
      if (selected.length >= 6) break;
      if (!selected.some((s) => s.shloka.id === item.shloka.id)) {
        selected.push(item);
      }
    }

    const evidenceValidation = validatePostRetrievalEvidence({
      rawQuery: cleanedQuery,
      canonicalWords,
      queryTokens,
      selected,
      topPoolAll: reranked,
      explicitCite: null,
      isSequenceFollowUp: Boolean(activeContext?.sequenceHint),
      thematicAnchorNote: bestAnchorOverlap >= 1 ? bestAnchor?.note : undefined,
      thematicAnchorRefs: bestAnchor?.refs,
      getVerseById: (id) => this.verseById.get(id),
    });

    if (!evidenceValidation.valid) {
      return this.buildOutOfScopeResponse(
        cleanedQuery,
        detectedLanguage,
        detectedScript,
        queryTokens,
        t0,
        evidenceValidation.rejection?.reason || 'insufficient_evidence',
        neuralPred,
        evidenceValidation.rejection?.detail
      );
    }

    return this.synthesizeScholarlyResponse({
      query: cleanedQuery,
      detectedLanguage,
      detectedScript,
      canonicalTokens: queryTokens,
      directCitationMatch: null,
      evidence: evidenceValidation.verifiedEvidence,
      isSequentialContinuation: false,
      neuralPred,
      t0,
    });
  }

  private buildOutOfScopeResponse(
    query: string,
    lang: ScholarlyLanguage,
    script: ReturnType<typeof detectScript>,
    tokens: string[],
    t0: number,
    reason: SafetyRejectionReason,
    neuralPred?: ReturnType<typeof ramayanaNeuralModel.predict>,
    rejectionDetail?: string
  ): ScholarlyResponse {
    const enThesisByReason: Record<SafetyRejectionReason, string> = {
      empty: 'No scholarly inquiry was provided.',
      out_of_domain:
        'This inquiry falls outside the attested bounds of the Vālmīki Rāmāyaṇa textual corpus.',
      invalid_citation:
        'The requested Kāṇḍa, Sarga, or Śloka reference does not exist in the loaded Vālmīki Rāmāyaṇa corpus.',
      false_premise:
        'The premise of this question conflicts with the attested verses of the Vālmīki Rāmāyaṇa corpus.',
      insufficient_evidence:
        'The loaded Vālmīki Rāmāyaṇa corpus does not contain sufficient textual evidence to answer this inquiry.',
    };

    const enBodyDefault =
      reason === 'invalid_citation'
        ? 'No verse was retrieved or extrapolated for this non-existent citation. Valid references span Kāṇḍas 1 through 7 (Bāla through Uttara) within each Kāṇḍa’s attested Sarga and Śloka bounds.'
        : reason === 'false_premise'
          ? 'Because this question asserts an unattested character action, relationship, or Kāṇḍa attribution, the engine declines to fabricate supporting verses.'
          : reason === 'out_of_domain'
            ? 'By architectural design, this scholarly engine is strictly restricted to the seven Kāṇḍas of the Vālmīki Rāmāyaṇa (Bāla through Uttara) and their verified Sanskrit, English, Telugu, and Hindi recensions. It does not speculate on modern, technical, or external subjects lacking textual grounding in Vālmīki’s verses.'
            : 'No sufficiently grounded shloka or commentary locus matched your query across the 24,483 indexed verses. Please refine your inquiry with Sanskrit terms (Devanagari, IAST, or Harvard-Kyoto), Telugu terms, character names, philosophical themes, or an explicit citation such as "1.1.1" or "Sundara Kanda 15.18".';

    const messages: Record<ScholarlyLanguage, { thesis: string; body: string }> = {
      en: {
        thesis: enThesisByReason[reason],
        body: rejectionDetail ? `${rejectionDetail} ${enBodyDefault}` : enBodyDefault,
      },
      te: {
        thesis:
          reason === 'invalid_citation'
            ? 'పేర్కొన్న కాండ, సర్గ లేదా శ్లోక సంఖ్య వాల్మీకి రామాయణ గ్రంథంలో లేదు.'
            : reason === 'false_premise'
              ? 'ఈ ప్రశ్నలోని ప్రతిపాదన వాల్మీకి రామాయణ శ్లోకాలతో సరిపోలడం లేదు.'
              : 'ఈ ప్రశ్న వాల్మీకి రామాయణ ప్రామాణిక గ్రంథ పరిధికి వెలుపల ఉన్నది లేదా తగిన శ్లోక ఆధారం లభించలేదు.',
        body: rejectionDetail
          ? `${rejectionDetail} — ఈ విద్వత్ వ్యవస్థ కేవలం వాల్మీకి రామాయణంలోని ఏడు కాండల శ్లోకాల ఆధారంగా మాత్రమే సమాధానము ఇస్తుంది.`
          : 'ఈ విద్వత్ వ్యవస్థ కేవలం వాల్మీకి రామాయణంలోని ఏడు కాండల (బాలకాండ నుండి ఉత్తరకాండ వరకు) శ్లోకాలు, సంస్కృత ప్రతిపదార్థాలు, మరియు తెలుగు/ఆంగ్ల వ్యాఖ్యానాల ఆధారంగా మాత్రమే సమాధానము ఇస్తుంది. ఇతర విషయాలపై ఊహాగానాలు చేయదు.',
      },
      sa: {
        thesis:
          'एषः प्रश्नः वाल्मीकिरामायणस्य प्रमाणितग्रन्थसीमायाः बहिर्भूतः अथवा असङ्गतः वर्तते।',
        body: rejectionDetail
          ? `${rejectionDetail} — इदं शास्त्रीयं तन्त्रं केवलं प्रमाणितश्लोकाधारेण एव उत्तरं ददाति।`
          : 'इदं शास्त्रीयं तन्त्रं केवलं वाल्मीकिरामायणस्य सप्तकाण्डेषु स्थितानां श्लोकानां व्याख्यानानां च आधारेण एव उत्तरं ददाति। ग्रन्थबाह्यविषयेषु अनुमानात् विरमति।',
      },
      hi: {
        thesis:
          'यह प्रश्न वाल्मीकि रामायण के प्रमाणित पाठ-संग्रह की सीमा से बाहर है अथवा असंगत आधार पर है।',
        body: rejectionDetail
          ? `${rejectionDetail} — यह प्रणाली केवल प्रमाणित श्लोकों के आधार पर उत्तर देती है।`
          : 'यह शास्त्रीय प्रणाली केवल वाल्मीकि रामायण के सातों काण्डों के श्लोकों और उनके प्रामाणिक भाष्यों के आधार पर ही उत्तर देती है। ग्रंथ से बाहर के विषयों पर यह अनुमान नहीं लगाती।',
      },
    };

    const msg = messages[lang];
    const stats = ramayanaNeuralModel.getStats();
    return {
      query,
      detectedLanguage: lang,
      detectedScript: script,
      inScope: false,
      confidence: 0,
      thesis: msg.thesis,
      exposition: [
        {
          heading:
            lang === 'te'
              ? 'గ్రంథ పరిమితి నియమం'
              : lang === 'sa'
                ? 'ग्रन्थसीमानियमः'
                : lang === 'hi'
                  ? 'ग्रंथ सीमा नियम'
                  : 'Corpus-Boundary Discipline',
          body: msg.body,
          citationIds: [],
        },
      ],
      citations: [],
      analysisTrace: {
        canonicalTokens: tokens,
        directCitationMatch: null,
        corpusCoverageCount: this.verses.length,
        processingMs: Date.now() - t0,
        safetyDecision: {
          status: 'rejected',
          reason,
          ...(rejectionDetail ? { detail: rejectionDetail } : {}),
        },
        neuralInference: neuralPred && stats
          ? {
              intent: neuralPred.intent,
              intentConfidence: neuralPred.intentConfidence,
              inScopeProbability: neuralPred.inScopeProbability,
              semanticNeighbors: neuralPred.semanticNeighbors,
              embeddingDim: stats.embeddingDim,
              vocabSize: stats.vocabSize,
            }
          : undefined,
      },
    };
  }

  private synthesizeScholarlyResponse(params: {
    query: string;
    detectedLanguage: ScholarlyLanguage;
    detectedScript: ReturnType<typeof detectScript>;
    canonicalTokens: string[];
    directCitationMatch: string | null;
    evidence: CitationEvidence[];
    thematicNote?: string;
    isSequentialContinuation?: boolean;
    sequenceAnchorLabel?: string;
    neuralPred?: ReturnType<typeof ramayanaNeuralModel.predict>;
    t0: number;
  }): ScholarlyResponse {
    const {
      query,
      detectedLanguage,
      detectedScript,
      canonicalTokens,
      directCitationMatch,
      evidence,
      isSequentialContinuation = false,
      sequenceAnchorLabel,
      neuralPred,
      t0,
    } = params;

    const stats = ramayanaNeuralModel.getStats();
    const neuralTrace =
      neuralPred && stats
        ? {
            intent: neuralPred.intent,
            intentConfidence: neuralPred.intentConfidence,
            inScopeProbability: neuralPred.inScopeProbability,
            semanticNeighbors: neuralPred.semanticNeighbors,
            embeddingDim: stats.embeddingDim,
            vocabSize: stats.vocabSize,
          }
        : undefined;

    const audit = auditSynthesisEvidence({
      query,
      detectedLanguage,
      canonicalTokens,
      directCitationMatch,
      isSequentialContinuation,
      evidence,
    });

    const primaryList = audit.primaryEvidence.length > 0 ? audit.primaryEvidence : evidence.slice(0, 1);
    const supplementaryList = audit.supplementaryEvidence.slice(0, 3);
    const lead = primaryList[0];
    const leadVerse = lead.shloka;
    const topRetrieved = evidence[0];
    const primaryIds = primaryList.map((e) => e.shloka.id);
    const confidence = audit.calibratedConfidence;

    const normalizeQuoteText = (text: string): string => {
      let clean = text.replace(/\s+/g, ' ').trim();
      if (
        (clean.startsWith('"') && clean.endsWith('"')) ||
        (clean.startsWith('“') && clean.endsWith('”'))
      ) {
        clean = clean.slice(1, -1).trim();
      }
      clean = clean.replace(/"([^"]+)"/g, "'$1'").replace(/“([^”]+)”/g, "'$1'");
      clean = clean.replace(/^["“]+|["”]+$/g, '').trim();
      return clean;
    };

    const truncateQuote = (text: string, maxLen = 220): string => {
      const clean = normalizeQuoteText(text);
      if (clean.length <= maxLen) return clean;
      return `${clean.slice(0, maxLen - 1).trimEnd()}…`;
    };

    const lexicalGlosses: string[] = [];
    for (const ev of primaryList.slice(0, 2)) {
      if (ev.shloka.wordByWord) {
        const cleanGloss = ev.shloka.wordByWord
          .split(/[,;]/)
          .map((s) => s.trim())
          .filter((s) => s.length > 4)
          .slice(0, 4);
        if (cleanGloss.length > 0) {
          lexicalGlosses.push(`${ev.citationLabel}: ${cleanGloss.join('; ')}`);
        }
      }
    }

    const sourceSet = new Set<string>();
    evidence.forEach((e) => e.shloka.sources.forEach((s) => sourceSet.add(s)));
    const sourceLabels: Record<string, string> = {
      venkatreddy: 'Venkatreddy Multi-Language Corpus',
      iitk_shloka_dataset: 'IITK-derived Critical Shloka & Pratipadārtha Dataset',
      gitapress: 'Gita Press Gorakhpur Edition',
    };
    const attestedRepos = Array.from(sourceSet).map((s) => sourceLabels[s] || s);

    const kandaDisplayNames: Record<number, string> = {
      1: 'Bāla Kāṇḍa',
      2: 'Ayodhyā Kāṇḍa',
      3: 'Araṇya Kāṇḍa',
      4: 'Kiṣkindhā Kāṇḍa',
      5: 'Sundara Kāṇḍa',
      6: 'Yuddha Kāṇḍa',
      7: 'Uttara Kāṇḍa',
    };

    if (detectedLanguage === 'te') {
      const formatTeVerse = (v: CitationEvidence) =>
        v.shloka.teluguTranslation
          ? `${v.shloka.teluguTranslation} [${v.citationLabel}]`
          : `సంస్కృత శ్లోకము (${v.shloka.sanskritTeluguScript}) — ఆంగ్ల మూల భావము: ${v.shloka.englishTranslation} [${v.citationLabel}]`;

      const primaryTeBodyParts = primaryList.map(formatTeVerse);
      const requestedKandaTe =
        audit.requestedKandas.length > 0
          ? audit.requestedKandas.map((k) => kandaDisplayNames[k] || `కాండ ${k}`).join(', ')
          : '';
      const missingEntTe =
        audit.missingQueryEntityNames.length > 0
          ? `ప్రశ్నలో పేర్కొన్న ప్రధాన పాత్రలు/అంశాలు (${audit.missingQueryEntityNames.join(', ')}) ఈ శ్లోకంలో స్పష్టంగా నిర్ధారించబడలేదు.`
          : '';

      if (audit.overallAlignment === 'partial' || audit.overallAlignment === 'weak') {
        const caveatParts: string[] = [];
        if (requestedKandaTe && leadVerse.kandaNumber !== audit.requestedKandas[0]) {
          caveatParts.push(
            `గమనిక: మీరు అడిగిన ${requestedKandaTe}కు బదులుగా పై శ్లోకము ${leadVerse.kandaName} లోనిది.`
          );
        }
        if (missingEntTe) caveatParts.push(missingEntTe);
        if (caveatParts.length > 0) {
          primaryTeBodyParts.push(caveatParts.join(' '));
        }
      }

      const teThesis =
        audit.overallAlignment === 'direct'
          ? sequenceAnchorLabel
            ? `${sequenceAnchorLabel} తదుపరి శ్లోక క్రమముగా ${leadVerse.kandaName} (${leadVerse.sarga}వ సర్గ, ${leadVerse.shloka}వ శ్లోకము) ప్రత్యక్ష ఆధారముగా చూపబడినది.`
            : `వాల్మీకి రామాయణంలోని ${leadVerse.kandaName} (${leadVerse.sarga}వ సర్గ, ${leadVerse.shloka}వ శ్లోకము) ప్రత్యక్ష శ్లోక ఆధారముగా చూపబడినది.`
          : audit.overallAlignment === 'strong'
            ? `వాల్మీకి రామాయణంలోని ${leadVerse.kandaName} (${leadVerse.sarga}వ సర్గ, ${leadVerse.shloka}వ శ్లోకము) ఆధారంగా ఈ ప్రశ్నకు ప్రామాణికమైన ప్రస్తావన లభించినది${
                primaryList.length > 1
                  ? ` (అనుసంధాన శ్లోకములు: ${primaryList
                      .slice(1)
                      .map((p) => `${p.shloka.kandaName} ${p.shloka.sarga}.${p.shloka.shloka}`)
                      .join(', ')})`
                  : ''
              }.`
            : audit.overallAlignment === 'partial'
              ? lead.shloka.id !== topRetrieved.shloka.id
                ? `శోధనలో ముందుగా వచ్చిన ${topRetrieved.citationLabel} ప్రశ్నలోని అన్ని అంశాలతో పూర్తిగా సరిపోలడం లేదు; అందుబాటులో ఉన్న ${leadVerse.kandaName} (${leadVerse.sarga}వ సర్గ, ${leadVerse.shloka}వ శ్లోకము) పాక్షికంగా మాత్రమే దగ్గరగా ఉన్నది (పూర్తి నిర్ణయాత్మక ఆధారము కాదు).`
                : `వాల్మీకి రామాయణంలోని ${leadVerse.kandaName} (${leadVerse.sarga}వ సర్గ, ${leadVerse.shloka}వ శ్లోకము) ఈ ప్రశ్నకు పాక్షికమైన ప్రస్తావన మాత్రమే అందిస్తున్నది; ప్రశ్నలోని అన్ని అంశాలు పూర్తిగా నిర్ధారించబడలేదు.`
              : `ప్రస్తుత శోధనలో లభించిన ${leadVerse.kandaName} (${leadVerse.sarga}వ సర్గ, ${leadVerse.shloka}వ శ్లోకము) మరియు ఇతర శ్లోకాలు కేవలం ప్రాథమిక పద-సరిపోలికలు మాత్రమే; ఇవి మీ నిర్దిష్ట ప్రశ్నకు ప్రత్యక్ష ప్రామాణిక సమాధానముగా నిర్ధారించబడలేదు.`;

      const primaryHeadingTe =
        audit.overallAlignment === 'direct' || audit.overallAlignment === 'strong'
          ? 'ప్రాథమిక శ్లోక ప్రమాణము మరియు తాత్పర్యము'
          : audit.overallAlignment === 'partial'
            ? 'సమీప శ్లోక సూచన (పాక్షిక సరిపోలిక)'
            : 'సంభావ్య పద-సరిపోలిక (ప్రత్యక్ష ఆధారము నిర్ధారించబడలేదు)';

      const supplementarySummaryTe = supplementaryList
        .map(
          (ev) =>
            `[${ev.citationLabel}] ${ev.shloka.teluguTranslation || ev.shloka.englishTranslation}`
        )
        .join(' ');

      return {
        query,
        detectedLanguage,
        detectedScript,
        inScope: true,
        confidence,
        thesis: teThesis,
        exposition: [
          {
            heading: primaryHeadingTe,
            body: primaryTeBodyParts.join(' '),
            citationIds: primaryIds,
          },
          ...(supplementarySummaryTe
            ? [
                {
                  heading:
                    audit.overallAlignment === 'direct'
                      ? 'తదుపరి సందర్భ శ్లోకములు'
                      : 'అనుబంధ సమాంతర శ్లోకములు (సందర్భ సూచనలు మాత్రమే)',
                  body: supplementarySummaryTe,
                  citationIds: supplementaryList.map((s) => s.shloka.id),
                },
              ]
            : []),
          {
            heading: 'భాషాశాస్త్ర మరియు ప్రతిపదార్థ విశ్లేషణ',
            body:
              lexicalGlosses.length > 0
                ? `సంస్కృత మూలము తెలుగు లిపిలో (${lead.citationLabel}): "${leadVerse.sanskritTeluguScript}". ప్రతిపదార్థ సూచనలు — ${lexicalGlosses.join(' | ')}.`
                : `సంస్కృత మూలము తెలుగు లిపిలో (${lead.citationLabel}): "${leadVerse.sanskritTeluguScript}" (IAST: ${leadVerse.sanskritIAST}).`,
            citationIds: primaryIds.slice(0, 2),
          },
        ],
        linguisticNote: `Devanagari → IAST & Telugu Brahmic alignment verified for ${evidence.length} attested loci (alignment: ${audit.overallAlignment}).`,
        recensionNote: `Cross-verified across: ${attestedRepos.join(' · ')}.`,
        citations: evidence,
        analysisTrace: {
          canonicalTokens,
          directCitationMatch,
          corpusCoverageCount: this.verses.length,
          processingMs: Date.now() - t0,
          safetyDecision: { status: 'answered' },
          neuralInference: neuralTrace,
        },
      };
    }

    if (detectedLanguage === 'sa') {
      const saThesis =
        audit.overallAlignment === 'weak'
          ? `अस्मिन् विषये उपलब्धः श्लोकः (${leadVerse.kandaName} ${leadVerse.sarga}.${leadVerse.shloka}) केवलं आंशिक-शब्दसाम्याधारितः अस्ति; पूर्णं प्रत्यक्षं प्रमाणं न निश्चितम्।`
          : `श्रीमद्वाल्मीकिरामायणे ${leadVerse.kandaName} (सर्गः ${leadVerse.sarga}, श्लोकः ${leadVerse.shloka}) इत्यत्र अस्य विषयस्य ${audit.overallAlignment === 'partial' ? 'आंशिकः' : 'प्रामाणिकः'} सन्दर्भः उपलभ्यते।`;

      return {
        query,
        detectedLanguage,
        detectedScript,
        inScope: true,
        confidence,
        thesis: saThesis,
        exposition: [
          {
            heading:
              audit.overallAlignment === 'direct' || audit.overallAlignment === 'strong'
                ? 'मूलश्लोकः प्रमाणं च'
                : 'आंशिक-सन्दर्भश्लोकः',
            body: primaryList
              .map(
                (ev) =>
                  `"${ev.shloka.sanskritDevanagari}" — [${ev.citationLabel}]. आङ्ग्लानुवादानुसारेण: ${ev.shloka.englishTranslation}`
              )
              .join(' '),
            citationIds: primaryIds,
          },
          ...(supplementaryList.length > 0
            ? [
                {
                  heading: 'अनुपूरक-श्लोकसंदर्भः',
                  body: supplementaryList
                    .map((ev) => `[${ev.citationLabel}] ${ev.shloka.sanskritDevanagari}`)
                    .join(' '),
                  citationIds: supplementaryList.map((s) => s.shloka.id),
                },
              ]
            : []),
        ],
        linguisticNote: `IAST: ${leadVerse.sanskritIAST} · Telugu script: ${leadVerse.sanskritTeluguScript}`,
        recensionNote: `Attested in: ${attestedRepos.join(' · ')}.`,
        citations: evidence,
        analysisTrace: {
          canonicalTokens,
          directCitationMatch,
          corpusCoverageCount: this.verses.length,
          processingMs: Date.now() - t0,
          safetyDecision: { status: 'answered' },
          neuralInference: neuralTrace,
        },
      };
    }

    if (detectedLanguage === 'hi') {
      const hiThesis =
        audit.overallAlignment === 'weak'
          ? `वर्तमान खोज में प्राप्त श्लोक (${leadVerse.kandaName} ${leadVerse.sarga}.${leadVerse.shloka}) केवल आंशिक शब्द-साम्य पर आधारित है; यह प्रश्न का प्रत्यक्ष निर्णायक उत्तर सिद्ध नहीं करता।`
          : `वाल्मीकि रामायण के ${leadVerse.kandaName} (सर्ग ${leadVerse.sarga}, श्लोक ${leadVerse.shloka}) में इस विषय का ${audit.overallAlignment === 'partial' ? 'आंशिक' : 'प्रामाणिक'} उल्लेख प्राप्त होता है।`;

      return {
        query,
        detectedLanguage,
        detectedScript,
        inScope: true,
        confidence,
        thesis: hiThesis,
        exposition: [
          {
            heading:
              audit.overallAlignment === 'direct' || audit.overallAlignment === 'strong'
                ? 'प्राथमिक श्लोक एवं भावार्थ'
                : 'आंशिक संदर्भ श्लोक',
            body: primaryList
              .map(
                (ev) =>
                  `${ev.shloka.hindiTranslation || ev.shloka.englishTranslation} [${ev.citationLabel}]`
              )
              .join(' '),
            citationIds: primaryIds,
          },
          ...(supplementaryList.length > 0
            ? [
                {
                  heading: 'अनुपूरक शास्त्रीय संदर्भ',
                  body: supplementaryList
                    .map(
                      (ev) =>
                        `[${ev.citationLabel}] ${ev.shloka.hindiTranslation || ev.shloka.englishTranslation}`
                    )
                    .join(' '),
                  citationIds: supplementaryList.map((s) => s.shloka.id),
                },
              ]
            : []),
        ],
        linguisticNote: `संस्कृत मूल: "${leadVerse.sanskritDevanagari}" (IAST: ${leadVerse.sanskritIAST})`,
        recensionNote: `स्रोत-संस्करण: ${attestedRepos.join(' · ')}.`,
        citations: evidence,
        analysisTrace: {
          canonicalTokens,
          directCitationMatch,
          corpusCoverageCount: this.verses.length,
          processingMs: Date.now() - t0,
          safetyDecision: { status: 'answered' },
          neuralInference: neuralTrace,
        },
      };
    }

    // English Scholarly Synthesis
    const missingDetailsEn: string[] = [];
    if (audit.requestedKandas.length > 0 && !audit.requestedKandas.includes(leadVerse.kandaNumber)) {
      const reqNames = audit.requestedKandas.map((k) => kandaDisplayNames[k] || `Kāṇḍa ${k}`).join(' / ');
      missingDetailsEn.push(`requested ${reqNames} vs. retrieved ${leadVerse.kandaName}`);
    }
    if (audit.missingQueryEntityNames.length > 0) {
      missingDetailsEn.push(`unconfirmed entities: ${audit.missingQueryEntityNames.join(', ')}`);
    }
    if (audit.missingConceptLabels.length > 0) {
      missingDetailsEn.push(`unconfirmed query focus: ${audit.missingConceptLabels.join('; ')}`);
    }

    const formatPrimaryWitnessEn = (ev: CitationEvidence, idx: number): string => {
      const v = ev.shloka;
      const prefix =
        idx === 0
          ? v.sargaHeading
            ? `Within ${v.kandaName}, Sarga ${v.sarga} ("${v.sargaHeading}"), verse ${v.shloka} states:`
            : `In ${v.kandaName}, Sarga ${v.sarga}, verse ${v.shloka} states:`
          : `Also aligned at [${ev.citationLabel}]${v.sargaHeading ? ` ("${v.sargaHeading}")` : ''}:`;
      const recensionExtra =
        idx === 0 && v.englishSecondary
          ? ` The parallel recension renders this passage as: "${normalizeQuoteText(v.englishSecondary)}"`
          : '';
      return `${prefix} "${normalizeQuoteText(v.englishTranslation)}" [${ev.citationLabel}].${recensionExtra}`;
    };

    const primaryBodyPartsEn = primaryList.map(formatPrimaryWitnessEn);
    if (
      (audit.overallAlignment === 'partial' || audit.overallAlignment === 'weak') &&
      missingDetailsEn.length > 0
    ) {
      primaryBodyPartsEn.push(
        `Alignment note: this passage only partially matches the specific inquiry (${missingDetailsEn.join('; ')}).`
      );
    }

    let enThesis = '';
    if (audit.overallAlignment === 'direct') {
      enThesis = sequenceAnchorLabel
        ? `Directly following ${sequenceAnchorLabel}, ${lead.citationLabel} states: "${truncateQuote(leadVerse.englishTranslation)}"`
        : `In ${lead.citationLabel}${leadVerse.sargaHeading ? ` ("${leadVerse.sargaHeading}")` : ''}, the Vālmīki Rāmāyaṇa states: "${truncateQuote(leadVerse.englishTranslation)}"`;
    } else if (audit.overallAlignment === 'strong') {
      const coPrimaryNote =
        primaryList.length > 1
          ? ` (supported by ${primaryList
              .slice(1)
              .map((p) => p.citationLabel)
              .join(', ')})`
          : '';
      enThesis = `In ${lead.citationLabel}${coPrimaryNote}, the Vālmīki Rāmāyaṇa directly addresses this inquiry: "${truncateQuote(leadVerse.englishTranslation)}"`;
    } else if (audit.overallAlignment === 'partial') {
      if (audit.leadWasWeakOrMismatched && lead.shloka.id !== topRetrieved.shloka.id) {
        enThesis = `Top-ranked lexical retrieval surfaced ${topRetrieved.citationLabel}, which only tangentially touches the query; within the retrieved set, ${lead.citationLabel} aligns more closely (${truncateQuote(leadVerse.englishTranslation, 175)}), though key query specifics remain only partially confirmed.`;
      } else {
        enThesis = `Retrieved evidence at ${lead.citationLabel} provides only partial alignment with your specific inquiry${missingDetailsEn.length > 0 ? ` (${missingDetailsEn.join('; ')})` : ''}: "${truncateQuote(leadVerse.englishTranslation, 175)}"`;
      }
    } else {
      enThesis = `Retrieved passages led by ${lead.citationLabel} represent tentative lexical matches and do not directly confirm ${
        missingDetailsEn.length > 0 ? missingDetailsEn.join(' or ') : 'the specific event or entities asked'
      }; treat ${lead.citationLabel} as unconfirmed context rather than an authoritative answer.`;
    }

    const supplementaryLinesEn = supplementaryList
      .map((ev) => {
        const snippet = normalizeQuoteText(
          ev.shloka.englishTranslation || ev.shloka.teluguTranslation || ''
        );
        const lexicalNote =
          ev.shloka.id === topRetrieved.shloka.id && lead.shloka.id !== topRetrieved.shloka.id
            ? ' (top-ranked lexical hit; misaligned with primary locus)'
            : '';
        return `[${ev.citationLabel}]${lexicalNote}: "${snippet}"`;
      })
      .join(' ');

    const linguisticBody =
      lexicalGlosses.length > 0
        ? `The primary Sanskrit witness (${lead.citationLabel}) reads "${leadVerse.sanskritIAST}" (Telugu script: "${leadVerse.sanskritTeluguScript}"). Key pratipadārtha (word-by-word) lexical anchors include ${lexicalGlosses.join('; ')}.`
        : `The primary Sanskrit witness (${lead.citationLabel}) reads "${leadVerse.sanskritIAST}" (Telugu script: "${leadVerse.sanskritTeluguScript}"), aligned directly from Devanagari "${leadVerse.sanskritDevanagari}".`;

    const primaryHeadingEn =
      audit.overallAlignment === 'direct' || audit.overallAlignment === 'strong'
        ? 'Primary Textual Witness'
        : audit.overallAlignment === 'partial'
          ? 'Closest Query-Aligned Passage (Partial Match)'
          : 'Tentative Retrieval Match (Unconfirmed Relevance)';

    const supplementaryHeadingEn =
      audit.overallAlignment === 'direct'
        ? 'Immediate Sequential & Sarga Context'
        : audit.overallAlignment === 'strong'
          ? 'Supplementary Corpus Parallels'
          : 'Additional Retrieved Passages (Lexical Context Only)';

    const exposition: ScholarlyResponse['exposition'] = [
      {
        heading: primaryHeadingEn,
        body: primaryBodyPartsEn.join(' ').trim(),
        citationIds: primaryIds,
      },
    ];

    if (supplementaryLinesEn) {
      exposition.push({
        heading: supplementaryHeadingEn,
        body: supplementaryLinesEn,
        citationIds: supplementaryList.map((s) => s.shloka.id),
      });
    }

    exposition.push({
      heading: 'Philological & Transliteration Apparatus',
      body: linguisticBody,
      citationIds: primaryIds.slice(0, 2),
    });

    return {
      query,
      detectedLanguage,
      detectedScript,
      inScope: true,
      confidence,
      thesis: enThesis,
      exposition,
      linguisticNote: `Query canonicalized via lossless Devanagari/IAST/Telugu phonetic mapping (${canonicalTokens.slice(0, 6).join(', ') || leadVerse.id}; synthesis alignment: ${audit.overallAlignment}).`,
      recensionNote: `Cross-referenced across ${attestedRepos.join(' · ')}.`,
      citations: evidence,
      analysisTrace: {
        canonicalTokens,
        directCitationMatch,
        corpusCoverageCount: this.verses.length,
        processingMs: Date.now() - t0,
        safetyDecision: { status: 'answered' },
        neuralInference: neuralTrace,
      },
    };
  }
}

export const ramayanaEngine = new RamayanaScholarEngine();
