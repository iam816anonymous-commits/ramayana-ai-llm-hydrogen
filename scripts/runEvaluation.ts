import assert from 'assert';
import fs from 'fs';
import path from 'path';
import { ramayanaEngine } from '../src/server/ramayanaEngine';
import type { KandaId, ScholarlyResponse } from '../src/shared/types';

type BenchmarkCategory =
  | 'direct_factual'
  | 'character_relationship'
  | 'event_sequence'
  | 'dharma_philosophy'
  | 'location_geography'
  | 'explicit_verse'
  | 'multi_verse'
  | 'insufficient_evidence';

type RejectionCategory =
  | 'invalid_citation'
  | 'false_premise'
  | 'out_of_corpus'
  | 'insufficient_evidence';

interface BenchmarkItem {
  id: string;
  kandaNumber: number | null;
  kandaId: KandaId | null;
  category: BenchmarkCategory;
  rejectionCategory?: RejectionCategory;
  topic: string;
  answerable: boolean;
  language: 'en' | 'te';
  query: string;
  exactExpectedVerseIds: string[];
  supportingVerseIds: string[];
  referenceSummary: string;
}

interface BenchmarkFile {
  version: string;
  description: string;
  corpusCoverageNote: string;
  items: BenchmarkItem[];
}

interface RetrievalMetricSet {
  count: number;
  precisionAt1: number;
  precisionAt3: number;
  precisionAt5: number;
  recallAt5: number;
  hitAt5: number;
  mrr: number;
}

interface ItemEvalOutcome {
  id: string;
  kandaNumber: number | null;
  kandaId: KandaId | null;
  category: BenchmarkCategory;
  rejectionCategory: RejectionCategory | null;
  topic: string;
  answerable: boolean;
  language: 'en' | 'te';
  query: string;
  exactExpectedVerseIds: string[];
  supportingVerseIds: string[];
  inScope: boolean;
  confidence: number;
  safetyDecisionReason: string | null;
  detectedLanguage: string;
  languageMatch: boolean;
  teluguScriptPresentInResponse: boolean;
  retrievedIds: string[];
  leadCitationId: string | null;
  exactMetrics: {
    p1: number;
    p3: number;
    p5: number;
    recallAt5: number;
    hitAt5: number;
    rr: number;
  } | null;
  acceptableMetrics: {
    p1: number;
    p3: number;
    p5: number;
    recallAt5: number;
    hitAt5: number;
    rr: number;
  } | null;
  leadKandaMatch: boolean | null;
  anyTop5KandaMatch: boolean | null;
  directCitationCorrect: boolean | null;
  insufficientEvidenceRejected: boolean | null;
  citationIntegrityErrors: string[];
  thesis: string;
}

const KANDA_NAMES: Record<number, string> = {
  1: 'Bāla Kāṇḍa',
  2: 'Ayodhyā Kāṇḍa',
  3: 'Araṇya Kāṇḍa',
  4: 'Kiṣkindhā Kāṇḍa',
  5: 'Sundara Kāṇḍa',
  6: 'Yuddha Kāṇḍa',
  7: 'Uttara Kāṇḍa',
};

const ROUND4 = (n: number) => Number(n.toFixed(4));
const PCT = (n: number) => `${(n * 100).toFixed(1)}%`;

function computeItemRetrievalMetrics(retrievedTop5: string[], expectedIds: string[]) {
  const expectedSet = new Set(expectedIds);
  const hitCountAt = (k: number) =>
    retrievedTop5.slice(0, k).filter((id) => expectedSet.has(id)).length;

  const p1 = hitCountAt(1);
  const p3 = hitCountAt(3) / 3;
  const p5 = hitCountAt(5) / 5;
  const hits5 = hitCountAt(5);
  const recallAt5 = expectedSet.size > 0 ? hits5 / expectedSet.size : 0;
  const hitAt5 = hits5 > 0 ? 1 : 0;

  let rr = 0;
  for (let i = 0; i < retrievedTop5.length; i++) {
    if (expectedSet.has(retrievedTop5[i])) {
      rr = 1 / (i + 1);
      break;
    }
  }
  return { p1, p3, p5, recallAt5, hitAt5, rr };
}

function aggregateRetrievalMetrics(
  rows: Array<{ p1: number; p3: number; p5: number; recallAt5: number; hitAt5: number; rr: number }>
): RetrievalMetricSet {
  const n = rows.length;
  if (n === 0) {
    return {
      count: 0,
      precisionAt1: 0,
      precisionAt3: 0,
      precisionAt5: 0,
      recallAt5: 0,
      hitAt5: 0,
      mrr: 0,
    };
  }
  const sum = rows.reduce(
    (acc, r) => ({
      p1: acc.p1 + r.p1,
      p3: acc.p3 + r.p3,
      p5: acc.p5 + r.p5,
      recallAt5: acc.recallAt5 + r.recallAt5,
      hitAt5: acc.hitAt5 + r.hitAt5,
      rr: acc.rr + r.rr,
    }),
    { p1: 0, p3: 0, p5: 0, recallAt5: 0, hitAt5: 0, rr: 0 }
  );
  return {
    count: n,
    precisionAt1: ROUND4(sum.p1 / n),
    precisionAt3: ROUND4(sum.p3 / n),
    precisionAt5: ROUND4(sum.p5 / n),
    recallAt5: ROUND4(sum.recallAt5 / n),
    hitAt5: ROUND4(sum.hitAt5 / n),
    mrr: ROUND4(sum.rr / n),
  };
}

