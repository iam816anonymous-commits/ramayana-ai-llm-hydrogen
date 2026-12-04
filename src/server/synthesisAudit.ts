import { toPhoneticCanonical, type ScholarlyLanguage } from '../shared/linguistics';
import type { CitationEvidence, UnifiedShloka } from '../shared/types';
import {
  CANONICAL_STOP_WORDS,
  extractQueryCharacterEntities,
  extractRequestedKandas,
  filterCanonicalNoise,
} from './safetyValidator';

export type AlignmentTier = 'direct' | 'strong' | 'partial' | 'weak';

export interface VerseAlignmentInfo {
  verseId: string;
  tier: Exclude<AlignmentTier, 'direct'>;
  kandaMatches: boolean;
  matchedEntityIds: string[];
  missingEntityIds: string[];
  matchedConceptIds: string[];
  missingConceptIds: string[];
  substantiveOverlapRatio: number;
  alignmentScore: number;
}

export interface SynthesisAuditResult {
  overallAlignment: AlignmentTier;
  calibratedConfidence: number;
  primaryEvidence: CitationEvidence[];
  supplementaryEvidence: CitationEvidence[];
  leadWasWeakOrMismatched: boolean;
  requestedKandas: number[];
  queryEntityNames: string[];
  missingQueryEntityNames: string[];
  matchedConceptLabels: string[];
  missingConceptLabels: string[];
  verseAssessments: Map<string, VerseAlignmentInfo>;
}

const FRAMING_TERMS = new Set([
  'valmiki',
  'ramayana',
  'ramayan',
  'kanda',
  'kandam',
  'sarga',
  'sloka',
  'shloka',
  'epic',
  'verse',
  'verses',
  'bala',
  'ayodhya',
  'aranya',
  'kiskindha',
  'kishkindha',
  'sundara',
  'yuddha',
  'uttara',
  'uttarakanda',
  'ayodya',
  'aranya',
  'kiskinda',
  'yudda',
]);

interface ConceptCheck {
  id: string;
  label: string;
  queryRx: RegExp;
  verseRx: RegExp;
}