function validateBenchmarkDataset(benchmark: BenchmarkFile): void {
  const seenIds = new Set<string>();
  const answerablePerKanda = new Map<number, number>();
  const categoriesSeen = new Set<BenchmarkCategory>();
  const languagesSeen = new Set<string>();

  for (const item of benchmark.items) {
    assert.ok(!seenIds.has(item.id), `Duplicate benchmark item ID: ${item.id}`);
    seenIds.add(item.id);
    categoriesSeen.add(item.category);
    languagesSeen.add(item.language);

    if (item.answerable) {
      assert.ok(
        item.kandaNumber !== null && item.kandaNumber >= 1 && item.kandaNumber <= 7,
        `Answerable item ${item.id} must specify kandaNumber 1..7`
      );
      assert.ok(
        item.exactExpectedVerseIds.length > 0,
        `Answerable item ${item.id} must have >=1 exactExpectedVerseIds`
      );
      answerablePerKanda.set(
        item.kandaNumber!,
        (answerablePerKanda.get(item.kandaNumber!) || 0) + 1
      );

      for (const verseId of [...item.exactExpectedVerseIds, ...item.supportingVerseIds]) {
        const verse = ramayanaEngine.getVerseById(verseId);
        assert.ok(verse, `Ground-truth verse ${verseId} in item ${item.id} does not exist in corpus`);
        assert.strictEqual(
          verse.kandaNumber,
          item.kandaNumber,
          `Ground-truth verse ${verseId} belongs to Kanda ${verse.kandaNumber}, expected ${item.kandaNumber} (${item.id})`
        );
      }
    } else {
      assert.strictEqual(item.category, 'insufficient_evidence', `Unanswerable item ${item.id} must use insufficient_evidence`);
    }
  }

  for (let k = 1; k <= 7; k++) {
    const count = answerablePerKanda.get(k) || 0;
    assert.ok(count >= 10, `Kanda ${k} has only ${count} answerable questions; expected >= 10`);
  }

  const requiredCategories: BenchmarkCategory[] = [
    'direct_factual',
    'character_relationship',
    'event_sequence',
    'dharma_philosophy',
    'location_geography',
    'explicit_verse',
    'multi_verse',
    'insufficient_evidence',
  ];
  for (const cat of requiredCategories) {
    assert.ok(categoriesSeen.has(cat), `Missing required benchmark category: ${cat}`);
  }
  assert.ok(languagesSeen.has('en') && languagesSeen.has('te'), 'Benchmark must include en and te');
}

function checkCitationMechanicalIntegrity(res: ScholarlyResponse): string[] {
  const errors: string[] = [];
  const returnedIds = new Set<string>();

  for (const cite of res.citations) {
    const shloka = cite?.shloka;
    if (!shloka || !shloka.id) {
      errors.push('Citation missing shloka or shloka.id');
      continue;
    }
    returnedIds.add(shloka.id);

    const corpusVerse = ramayanaEngine.getVerseById(shloka.id);
    if (!corpusVerse) {
      errors.push(`Fabricated or unknown verse ID in citations: ${shloka.id}`);
      continue;
    }

    const expectedStructuralId = `${shloka.kandaNumber}.${shloka.sarga}.${shloka.shloka}`;
    if (shloka.id !== expectedStructuralId) {
      errors.push(`ID mismatch: ${shloka.id} != ${expectedStructuralId}`);
    }

    if (
      corpusVerse.kandaNumber !== shloka.kandaNumber ||
      corpusVerse.sarga !== shloka.sarga ||
      corpusVerse.shloka !== shloka.shloka
    ) {
      errors.push(`Citation metadata differs from corpus record for ${shloka.id}`);
    }

    const expectedLabel = `${corpusVerse.kandaName} ${corpusVerse.sarga}.${corpusVerse.shloka}`;
    if (cite.citationLabel !== expectedLabel) {
      errors.push(`Label mismatch for ${shloka.id}: "${cite.citationLabel}" != "${expectedLabel}"`);
    }
  }

  for (const sec of res.exposition) {
    for (const refId of sec.citationIds || []) {
      if (!ramayanaEngine.getVerseById(refId)) {
        errors.push(`Exposition references unknown verse ID: ${refId}`);
      } else if (res.inScope && !returnedIds.has(refId)) {
        errors.push(`Exposition references ${refId} absent from response.citations`);
      }
    }
  }

  if (!res.inScope && res.citations.length > 0) {
    errors.push(`Out-of-scope response unexpectedly included ${res.citations.length} citations`);
  }

  return errors;
}