const CONCEPT_CHECKS: ConceptCheck[] = [
  {
    id: 'boon',
    label: 'two boons / exile demand',
    queryRx: /(?:\b(boons?|wishes)\b|వరాలు|వరం)/i,
    verseRx:
      /(?:\b(boons?|varam?|varadana\w*)\b|వరాలు|వరం|వరము|वरौ|वरं)/i,
  },
  {
    id: 'two_boons_specifics',
    label: 'specifics of the two boons (Bharata consecration & 14-year exile)',
    queryRx: /(?:\btwo\s+boons\b|రెండు\s+వరాలు)/i,
    verseRx:
      /(?:\b(consecrat\w*|coronation|fourteen\s+years|dandaka|ascetic|bark)\b|అభిషేక|దండక|పదునాలుగు)/i,
  },
  {
    id: 'boat_crossing',
    label: 'boat / boatmen crossing',
    queryRx: /(?:\b(boat|boatmen|boatman|ferry|ferryman)\b|నావ|పడవ)/i,
    verseRx: /(?:\b(boat|boats|boatmen|boatman|ferry|ferryman|nauka|plava|guha|sumantra)\b)/i,
  },
  {
    id: 'bow_break_marriage',
    label: 'breaking Shiva’s bow / wedding before Agni',
    queryRx:
      /(?:\b(break|broke|broken|string|strung|marry|marriage|wedding)\b.*\b(bow|sita|agni)\b|\b(bow)\b.*\b(break|broke|marry|marriage|agni)\b|వివాహ|విరిచ)/i,
    verseRx:
      /(?:\b(break|broke|broken|snapped|strung|stringing|twang|marry|marriage|wedding|wed|wedded|sacred\s+fire)\b)/i,
  },
  {
    id: 'saranagati_refuge',
    label: 'Śaraṇāgati / vow of refuge',
    queryRx: /(?:\b(saranagati|sharanagati|refuge|shelter|protection|abhaya)\b|శరణాగతి|అభయ)/i,
    verseRx:
      /(?:\b(refuge|shelter|protection|protect|security|fearless|fearlessness|abhaya|vow|vrata|prapanna|saranagata)\b|शरणागत|अभय|व्रत|శరణ|అభయ|వ్రత)/i,
  },
  {
    id: 'qualities_virtues',
    label: 'virtues / exemplary qualities',
    queryRx: /(?:\b(qualit(?:y|ies)|virtue|virtues|exemplary)\b|సద్గుణ|గుణసంపన్న|గుణ)/i,
    verseRx:
      /(?:\b(qualit(?:y|ies)|virtue|virtuous|endowed|righteousness|truthfulness|gratitude|prowess|gunavan|dharmajna)\b|గుణ|ధర్మజ్ఞ)/i,
  },
  {
    id: 'birth_naming',
    label: 'birth / naming of twins',
    queryRx: /(?:\b(birth|born|nam(?:e|ed|ing))\b|జనన|నామకరణ)/i,
    verseRx: /(?:\b(birth|born|twin|twins|sons|named|name\s+became|kusa\s+grass|purified\s+with)\b|జన్మ|నామ)/i,
  },
  {
    id: 'friendship_alliance',
    label: 'alliance / sacred fire witness',
    queryRx: /(?:\b(alliance|friendship|ally|sacred\s+fire|circumambulat)\b|మైత్రి|అగ్నిసాక్షి)/i,
    verseRx: /(?:\b(friendship|ally|alliance|sakhyam|sakhya|sacred\s+fire|flaming\s+fire|circumambulat|solemnized)\b|సఖ్య|అగ్ని)/i,
  },
  {
    id: 'coronation_ramarajya',
    label: 'coronation / Rāmarājya',
    queryRx: /(?:\b(coronation|ramarajya|pattabhisheka|consecrat|reign)\b|రామరాజ్య|పట్టాభిషేక)/i,
    verseRx: /(?:\b(coronation|consecrat|kingdom|reign|throne|ramarajya|pattabhisheka|righteous\s+rule)\b)/i,
  },
  {
    id: 'dandaka_entry',
    label: 'entering Daṇḍaka forest',
    queryRx: /\b(dandaka)\b/i,
    verseRx: /\b(dandaka)\b/i,
  },
  {
    id: 'hermitage_cottage',
    label: 'building hermitage / Pañcavaṭī',
    queryRx: /(?:\b(cottage|hermitage|ashram|hut)\b|ఆశ్రమ|కుటీర|పర్ణశాల)/i,
    verseRx: /(?:\b(hermitage|hermitages|cottage|hut|ashrama|parnasala|panchavati)\b.*\b(build|built|make|made|construct|constructed)\b|\b(build|built|make|made|construct|constructed)\b.*\b(hermitage|cottage|hut|ashrama|parnasala)\b|\bpanchavati\b)/i,
  },
  {
    id: 'ashokavana_place',
    label: 'Aśokavāṭikā / Aśokavana grove',
    queryRx: /(?:\b(ashokavatika|ashokavana|ashoka|asoka)\b|అశోకవన)/i,
    verseRx:
      /(?:\b(?:ashoka|asoka)\s*(?:grove|garden|vatika|vanika|vana)|ashokavatika|ashokavana)\b/i,
  },
  {
    id: 'sita_captivity_state',
    label: 'Sītā’s sorrowful condition surrounded by female demons',
    queryRx: /(?:\b(condition|state)\b.*\b(sita|ashokavatika|ashokavana)\b|ఏ\s+స్థితిలో|రాక్షస\s+స్త్రీల)/i,
    verseRx:
      /(?:\b(?:soiled|dirty|emaciated|fasting|sighing|weeping|crescent\s+moon|female\s+demons?|demoness\w*|rakshasis)\b)/i,
  },
  {
    id: 'mahendra_salutation',
    label: 'saluting deities at Mahendra before leaping to Laṅkā',
    queryRx: /(?:\b(mahendra|salute|saluted|salutations)\b)/i,
    verseRx: /(?:\b(mahendra|salutation|salutations|bowed|surya|vayu|brahma|charanas)\b)/i,
  },
  {
    id: 'mahendra_leap_vow',
    label: 'Hanumān’s vow before leaping to Laṅkā',
    queryRx: /(?:\b(vow)\b.*\b(declare|leap|lanka)\b|\b(declare)\b.*\b(vow)\b)/i,
    verseRx: /(?:\b(vow|soar|heaven|path\s+of\s+the\s+gods)\b)/i,
  },
  {
    id: 'pampa_arrival',
    label: 'arriving at Pampā lake',
    queryRx: /\b(pampa)\b/i,
    verseRx: /\b(pampa)\b.*\b(lotuses|tears|oppressed|arriving|lake)\b|\b(tears|oppressed)\b.*\b(pampa)\b/i,
  },
  {
    id: 'malyavan_rains',
    label: 'Mount Mālyavān during rains',
    queryRx: /\b(malyavan|rains|rainy)\b/i,
    verseRx: /\b(malyavan|rains|rainy|monsoon)\b/i,
  },
];

function stripDiacritics(input: string): string {
  return input.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function buildVerseSearchText(shloka: UnifiedShloka): string {
  return stripDiacritics(
    [
      shloka.englishTranslation,
      shloka.englishSecondary || '',
      shloka.sargaHeading || '',
      shloka.sanskritIAST,
      shloka.wordByWord || '',
      shloka.teluguTranslation || '',
      shloka.sanskritTeluguScript || '',
    ].join(' ')
  );
}

/**
 * Verse-body text excluding sargaHeading so boilerplate Sarga titles do not falsely satisfy specific episode concepts.
 */
function buildVerseBodyText(shloka: UnifiedShloka): string {
  return stripDiacritics(
    [
      shloka.englishTranslation,
      shloka.englishSecondary || '',
      shloka.sanskritIAST,
      shloka.teluguTranslation || '',
      shloka.sanskritTeluguScript || '',
    ].join(' ')
  );
}

/**
 * Extracts queried character entities while ignoring "Valmiki" when it only appears
 * in the framing phrase "Valmiki Ramayana" (so questions like "In Valmiki Ramayana, what..."
 * do not falsely expect "Valmiki" inside every cited verse).
 */
function extractFocusEntities(rawQuery: string) {
  const withoutFramingValmiki = rawQuery
    .replace(/\bvalmiki\s+ramayan(?:a|am)?\b/gi, 'ramayana')
    .replace(/వాల్మీకి\s+రామాయణ[ంమ]?/g, 'రామాయణ')
    .replace(/वाल्मीकि\s*रामायण/g, 'रामायण');
  return extractQueryCharacterEntities(withoutFramingValmiki);
}

function extractVerseEntityIds(shloka: UnifiedShloka): Set<string> {
  const text = buildVerseSearchText(shloka);
  const directMatches = extractQueryCharacterEntities(text);
  const ids = new Set(directMatches.map((m) => m.id));

  // Also check phonetic canonical form for Telugu-script/IAST sandhi variants (e.g., Vibheeshana, Seetha, Dasaratha)
  const canon = toPhoneticCanonical(text);
  const canonChecks: Array<[string, RegExp]> = [
    ['rama', /\b(?:ram|rama|ragav|dasarat|kakutst)\w*/],
    ['lakshmana', /\b(?:laksman|saumitr)\w*/],
    ['bharata', /\bbarat\w*/],
    ['sita', /\b(?:sit|janak|vaideh|maitil)\w*/],
    ['hanuman', /\b(?:hanum|marut|anjaney)\w*/],
    ['ravana', /\b(?:ravan|dasagriv)\w*/],
    ['vibhishana', /\bvibisan\w*/],
    ['sugriva', /\bsugriv\w*/],
    ['vali', /\bvalin?\b/],
    ['valmiki', /\bvalmik\w*/],
    ['narada', /\bnarad\w*/],
    ['kaikeyi', /\bkaikey\w*/],
    ['dasharatha', /\bdasarat\w*/],
    ['janaka', /\bjanak\w*/],
    ['kusha', /\bkus[au]?\b/],
    ['lava', /\blav[au]?\b/],
    ['visvamitra', /\bvisvamit\w*/],
    ['vishvamitra', /\bvisvamit\w*/],
    ['jatayu', /\bjatay\w*/],
    ['sampati', /\bsampat\w*/],
    ['shabari', /\bsabar\w*/],
    ['maricha', /\bmaric\w*/],
    ['agastya', /\bagasty\w*/],
  ];
  for (const [id, rx] of canonChecks) {
    if (rx.test(canon)) ids.add(id);
  }
  return ids;
}

export function auditSynthesisEvidence(params: {
  query: string;
  detectedLanguage: ScholarlyLanguage;
  canonicalTokens: string[];
  directCitationMatch: string | null;
  isSequentialContinuation: boolean;
  evidence: CitationEvidence[];
}): SynthesisAuditResult {
  const { query, canonicalTokens, directCitationMatch, isSequentialContinuation, evidence } = params;

  const requestedKandas = extractRequestedKandas(query);
  const queryEntities = extractFocusEntities(query);
  const queryConcepts = CONCEPT_CHECKS.filter((c) => c.queryRx.test(query));

  if (directCitationMatch !== null || isSequentialContinuation) {
    const primaryEvidence = evidence.slice(0, 1);
    const supplementaryEvidence = evidence.slice(1);
    const verseAssessments = new Map<string, VerseAlignmentInfo>();
    evidence.forEach((ev, idx) => {
      verseAssessments.set(ev.shloka.id, {
        verseId: ev.shloka.id,
        tier: idx === 0 ? 'strong' : 'partial',
        kandaMatches: true,
        matchedEntityIds: queryEntities.map((e) => e.id),
        missingEntityIds: [],
        matchedConceptIds: queryConcepts.map((c) => c.id),
        missingConceptIds: [],
        substantiveOverlapRatio: 1,
        alignmentScore: idx === 0 ? 100 : 75,
      });
    });

    const isFullVerseOrSeq =
      isSequentialContinuation || /^\d+\.\d+\.\d+$/.test((directCitationMatch || '').trim());

    return {
      overallAlignment: 'direct',
      calibratedConfidence: isFullVerseOrSeq ? 0.98 : 0.95,
      primaryEvidence,
      supplementaryEvidence,
      leadWasWeakOrMismatched: false,
      requestedKandas,
      queryEntityNames: queryEntities.map((e) => e.displayName),
      missingQueryEntityNames: [],
      matchedConceptLabels: queryConcepts.map((c) => c.label),
      missingConceptLabels: [],
      verseAssessments,
    };
  }

  const substantiveTokens = filterCanonicalNoise(canonicalTokens).filter(
    (t) => !FRAMING_TERMS.has(t) && !CANONICAL_STOP_WORDS.has(t)
  );
  const isIndicQuery = /[\u0900-\u097F\u0C00-\u0C7F]/.test(query);
  const queryMentionsValmikiBalaContext =
    /(?:\b(?:valmiki|narada|adikavya|kraunca|krauncha|summary|contents|index)\b|బాలకాండ|వాల్మీకి)/i.test(
      query
    );

  const verseAssessments = new Map<string, VerseAlignmentInfo>();
  const assessedEntries: Array<{ ev: CitationEvidence; info: VerseAlignmentInfo; origIdx: number }> = [];

  evidence.forEach((ev, origIdx) => {
    const kandaMatches =
      requestedKandas.length === 0 || requestedKandas.includes(ev.shloka.kandaNumber);
    const verseText = buildVerseSearchText(ev.shloka);
    const verseBodyText = buildVerseBodyText(ev.shloka);
    const verseCanon = toPhoneticCanonical(verseText);
    const verseEntities = extractVerseEntityIds(ev.shloka);

    const matchedEntityIds = queryEntities
      .filter((qe) => verseEntities.has(qe.id))
      .map((qe) => qe.id);
    const missingEntityIds = queryEntities
      .filter((qe) => !verseEntities.has(qe.id))
      .map((qe) => qe.id);

    const matchedConceptIds = queryConcepts
      .filter((c) => c.verseRx.test(verseBodyText))
      .map((c) => c.id);
    const missingConceptIds = queryConcepts
      .filter((c) => !c.verseRx.test(verseBodyText))
      .map((c) => c.id);

    const matchedSubCount = substantiveTokens.filter(
      (t) => ev.matchedTerms.includes(t) || verseCanon.includes(t)
    ).length;
    const substantiveOverlapRatio =
      substantiveTokens.length > 0 ? matchedSubCount / substantiveTokens.length : 0.5;

    const entityCoverage =
      queryEntities.length > 0 ? matchedEntityIds.length / queryEntities.length : 1;
    const conceptCoverage =
      queryConcepts.length > 0 ? matchedConceptIds.length / queryConcepts.length : 1;

    // Bāla Sargas 3–4 are epic table-of-contents summaries; do not treat them as primary proof
    // for episode-specific inquiries in later Kāṇḍas unless the query asks about Bāla/Vālmīki overview.
    const isBalaSummaryIndex =
      ev.shloka.kandaNumber === 1 &&
      (ev.shloka.sarga === 3 || ev.shloka.sarga === 4) &&
      (requestedKandas.some((k) => k > 1) || !queryMentionsValmikiBalaContext);

    let tier: Exclude<AlignmentTier, 'direct'> = 'partial';

    if (
      kandaMatches &&
      !isBalaSummaryIndex &&
      (queryEntities.length === 0 || entityCoverage >= 0.5) &&
      (queryEntities.length < 2 || matchedEntityIds.length >= 2 || conceptCoverage >= 1) &&
      (queryConcepts.length === 0 || conceptCoverage >= 1) &&
      (isIndicQuery
        ? matchedEntityIds.length > 0 || matchedConceptIds.length > 0
        : substantiveOverlapRatio >= 0.25)
    ) {
      tier = 'strong';
    } else if (
      !kandaMatches ||
      isBalaSummaryIndex ||
      (queryEntities.length > 0 && matchedEntityIds.length === 0) ||
      (queryConcepts.length > 0 && matchedConceptIds.length === 0 && entityCoverage < 0.6) ||
      (!isIndicQuery && substantiveOverlapRatio < 0.22 && matchedEntityIds.length === 0)
    ) {
      tier = 'weak';
    } else {
      tier = 'partial';
    }

    const tierBonus = tier === 'strong' ? 100 : tier === 'partial' ? 40 : 0;
    const kandaBonus = kandaMatches ? 25 : -25;
    const summaryPenalty = isBalaSummaryIndex ? -20 : 0;
    const alignmentScore =
      tierBonus +
      kandaBonus +
      summaryPenalty +
      entityCoverage * 30 +
      conceptCoverage * 25 +
      substantiveOverlapRatio * 20 -
      origIdx * 1.5;

    const info: VerseAlignmentInfo = {
      verseId: ev.shloka.id,
      tier,
      kandaMatches,
      matchedEntityIds,
      missingEntityIds,
      matchedConceptIds,
      missingConceptIds,
      substantiveOverlapRatio: Number(substantiveOverlapRatio.toFixed(2)),
      alignmentScore: Number(alignmentScore.toFixed(2)),
    };
    verseAssessments.set(ev.shloka.id, info);
    assessedEntries.push({ ev, info, origIdx });
  });

  // Partition into primary vs supplementary:
  // 1) Any 'strong' verses (in retrieval order) become primaryEvidence (up to 3).
  // 2) Otherwise, pick the best-aligned 'partial' verses (up to 2), elevating Kāṇḍa-aligned
  //    verses above off-Kāṇḍa leads when the lead was weak/mismatched.
  // 3) Otherwise, pick the highest alignmentScore entry (up to 1) and flag overallAlignment='weak'.
  const strongEntries = assessedEntries.filter((e) => e.info.tier === 'strong');
  const partialEntries = assessedEntries
    .filter((e) => e.info.tier === 'partial')
    .sort((a, b) => b.info.alignmentScore - a.info.alignmentScore);
  const weakSorted = [...assessedEntries].sort((a, b) => b.info.alignmentScore - a.info.alignmentScore);

  let primaryEntries: typeof assessedEntries = [];
  let overallAlignment: AlignmentTier = 'weak';

  if (strongEntries.length > 0) {
    primaryEntries = strongEntries.slice(0, 3);
    overallAlignment = 'strong';
  } else if (partialEntries.length > 0) {
    primaryEntries = partialEntries.slice(0, 2);
    overallAlignment = 'partial';
  } else if (weakSorted.length > 0) {
    primaryEntries = weakSorted.slice(0, 1);
    overallAlignment = 'weak';
  }

  const primaryIdSet = new Set(primaryEntries.map((p) => p.ev.shloka.id));
  const primaryEvidence = primaryEntries.map((p) => p.ev);
  const supplementaryEvidence = evidence.filter((ev) => !primaryIdSet.has(ev.shloka.id));

  const leadInfo = evidence[0] ? verseAssessments.get(evidence[0].shloka.id) : undefined;
  const leadWasWeakOrMismatched = Boolean(
    leadInfo &&
      (leadInfo.tier === 'weak' ||
        !leadInfo.kandaMatches ||
        (primaryEvidence[0] && primaryEvidence[0].shloka.id !== evidence[0].shloka.id))
  );

  // Aggregate entity & concept coverage across selected primaryEvidence
  const coveredEntityIds = new Set<string>();
  const coveredConceptIds = new Set<string>();
  for (const p of primaryEntries) {
    p.info.matchedEntityIds.forEach((id) => coveredEntityIds.add(id));
    p.info.matchedConceptIds.forEach((id) => coveredConceptIds.add(id));
  }

  const missingQueryEntityNames = queryEntities
    .filter((qe) => !coveredEntityIds.has(qe.id))
    .map((qe) => qe.displayName);
  const matchedConceptLabels = queryConcepts
    .filter((c) => coveredConceptIds.has(c.id))
    .map((c) => c.label);
  const missingConceptLabels = queryConcepts
    .filter((c) => !coveredConceptIds.has(c.id))
    .map((c) => c.label);

  // Calibrated confidence in [0.28, 0.93] for semantic/hybrid retrieval
  const topPrimaryInfo = primaryEntries[0]?.info;
  const primaryEntCov =
    queryEntities.length > 0 ? coveredEntityIds.size / queryEntities.length : 0.85;
  const primaryConCov =
    queryConcepts.length > 0 ? coveredConceptIds.size / queryConcepts.length : 0.85;
  const rawSimBonus = Math.min(0.08, Math.max(0, ((primaryEvidence[0]?.score ?? 0) - 60) / 1400));

  let calibratedConfidence = 0.4;
  if (overallAlignment === 'strong') {
    calibratedConfidence =
      0.76 +
      primaryEntCov * 0.06 +
      primaryConCov * 0.05 +
      Math.min(0.05, (topPrimaryInfo?.substantiveOverlapRatio ?? 0.4) * 0.08) +
      rawSimBonus;
    if (leadWasWeakOrMismatched) calibratedConfidence -= 0.08;
    calibratedConfidence = Math.min(0.93, Math.max(0.72, calibratedConfidence));
  } else if (overallAlignment === 'partial') {
    calibratedConfidence =
      0.46 +
      primaryEntCov * 0.09 +
      primaryConCov * 0.08 +
      (topPrimaryInfo?.kandaMatches ? 0.04 : -0.08) +
      rawSimBonus * 0.5;
    if (leadWasWeakOrMismatched) calibratedConfidence -= 0.04;
    calibratedConfidence = Math.min(0.68, Math.max(0.42, calibratedConfidence));
  } else {
    calibratedConfidence =
      0.28 +
      primaryEntCov * 0.08 +
      (topPrimaryInfo?.kandaMatches ? 0.05 : 0) +
      Math.min(0.05, (topPrimaryInfo?.substantiveOverlapRatio ?? 0) * 0.1);
    calibratedConfidence = Math.min(0.41, Math.max(0.26, calibratedConfidence));
  }

  return {
    overallAlignment,
    calibratedConfidence: Number(calibratedConfidence.toFixed(2)),
    primaryEvidence,
    supplementaryEvidence,
    leadWasWeakOrMismatched,
    requestedKandas,
    queryEntityNames: queryEntities.map((e) => e.displayName),
    missingQueryEntityNames,
    matchedConceptLabels,
    missingConceptLabels,
    verseAssessments,
  };
}