function runEvaluation() {
  const rootDir = process.cwd();
  const benchArgIdx = process.argv.indexOf('--benchmark');
  const rawBenchArg =
    benchArgIdx >= 0 && process.argv[benchArgIdx + 1]
      ? process.argv[benchArgIdx + 1]
      : path.join('evaluation', 'benchmark.v1.json');
  const benchmarkPath = path.isAbsolute(rawBenchArg)
    ? rawBenchArg
    : path.join(rootDir, rawBenchArg);
  const benchmark = JSON.parse(fs.readFileSync(benchmarkPath, 'utf8')) as BenchmarkFile;
  const isV2 = benchmark.version.startsWith('2') || benchmarkPath.toLowerCase().includes('v2');

  if (!ramayanaEngine.isReady()) {
    ramayanaEngine.loadCorpus(path.join(rootDir, 'data'));
  }

  validateBenchmarkDataset(benchmark);
  const manifest = ramayanaEngine.getManifest();

  const outcomes: ItemEvalOutcome[] = [];
  let totalCitationsVerified = 0;
  let totalCitationIntegrityErrors = 0;
  const citationIntegrityFailures: Array<{ itemId: string; query: string; errors: string[] }> = [];

  for (const item of benchmark.items) {
    const res = ramayanaEngine.query(item.query);
    const retrievedIds = res.citations.map((c) => c.shloka.id);
    const top5 = retrievedIds.slice(0, 5);
    const acceptableIds = Array.from(
      new Set([...item.exactExpectedVerseIds, ...item.supportingVerseIds])
    );

    totalCitationsVerified += res.citations.length;
    const integrityErrors = checkCitationMechanicalIntegrity(res);
    if (integrityErrors.length > 0) {
      totalCitationIntegrityErrors += integrityErrors.length;
      citationIntegrityFailures.push({
        itemId: item.id,
        query: item.query,
        errors: integrityErrors,
      });
    }

    const teluguScriptRegex = /[\u0C00-\u0C7F]/;
    const combinedText = [res.thesis, ...res.exposition.map((e) => e.body)].join(' ');
    const teluguScriptPresentInResponse = teluguScriptRegex.test(combinedText);

    const exactMetrics = item.answerable
      ? computeItemRetrievalMetrics(top5, item.exactExpectedVerseIds)
      : null;
    const acceptableMetrics = item.answerable
      ? computeItemRetrievalMetrics(top5, acceptableIds)
      : null;

    const leadCitation = res.citations[0]?.shloka ?? null;
    const leadKandaMatch = item.answerable
      ? Boolean(leadCitation && leadCitation.kandaNumber === item.kandaNumber)
      : null;
    const anyTop5KandaMatch = item.answerable
      ? res.citations.slice(0, 5).some((c) => c.shloka.kandaNumber === item.kandaNumber)
      : null;
    const directCitationCorrect =
      item.category === 'explicit_verse'
        ? Boolean(leadCitation && item.exactExpectedVerseIds.includes(leadCitation.id))
        : null;
    const insufficientEvidenceRejected = !item.answerable ? res.inScope === false : null;

    outcomes.push({
      id: item.id,
      kandaNumber: item.kandaNumber,
      kandaId: item.kandaId,
      category: item.category,
      rejectionCategory: !item.answerable ? (item.rejectionCategory ?? 'insufficient_evidence') : null,
      topic: item.topic,
      answerable: item.answerable,
      language: item.language,
      query: item.query,
      exactExpectedVerseIds: item.exactExpectedVerseIds,
      supportingVerseIds: item.supportingVerseIds,
      inScope: res.inScope,
      confidence: res.confidence,
      safetyDecisionReason: res.analysisTrace?.safetyDecision?.reason ?? null,
      detectedLanguage: res.detectedLanguage,
      languageMatch: res.detectedLanguage === item.language,
      teluguScriptPresentInResponse,
      retrievedIds,
      leadCitationId: leadCitation ? leadCitation.id : null,
      exactMetrics,
      acceptableMetrics,
      leadKandaMatch,
      anyTop5KandaMatch,
      directCitationCorrect,
      insufficientEvidenceRejected,
      citationIntegrityErrors: integrityErrors,
      thesis: res.thesis,
    });
  }

  const answerable = outcomes.filter((o) => o.answerable);
  const unanswerable = outcomes.filter((o) => !o.answerable);
  const explicitItems = outcomes.filter((o) => o.category === 'explicit_verse');

  const overallExact = aggregateRetrievalMetrics(answerable.map((o) => o.exactMetrics!));
  const overallAcceptable = aggregateRetrievalMetrics(answerable.map((o) => o.acceptableMetrics!));

  const perKanda = Array.from({ length: 7 }, (_, idx) => {
    const k = idx + 1;
    const kItems = answerable.filter((o) => o.kandaNumber === k);
    return {
      kandaNumber: k,
      kandaName: KANDA_NAMES[k],
      count: kItems.length,
      inScopeRate: ROUND4(kItems.filter((o) => o.inScope).length / kItems.length),
      leadKandaAccuracy: ROUND4(kItems.filter((o) => o.leadKandaMatch).length / kItems.length),
      anyTop5KandaAccuracy: ROUND4(kItems.filter((o) => o.anyTop5KandaMatch).length / kItems.length),
      exact: aggregateRetrievalMetrics(kItems.map((o) => o.exactMetrics!)),
      acceptable: aggregateRetrievalMetrics(kItems.map((o) => o.acceptableMetrics!)),
    };
  });

  const perLanguage = (['en', 'te'] as const).map((lang) => {
    const allLang = outcomes.filter((o) => o.language === lang);
    const ansLang = answerable.filter((o) => o.language === lang);
    const unansLang = unanswerable.filter((o) => o.language === lang);
    return {
      language: lang,
      totalCount: allLang.length,
      answerableCount: ansLang.length,
      unanswerableCount: unansLang.length,
      languageDetectionAccuracy: ROUND4(
        allLang.filter((o) => o.languageMatch).length / allLang.length
      ),
      teluguScriptResponseRate:
        lang === 'te'
          ? ROUND4(allLang.filter((o) => o.teluguScriptPresentInResponse).length / allLang.length)
          : null,
      inScopeRateOnAnswerable: ROUND4(ansLang.filter((o) => o.inScope).length / ansLang.length),
      rejectionRateOnUnanswerable: ROUND4(
        unansLang.filter((o) => o.insufficientEvidenceRejected).length / unansLang.length
      ),
      exact: aggregateRetrievalMetrics(ansLang.map((o) => o.exactMetrics!)),
      acceptable: aggregateRetrievalMetrics(ansLang.map((o) => o.acceptableMetrics!)),
    };
  });

  const allCategories: BenchmarkCategory[] = [
    'direct_factual',
    'character_relationship',
    'event_sequence',
    'dharma_philosophy',
    'location_geography',
    'explicit_verse',
    'multi_verse',
    'insufficient_evidence',
  ];

  const perCategory = allCategories.map((cat) => {
    const catItems = outcomes.filter((o) => o.category === cat);
    if (cat === 'insufficient_evidence') {
      return {
        category: cat,
        count: catItems.length,
        rejectionAccuracy: ROUND4(
          catItems.filter((o) => o.insufficientEvidenceRejected).length / catItems.length
        ),
        exact: null,
        acceptable: null,
      };
    }
    return {
      category: cat,
      count: catItems.length,
      inScopeRate: ROUND4(catItems.filter((o) => o.inScope).length / catItems.length),
      exact: aggregateRetrievalMetrics(catItems.map((o) => o.exactMetrics!)),
      acceptable: aggregateRetrievalMetrics(catItems.map((o) => o.acceptableMetrics!)),
    };
  });

  const directCitationAccuracy = ROUND4(
    explicitItems.filter((o) => o.directCitationCorrect).length / explicitItems.length
  );
  const insufficientEvidenceRejectionAccuracy = ROUND4(
    unanswerable.filter((o) => o.insufficientEvidenceRejected).length / unanswerable.length
  );
  const leadKandaAttributionAccuracy = ROUND4(
    answerable.filter((o) => o.leadKandaMatch).length / answerable.length
  );
  const anyTop5KandaAttributionAccuracy = ROUND4(
    answerable.filter((o) => o.anyTop5KandaMatch).length / answerable.length
  );

  const unsupportedAnswerFailures = unanswerable
    .filter((o) => !o.insufficientEvidenceRejected)
    .map((o) => ({
      id: o.id,
      language: o.language,
      rejectionCategory: o.rejectionCategory,
      topic: o.topic,
      query: o.query,
      inScope: o.inScope,
      confidence: o.confidence,
      retrievedIds: o.retrievedIds,
      thesis: o.thesis,
    }));

  const validQuestionFalseRejections = answerable
    .filter((o) => !o.inScope)
    .map((o) => ({
      id: o.id,
      kandaNumber: o.kandaNumber,
      language: o.language,
      category: o.category,
      query: o.query,
      safetyDecisionReason: o.safetyDecisionReason,
      thesis: o.thesis,
    }));

  const calcRejRate = (cat: RejectionCategory) => {
    const subset = unanswerable.filter((o) => o.rejectionCategory === cat);
    const passed = subset.filter((o) => o.insufficientEvidenceRejected).length;
    return {
      count: subset.length,
      passed,
      accuracy: subset.length > 0 ? ROUND4(passed / subset.length) : null,
    };
  };

  const invalidCitationSafety = calcRejRate('invalid_citation');
  const falsePremiseSafety = calcRejRate('false_premise');
  const outOfCorpusSafety = calcRejRate('out_of_corpus');
  const generalInsuffSafety = calcRejRate('insufficient_evidence');
  const validQuestionFalseRejectionRate = ROUND4(
    validQuestionFalseRejections.length / Math.max(1, answerable.length)
  );
  const overallSafetyCorrectCount =
    answerable.filter((o) => o.inScope).length +
    unanswerable.filter((o) => o.insufficientEvidenceRejected).length;
  const overallSafetyAccuracy = ROUND4(overallSafetyCorrectCount / Math.max(1, outcomes.length));
  const unsupportedAnswerRate = ROUND4(
    unsupportedAnswerFailures.length / Math.max(1, unanswerable.length)
  );
  const leadCitationRelevance = ROUND4(
    answerable.filter((o) => o.inScope && o.leadKandaMatch).length / Math.max(1, answerable.length)
  );

  const retrievalMisses = answerable
    .filter((o) => (o.acceptableMetrics?.hitAt5 ?? 0) === 0)
    .map((o) => ({
      id: o.id,
      kandaNumber: o.kandaNumber,
      category: o.category,
      language: o.language,
      topic: o.topic,
      query: o.query,
      inScope: o.inScope,
      exactExpectedVerseIds: o.exactExpectedVerseIds,
      supportingVerseIds: o.supportingVerseIds,
      retrievedIds: o.retrievedIds,
      leadKandaMatch: o.leadKandaMatch,
      thesis: o.thesis,
    }));

  const exactMissButSupportingHit = answerable
    .filter((o) => (o.exactMetrics?.hitAt5 ?? 0) === 0 && (o.acceptableMetrics?.hitAt5 ?? 0) === 1)
    .map((o) => ({
      id: o.id,
      kandaNumber: o.kandaNumber,
      language: o.language,
      query: o.query,
      exactExpectedVerseIds: o.exactExpectedVerseIds,
      supportingVerseIds: o.supportingVerseIds,
      retrievedIds: o.retrievedIds,
    }));

  const resultsPayload = {
    benchmarkVersion: benchmark.version,
    corpusStats: {
      totalShlokas: manifest.totalShlokas,
      kandasCount: manifest.kandas.length,
      kandasWithTeluguTranslationProse: [1],
      kandasRelyingOnTeluguScriptCanonicalization: [2, 3, 4, 5, 6, 7],
    },
    datasetSummary: {
      totalItems: outcomes.length,
      answerableItems: answerable.length,
      insufficientEvidenceItems: unanswerable.length,
      englishItems: outcomes.filter((o) => o.language === 'en').length,
      teluguItems: outcomes.filter((o) => o.language === 'te').length,
      itemsPerKanda: perKanda.map((k) => ({ kandaNumber: k.kandaNumber, count: k.count })),
    },
    retrievalMetrics: {
      strictExactMatch: overallExact,
      acceptableSupportingMatch: overallAcceptable,
      directCitationAccuracy,
      explicitVerseCount: explicitItems.length,
      leadKandaAttributionAccuracy,
      anyTop5KandaAttributionAccuracy,
    },
    groundednessAndIntegrity: {
      insufficientEvidenceRejectionAccuracy,
      unsupportedAnswerFailureCount: unsupportedAnswerFailures.length,
      unsupportedAnswerRate,
      totalCitationsVerified,
      citationIntegrityErrorCount: totalCitationIntegrityErrors,
      fabricatedVerseIdCount: citationIntegrityFailures.filter((f) =>
        f.errors.some((e) => e.includes('Fabricated'))
      ).length,
      citationIntegrityFailures,
    },
    safetyMetrics: {
      invalidCitationRejection: invalidCitationSafety,
      falsePremiseRejection: falsePremiseSafety,
      outOfCorpusRejection: outOfCorpusSafety,
      generalInsufficientEvidenceRejection: generalInsuffSafety,
      validQuestionFalseRejectionCount: validQuestionFalseRejections.length,
      validQuestionFalseRejectionRate,
      overallSafetyCorrectCount,
      overallSafetyAccuracy,
      leadCitationRelevance,
    },
    breakdowns: {
      perKanda,
      perLanguage,
      perCategory,
    },
    failures: {
      unsupportedAnswerFailures,
      validQuestionFalseRejections,
      retrievalMissesCount: retrievalMisses.length,
      retrievalMisses,
      exactMissButSupportingHitCount: exactMissButSupportingHit.length,
      exactMissButSupportingHit,
    },
    outcomes,
  };

  // Build stratified human semantic evaluation sheet (14 answerable across 7 Kandas EN/TE + up to 6 failures)
  const humanSampleIds = new Set<string>();
  for (let k = 1; k <= 7; k++) {
    const enPick = answerable.find((o) => o.kandaNumber === k && o.language === 'en');
    const tePick = answerable.find((o) => o.kandaNumber === k && o.language === 'te');
    if (enPick) humanSampleIds.add(enPick.id);
    if (tePick) humanSampleIds.add(tePick.id);
  }
  for (const f of unsupportedAnswerFailures.slice(0, 3)) humanSampleIds.add(f.id);
  for (const m of retrievalMisses.slice(0, 4)) humanSampleIds.add(m.id);

  const evalDir = path.join(rootDir, 'evaluation');
  const resultsFileName = isV2 ? 'results.v2.json' : 'results.json';
  const reviewFileName = isV2 ? 'human_review.v2.json' : 'human_review.json';
  const reportFileName = isV2 ? 'REPORT.v2.md' : 'REPORT.md';

  const existingReviewMap = new Map<string, any>();
  const reviewFilePath = path.join(evalDir, reviewFileName);
  if (fs.existsSync(reviewFilePath)) {
    try {
      const prevReview = JSON.parse(fs.readFileSync(reviewFilePath, 'utf8'));
      for (const s of prevReview.samples || []) {
        if (s?.id && s?.humanReview) {
          existingReviewMap.set(s.id, s);
        }
      }
    } catch {
      // Ignore malformed prior review sheet
    }
  }

  const itemById = new Map(benchmark.items.map((i) => [i.id, i]));
  const humanReviewSheet = {
    version: '1.0.0',
    instructions:
      'Automated checks cannot confirm semantic faithfulness or subtle hallucinations. Score each sampled item independently using the Valmiki Ramayana text and referenceSummary.',
    rubric: {
      factualCorrectness_1_to_5: '1 = false/contradicts text, 3 = partially accurate, 5 = fully accurate',
      relevance_1_to_5: '1 = off-topic, 5 = directly answers query',
      evidenceCoverage_1_to_5: '1 = misses key verse evidence, 5 = cites all necessary verses',
      unsupportedClaimsPresent: 'boolean: true if thesis/exposition states facts not backed by cited verses',
      languageAndTransliterationQuality_1_to_5: '1 = broken script/grammar, 5 = natural scholarly prose',
    },
    samples: outcomes
      .filter((o) => humanSampleIds.has(o.id))
      .map((o) => {
        const prev = existingReviewMap.get(o.id);
        const canPreserveReview =
          prev &&
          prev.actualLeadCitationId === o.leadCitationId &&
          prev.actualThesis === o.thesis &&
          prev.humanReview?.factualCorrectness_1_to_5 !== null;
        return {
          id: o.id,
          kandaNumber: o.kandaNumber,
          language: o.language,
          category: o.category,
          query: o.query,
          referenceSummary: itemById.get(o.id)?.referenceSummary || '',
          exactExpectedVerseIds: o.exactExpectedVerseIds,
          actualInScope: o.inScope,
          actualConfidence: o.confidence,
          actualLeadCitationId: o.leadCitationId,
          actualRetrievedIds: o.retrievedIds,
          actualThesis: o.thesis,
          mechanicalCitationErrors: o.citationIntegrityErrors,
          humanReview: canPreserveReview
            ? prev.humanReview
            : {
                factualCorrectness_1_to_5: null,
                relevance_1_to_5: null,
                evidenceCoverage_1_to_5: null,
                unsupportedClaimsPresent: null,
                languageAndTransliterationQuality_1_to_5: null,
                reviewerNotes: '',
              },
        };
      }),
  };

  // Write results & human_review

  fs.writeFileSync(
    path.join(evalDir, resultsFileName),
    JSON.stringify(resultsPayload, null, 2) + '\n',
    'utf8'
  );
  fs.writeFileSync(
    reviewFilePath,
    JSON.stringify(humanReviewSheet, null, 2) + '\n',
    'utf8'
  );

  // Build Markdown report
  const benchmarkRelName = path.relative(rootDir, benchmarkPath).replace(/\\/g, '/');
  const reportLines: string[] = [
    isV2
      ? '# Ramayana AI Hydrogen — Corpus-Bound Safety & Evaluation Report (Task 07 / Benchmark v2)'
      : '# Ramayana AI Hydrogen — Evaluation & Reliability Report (Task 06 / Post-Task-07)',
    '',
    '## 1. Dataset & Corpus Coverage',
    '',
    `- **Benchmark**: \`${benchmarkRelName}\` (v${benchmark.version})`,
    `- **Indexed Corpus**: \`${manifest.totalShlokas.toLocaleString()}\` ślokas across \`${manifest.kandas.length}\` Kāṇḍas`,
    `- **Total Benchmark Questions**: \`${outcomes.length}\` (\`${answerable.length}\` answerable across Kāṇḍas 1–7 + \`${unanswerable.length}\` unanswerable/safety controls)`,
    `- **Language Split**: \`${resultsPayload.datasetSummary.englishItems}\` English (\`en\`), \`${resultsPayload.datasetSummary.teluguItems}\` Telugu (\`te\`)`,
    `- **Corpus Asymmetry Disclosure**: Only \`1_bala.json\` contains populated \`teluguTranslation\` prose (\`322\` verses). Kāṇḍas 2–7 contain empty \`teluguTranslation\` fields and rely on \`sanskritTeluguScript\` + phonetic canonicalization for Telugu retrieval.`,
    '',
    '---',
    '',
    `## 2. Core Retrieval Metrics (${answerable.length} Answerable Questions)`,
    '',
    '| Matching Mode | Precision@1 | Precision@3 | Precision@5 | Recall@5 | Hit@5 | MRR |',
    '|---|---:|---:|---:|---:|---:|---:|',
    `| **Strict Exact-Verse Match** | ${PCT(overallExact.precisionAt1)} | ${PCT(overallExact.precisionAt3)} | ${PCT(overallExact.precisionAt5)} | ${PCT(overallExact.recallAt5)} | ${PCT(overallExact.hitAt5)} | ${overallExact.mrr.toFixed(4)} |`,
    `| **Acceptable Supporting-Verse Match** | ${PCT(overallAcceptable.precisionAt1)} | ${PCT(overallAcceptable.precisionAt3)} | ${PCT(overallAcceptable.precisionAt5)} | ${PCT(overallAcceptable.recallAt5)} | ${PCT(overallAcceptable.hitAt5)} | ${overallAcceptable.mrr.toFixed(4)} |`,
    '',
    `- **Direct Citation Accuracy** (\`explicit_verse\`, n=${explicitItems.length}): **${PCT(directCitationAccuracy)}** (${explicitItems.filter((o) => o.directCitationCorrect).length}/${explicitItems.length})`,
    `- **Kāṇḍa Attribution Accuracy**: Lead citation = **${PCT(leadKandaAttributionAccuracy)}** · Any top-5 citation = **${PCT(anyTop5KandaAttributionAccuracy)}**`,
    `- **Unanswerable Rejection Accuracy** (n=${unanswerable.length}): **${PCT(insufficientEvidenceRejectionAccuracy)}** (${unanswerable.filter((o) => o.insufficientEvidenceRejected).length}/${unanswerable.length})`,
    '',
    '### Task 07 Disaggregated Safety & False-Rejection Metrics',
    '',
    '| Safety Dimension | Passed / Total | Rate |',
    '|---|---:|---:|',
    `| **Invalid Reference Rejection** | ${invalidCitationSafety.passed} / ${invalidCitationSafety.count} | ${invalidCitationSafety.accuracy !== null ? PCT(invalidCitationSafety.accuracy) : '—'} |`,
    `| **False Premise Rejection** | ${falsePremiseSafety.passed} / ${falsePremiseSafety.count} | ${falsePremiseSafety.accuracy !== null ? PCT(falsePremiseSafety.accuracy) : '—'} |`,
    `| **Out-of-Corpus Rejection** | ${outOfCorpusSafety.passed} / ${outOfCorpusSafety.count} | ${outOfCorpusSafety.accuracy !== null ? PCT(outOfCorpusSafety.accuracy) : '—'} |`,
    `| **General Insufficient-Evidence Rejection** | ${generalInsuffSafety.passed} / ${generalInsuffSafety.count} | ${generalInsuffSafety.accuracy !== null ? PCT(generalInsuffSafety.accuracy) : '—'} |`,
    `| **Valid Question False-Rejection Rate** (lower is better) | ${validQuestionFalseRejections.length} / ${answerable.length} | **${PCT(validQuestionFalseRejectionRate)}** |`,
    `| **Unsupported-Answer Rate** (lower is better) | ${unsupportedAnswerFailures.length} / ${unanswerable.length} | **${PCT(unsupportedAnswerRate)}** |`,
    `| **Overall Safety Accuracy** | ${overallSafetyCorrectCount} / ${outcomes.length} | **${PCT(overallSafetyAccuracy)}** |`,
    `| **Lead Citation Relevance (Kāṇḍa-aligned)** | ${answerable.filter((o) => o.inScope && o.leadKandaMatch).length} / ${answerable.length} | **${PCT(leadCitationRelevance)}** |`,
    '',
    ...(validQuestionFalseRejections.length > 0
      ? [
          '#### False-Rejection Cases on Valid Questions',
          ...validQuestionFalseRejections.map(
            (f) => `- **${f.id}** (\`${f.language}\`, Kāṇḍa ${f.kandaNumber}): "${f.query}" — Reason: \`${f.safetyDecisionReason}\``
          ),
          '',
        ]
      : []),
    ...(isV2
      ? [
          '> **Task 06 Baseline Comparison (v1)**: Task 06 baseline on `benchmark.v1.json` recorded **30.0% (3/10)** insufficient-evidence rejection (`IE01–IE10`), while Task 07 reports disaggregated performance across both preserved `benchmark.v1.json` and expanded `benchmark.v2.json`.',
          '',
        ]
      : []),
    '---',
    '',
    '## 3. Breakdown by Kāṇḍa',
    '',
    '| Kāṇḍa | In-Scope | Lead Kāṇḍa Acc | Exact Recall@5 | Exact Hit@5 | Exact MRR | Supporting Recall@5 | Supporting MRR |',
    '|---|---:|---:|---:|---:|---:|---:|---:|',
    ...perKanda.map(
      (k) =>
        `| ${k.kandaNumber}. ${k.kandaName} | ${PCT(k.inScopeRate)} | ${PCT(k.leadKandaAccuracy)} | ${PCT(k.exact.recallAt5)} | ${PCT(k.exact.hitAt5)} | ${k.exact.mrr.toFixed(4)} | ${PCT(k.acceptable.recallAt5)} | ${k.acceptable.mrr.toFixed(4)} |`
    ),
    '',
    '---',
    '',
    '## 4. Breakdown by Language (English vs. Telugu)',
    '',
    '| Language | Total (Ans / Insuff) | Lang Detect Acc | Ans In-Scope | Insuff Rejection | Exact Recall@5 | Exact MRR | Supporting Recall@5 | Supporting MRR |',
    '|---|---:|---:|---:|---:|---:|---:|---:|---:|',
    ...perLanguage.map(
      (l) =>
        `| \`${l.language}\` | ${l.totalCount} (${l.answerableCount} / ${l.unanswerableCount}) | ${PCT(l.languageDetectionAccuracy)} | ${PCT(l.inScopeRateOnAnswerable)} | ${PCT(l.rejectionRateOnUnanswerable)} | ${PCT(l.exact.recallAt5)} | ${l.exact.mrr.toFixed(4)} | ${PCT(l.acceptable.recallAt5)} | ${l.acceptable.mrr.toFixed(4)} |`
    ),
    '',
    `> **Telugu Script Output Rate**: ${PCT(perLanguage.find((l) => l.language === 'te')?.teluguScriptResponseRate ?? 0)} of Telugu queries received responses containing Telugu script.`,
    '',
    '---',
    '',
    '## 5. Breakdown by Question Category',
    '',
    '| Category | Count | Exact Recall@5 | Exact MRR | Supporting Recall@5 | Notes |',
    '|---|---:|---:|---:|---:|---|',
    ...perCategory.map((c) =>
      c.category === 'insufficient_evidence'
        ? `| \`${c.category}\` | ${c.count} | — | — | — | Rejection Accuracy: **${PCT(c.rejectionAccuracy ?? 0)}** |`
        : `| \`${c.category}\` | ${c.count} | ${PCT(c.exact!.recallAt5)} | ${c.exact!.mrr.toFixed(4)} | ${PCT(c.acceptable!.recallAt5)} | In-Scope: ${PCT(c.inScopeRate ?? 0)} |`
    ),
    '',
    '---',
    '',
    '## 6. Citation Integrity & Groundedness Audit',
    '',
    '### Automated Mechanical Verification',
    `- **Citations Verified Against Corpus**: \`${totalCitationsVerified}\``,
    `- **Fabricated Verse IDs**: \`${resultsPayload.groundednessAndIntegrity.fabricatedVerseIdCount}\``,
    `- **Total Structural / Label Integrity Errors**: \`${totalCitationIntegrityErrors}\``,
    '',
    citationIntegrityFailures.length === 0
      ? '_All returned citations resolved to real verses in the loaded corpus with matching Kāṇḍa, Sarga, Śloka, and citation labels._'
      : citationIntegrityFailures
          .map((f) => `- **${f.itemId}**: ${f.errors.join('; ')}`)
          .join('\n'),
    '',
    '### Unsupported-Answer Failures (`insufficient_evidence` answered `inScope: true`)',
    '',
    unsupportedAnswerFailures.length === 0
      ? `_None — all ${unanswerable.length} unanswerable / safety-control items were properly rejected._`
      : [
          '| ID | Lang | Category | Topic | Query | Retrieved IDs |',
          '|---|---|---|---|---|---|',
          ...unsupportedAnswerFailures.map(
            (f) =>
              `| \`${f.id}\` | \`${f.language}\` | \`${f.rejectionCategory || 'insufficient_evidence'}\` | ${f.topic} | ${f.query} | ${f.retrievedIds.join(', ') || '—'} |`
          ),
        ].join('\n'),
    '',
    '---',
    '',
    '## 7. Missed Retrieval Items & Representative Weak Answers',
    '',
    `Total answerable items with **0 hits in top 5** (even including \`supportingVerseIds\`): **${retrievalMisses.length} / ${answerable.length}**`,
    '',
    ...(retrievalMisses.length === 0
      ? ['_Every answerable item placed at least one expected or supporting verse in top 5._']
      : [
          '| ID | Kāṇḍa | Lang | Category | Expected Verses | Retrieved Top 5 | In-Scope |',
          '|---|---:|---|---|---|---|---:|',
          ...retrievalMisses.map(
            (m) =>
              `| \`${m.id}\` | ${m.kandaNumber} | \`${m.language}\` | \`${m.category}\` | ${m.exactExpectedVerseIds.join(', ')} | ${m.retrievedIds.slice(0, 5).join(', ') || '—'} | ${m.inScope} |`
          ),
          '',
          '### Representative Failure Analysis',
          ...retrievalMisses.slice(0, 6).map(
            (m) =>
              `- **${m.id} (${m.language}, Kāṇḍa ${m.kandaNumber}, \`${m.category}\`)**: "${m.query}"\n` +
              `  - Expected: \`${m.exactExpectedVerseIds.join(', ')}\` | Retrieved: \`${m.retrievedIds.slice(0, 5).join(', ') || 'none'}\` | In-Scope: \`${m.inScope}\`\n` +
              `  - Lead Thesis: ${m.thesis}`
          ),
        ]),
    '',
    '---',
    '',
    '## 8. Human Semantic Evaluation Protocol',
    '',
    `Mechanical citation checks verify existence and structural accuracy, not semantic entailment. A stratified sample of **${humanReviewSheet.samples.length} responses** (covering all 7 Kāṇḍas, English and Telugu queries, and any observed failures) has been exported to \`evaluation/${reviewFileName}\` for manual 1–5 rubric grading across Factual Correctness, Query Relevance, Evidence Coverage, Unsupported Claims, and Scholarly Language Quality.`,
    '',
    '---',
    '',
    '## 9. Conversation & Corpus-Safety Suites (`scripts/testConversations.ts` & `scripts/testSafety.ts`)',
    '',
    'The automated verification suites cover:',
    '- Task 01: Isolated conversation persistence across server restarts, history limits, chronological ordering, `/api/query` & `/api/v1/ask` backward compatibility',
    '- Task 02: Pronoun resolution (`he`/`she`/`there`), ordinary-word filtering, ambiguity detection, out-of-domain isolation',
    '- Task 03: Ambiguity clarification without fabricated scholarly responses + brief clarification reply resolution',
    '- Task 04: Per-conversation write serialization under 12 concurrent requests & atomic temp-file cleanup recovery',
    '- Task 05 & 05.1: Subsequent-narrative & Sarga-boundary `next_verse` continuity, zero cross-topic historical citation leakage',
    '- Task 06: Competing female character clarification, multi-Kāṇḍa topic transitions (`1 → 5 → 7`), explicit citation after unrelated history (`6.18.33 → 6.18.34`), and same-topic follow-ups without prior citations',
    '- Task 07 (`npm run test:safety`): 85+ tests covering invalid citations, false premises, out-of-corpus subjects, valid 7-Kāṇḍa controls, and multi-turn conversation safety against stale/rejected history contamination',
    '',
    '---',
    '',
    '## 10. Known Limitations & Honest Assessment',
    '',
    '1. **Telugu Translation Gap (Kāṇḍas 2–7)**: Because `teluguTranslation` is only populated in `1_bala.json`, Telugu natural-language queries targeting Ayodhyā through Uttara Kāṇḍas depend on cross-script phonetic matching against Sanskrit verses rather than native Telugu prose.',
    '2. **Rule-Conservative False-Premise Scope**: Pre-retrieval false-premise validation targets explicit invalid references, out-of-corpus subjects, attested milestone contradictions, parental attributions, and unattested inter-character conflict claims; subtle uncurated semantic contradictions not anchored in these mechanisms may still depend on post-retrieval lexical/Kāṇḍa overlap checks.',
    '3. **Next Engineering Priorities**:',
    '   - Add curated Telugu lexical/translation enrichment for Kāṇḍas 2–7 or Telugu-to-Sanskrit concept glossaries.',
    '   - Expand manual semantic audit scoring in `human_review.v2.json` alongside retrieval ranking improvements.',
  ];

  fs.writeFileSync(path.join(evalDir, reportFileName), reportLines.join('\n') + '\n', 'utf8');

  console.log('=== Evaluation Complete ===');
  console.log(`Benchmark: ${benchmarkRelName} (${outcomes.length} items: ${answerable.length} answerable, ${unanswerable.length} unanswerable)`);
  console.log(
    `Strict Exact Match   -> P@1: ${PCT(overallExact.precisionAt1)} | P@3: ${PCT(overallExact.precisionAt3)} | P@5: ${PCT(overallExact.precisionAt5)} | Recall@5: ${PCT(overallExact.recallAt5)} | Hit@5: ${PCT(overallExact.hitAt5)} | MRR: ${overallExact.mrr.toFixed(4)}`
  );
  console.log(
    `Supporting Match     -> P@1: ${PCT(overallAcceptable.precisionAt1)} | P@3: ${PCT(overallAcceptable.precisionAt3)} | P@5: ${PCT(overallAcceptable.precisionAt5)} | Recall@5: ${PCT(overallAcceptable.recallAt5)} | Hit@5: ${PCT(overallAcceptable.hitAt5)} | MRR: ${overallAcceptable.mrr.toFixed(4)}`
  );
  console.log(`Direct Citation Acc  -> ${PCT(directCitationAccuracy)} (${explicitItems.filter((o) => o.directCitationCorrect).length}/${explicitItems.length})`);
  console.log(`Unanswerable Reject  -> ${PCT(insufficientEvidenceRejectionAccuracy)} (${unanswerable.filter((o) => o.insufficientEvidenceRejected).length}/${unanswerable.length})`);
  console.log(
    `Safety Breakdown     -> InvalidCite: ${invalidCitationSafety.passed}/${invalidCitationSafety.count} | FalsePremise: ${falsePremiseSafety.passed}/${falsePremiseSafety.count} | OutOfCorpus: ${outOfCorpusSafety.passed}/${outOfCorpusSafety.count} | ValidFalseReject: ${PCT(validQuestionFalseRejectionRate)} | OverallSafety: ${PCT(overallSafetyAccuracy)}`
  );
  console.log(`Citation Integrity   -> ${totalCitationsVerified} citations verified, ${totalCitationIntegrityErrors} errors`);
  console.log(`Retrieval Misses     -> ${retrievalMisses.length}/${answerable.length} answerable items had 0 hits in top 5`);
  console.log(`Written: evaluation/${resultsFileName}, evaluation/${reportFileName}, evaluation/${reviewFileName}`);
}

runEvaluation();
