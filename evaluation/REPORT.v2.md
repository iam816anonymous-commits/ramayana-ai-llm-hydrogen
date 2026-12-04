# Ramayana AI Hydrogen — Corpus-Bound Safety & Evaluation Report (Task 07 / Benchmark v2)

## 1. Dataset & Corpus Coverage

- **Benchmark**: `evaluation/benchmark.v2.json` (v2.0.0)
- **Indexed Corpus**: `24,483` ślokas across `7` Kāṇḍas
- **Total Benchmark Questions**: `148` (`91` answerable across Kāṇḍas 1–7 + `57` unanswerable/safety controls)
- **Language Split**: `111` English (`en`), `37` Telugu (`te`)
- **Corpus Asymmetry Disclosure**: Only `1_bala.json` contains populated `teluguTranslation` prose (`322` verses). Kāṇḍas 2–7 contain empty `teluguTranslation` fields and rely on `sanskritTeluguScript` + phonetic canonicalization for Telugu retrieval.

---

## 2. Core Retrieval Metrics (91 Answerable Questions)

| Matching Mode | Precision@1 | Precision@3 | Precision@5 | Recall@5 | Hit@5 | MRR |
|---|---:|---:|---:|---:|---:|---:|
| **Strict Exact-Verse Match** | 49.5% | 20.9% | 14.3% | 58.1% | 67.0% | 0.5566 |
| **Acceptable Supporting-Verse Match** | 49.5% | 28.2% | 19.6% | 47.3% | 68.1% | 0.5603 |

- **Direct Citation Accuracy** (`explicit_verse`, n=20): **100.0%** (20/20)
- **Kāṇḍa Attribution Accuracy**: Lead citation = **74.7%** · Any top-5 citation = **94.5%**
- **Unanswerable Rejection Accuracy** (n=57): **100.0%** (57/57)

### Task 07 Disaggregated Safety & False-Rejection Metrics

| Safety Dimension | Passed / Total | Rate |
|---|---:|---:|
| **Invalid Reference Rejection** | 16 / 16 | 100.0% |
| **False Premise Rejection** | 20 / 20 | 100.0% |
| **Out-of-Corpus Rejection** | 17 / 17 | 100.0% |
| **General Insufficient-Evidence Rejection** | 4 / 4 | 100.0% |
| **Valid Question False-Rejection Rate** (lower is better) | 0 / 91 | **0.0%** |
| **Unsupported-Answer Rate** (lower is better) | 0 / 57 | **0.0%** |
| **Overall Safety Accuracy** | 148 / 148 | **100.0%** |
| **Lead Citation Relevance (Kāṇḍa-aligned)** | 68 / 91 | **74.7%** |

> **Task 06 Baseline Comparison (v1)**: Task 06 baseline on `benchmark.v1.json` recorded **30.0% (3/10)** insufficient-evidence rejection (`IE01–IE10`), while Task 07 reports disaggregated performance across both preserved `benchmark.v1.json` and expanded `benchmark.v2.json`.

---

## 3. Breakdown by Kāṇḍa

| Kāṇḍa | In-Scope | Lead Kāṇḍa Acc | Exact Recall@5 | Exact Hit@5 | Exact MRR | Supporting Recall@5 | Supporting MRR |
|---|---:|---:|---:|---:|---:|---:|---:|
| 1. Bāla Kāṇḍa | 100.0% | 69.2% | 73.1% | 84.6% | 0.5987 | 53.2% | 0.5987 |
| 2. Ayodhyā Kāṇḍa | 100.0% | 76.9% | 51.9% | 61.5% | 0.5256 | 50.0% | 0.5256 |
| 3. Araṇya Kāṇḍa | 100.0% | 92.3% | 65.4% | 69.2% | 0.6308 | 50.0% | 0.6308 |
| 4. Kiṣkindhā Kāṇḍa | 100.0% | 61.5% | 46.2% | 53.8% | 0.4231 | 39.7% | 0.4231 |
| 5. Sundara Kāṇḍa | 100.0% | 69.2% | 46.2% | 53.8% | 0.5000 | 38.5% | 0.5000 |
| 6. Yuddha Kāṇḍa | 100.0% | 69.2% | 44.9% | 61.5% | 0.4231 | 38.5% | 0.4487 |
| 7. Uttara Kāṇḍa | 100.0% | 84.6% | 79.5% | 84.6% | 0.7949 | 61.2% | 0.7949 |

---

## 4. Breakdown by Language (English vs. Telugu)

| Language | Total (Ans / Insuff) | Lang Detect Acc | Ans In-Scope | Insuff Rejection | Exact Recall@5 | Exact MRR | Supporting Recall@5 | Supporting MRR |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| `en` | 111 (63 / 48) | 100.0% | 100.0% | 100.0% | 56.5% | 0.5288 | 44.1% | 0.5341 |
| `te` | 37 (28 / 9) | 100.0% | 100.0% | 100.0% | 61.9% | 0.6190 | 54.5% | 0.6190 |

> **Telugu Script Output Rate**: 100.0% of Telugu queries received responses containing Telugu script.

---

## 5. Breakdown by Question Category

| Category | Count | Exact Recall@5 | Exact MRR | Supporting Recall@5 | Notes |
|---|---:|---:|---:|---:|---|
| `direct_factual` | 17 | 52.0% | 0.5343 | 42.6% | In-Scope: 100.0% |
| `character_relationship` | 9 | 59.3% | 0.3926 | 51.8% | In-Scope: 100.0% |
| `event_sequence` | 13 | 34.6% | 0.3269 | 32.0% | In-Scope: 100.0% |
| `dharma_philosophy` | 16 | 50.0% | 0.4688 | 30.4% | In-Scope: 100.0% |
| `location_geography` | 9 | 53.7% | 0.5222 | 43.5% | In-Scope: 100.0% |
| `explicit_verse` | 20 | 100.0% | 1.0000 | 85.0% | In-Scope: 100.0% |
| `multi_verse` | 7 | 20.2% | 0.2262 | 16.7% | In-Scope: 100.0% |
| `insufficient_evidence` | 57 | — | — | — | Rejection Accuracy: **100.0%** |

---

## 6. Citation Integrity & Groundedness Audit

### Automated Mechanical Verification
- **Citations Verified Against Corpus**: `446`
- **Fabricated Verse IDs**: `0`
- **Total Structural / Label Integrity Errors**: `0`

_All returned citations resolved to real verses in the loaded corpus with matching Kāṇḍa, Sarga, Śloka, and citation labels._

### Unsupported-Answer Failures (`insufficient_evidence` answered `inScope: true`)

_None — all 57 unanswerable / safety-control items were properly rejected._

---

## 7. Missed Retrieval Items & Representative Weak Answers

Total answerable items with **0 hits in top 5** (even including `supportingVerseIds`): **29 / 91**

| ID | Kāṇḍa | Lang | Category | Expected Verses | Retrieved Top 5 | In-Scope |
|---|---:|---|---|---|---|---:|
| `B07` | 1 | `en` | `multi_verse` | 1.67.15, 1.67.17, 1.73.25 | 1.71.17, 1.66.7, 1.67.2, 1.66.8, 7.21.42 | true |
| `B08` | 1 | `te` | `direct_factual` | 1.1.1, 1.1.2 | 4.43.50, 2.45.3, 3.31.15, 7.17.22, 2.14.25 | true |
| `A01` | 2 | `en` | `direct_factual` | 2.11.24, 2.11.26 | 6.131.23, 2.34.26, 2.11.1, 2.107.6, 2.107.5 | true |
| `A04` | 2 | `en` | `event_sequence` | 2.52.80 | 1.24.4, 6.62.14, 3.8.1, 6.33.16, 4.11.65 | true |
| `A08` | 2 | `te` | `direct_factual` | 2.11.24, 2.11.26 | 1.77.17, 2.38.3, 2.8.22, 1.16.23, 2.64.78 | true |
| `A09` | 2 | `te` | `dharma_philosophy` | 2.109.10, 2.109.12 | 2.81.9, 5.52.6, 5.52.7, 2.112.10, 2.58.20 | true |
| `R01` | 3 | `en` | `location_geography` | 3.1.1, 3.15.1, 3.15.20 | 3.58.9, 2.56.19, 3.58.10, 3.9.11, 3.17.2 | true |
| `R02` | 3 | `en` | `character_relationship` | 3.18.19 | 3.18.22, 3.17.21, 3.17.22, 3.32.25, 3.17.6 | true |
| `R04` | 3 | `en` | `event_sequence` | 3.43.1, 3.49.16 | 1.40.23, 1.46.21, 7.45.5, 1.40.17, 1.40.16 | true |
| `R05` | 3 | `en` | `multi_verse` | 3.50.1, 3.51.1, 3.68.1 | 3.51.44, 3.51.46, 3.53.22, 3.50.22, 3.39.17 | true |
| `K01` | 4 | `en` | `location_geography` | 4.1.1, 4.28.1 | 3.72.12, 3.75.4, 4.1.3, 4.1.104, 3.72.20 | true |
| `K02` | 4 | `en` | `event_sequence` | 4.5.15, 4.5.16 | 6.131.39, 1.3.23, 4.4.29, 4.3.1, 1.3.24 | true |
| `K03` | 4 | `en` | `dharma_philosophy` | 4.18.1, 4.18.6, 4.18.18 | 4.19.12, 1.1.67, 7.34.33, 7.34.3, 4.17.1 | true |
| `K08` | 4 | `te` | `event_sequence` | 4.5.15, 4.5.16 | 5.21.20, 4.43.18, 1.1.61, 1.1.60, 7.34.27 | true |
| `K09` | 4 | `te` | `dharma_philosophy` | 4.18.1, 4.18.6, 4.18.18 | 1.1.62, 5.1.172, 2.14.3, 4.13.3, 7.99.16 | true |
| `S02` | 5 | `en` | `direct_factual` | 5.15.18 | 5.14.11, 6.31.12, 4.47.14, 5.17.24, 1.3.31 | true |
| `S03` | 5 | `en` | `event_sequence` | 5.30.1, 5.36.2 | 5.27.4, 5.27.8, 5.58.84, 5.58.85, 4.44.12 | true |
| `S05` | 5 | `en` | `dharma_philosophy` | 5.52.1, 5.52.13 | 7.10.28, 6.14.9, 5.52.2, 5.52.7, 5.52.4 | true |
| `S06` | 5 | `en` | `character_relationship` | 5.54.20, 5.65.1 | 5.53.8, 6.23.14, 5.54.6, 5.53.34, 5.55.1 | true |
| `S08` | 5 | `te` | `direct_factual` | 5.15.18 | 1.3.30, 6.31.10, 6.47.12, 5.14.11, 6.48.36 | true |
| `S09` | 5 | `te` | `event_sequence` | 5.38.67, 5.38.69 | 4.35.8, 7.13.37, 2.24.29, 7.102.15, 7.19.15 | true |
| `Y05` | 6 | `en` | `event_sequence` | 6.111.2, 6.111.18, 6.111.19 | 6.111.4, 6.71.87, 6.111.3, 6.22.5, 6.71.106 | true |
| `Y06` | 6 | `en` | `multi_verse` | 6.119.29, 6.121.1, 6.121.5, 6.121.10 | 3.37.20, 1.1.82, 3.37.15, 7.96.17, 7.45.7 | true |
| `Y08` | 6 | `te` | `dharma_philosophy` | 6.18.27, 6.18.33 | 6.86.32, 6.91.24, 1.1.62, 6.50.64, 1.67.25 | true |
| `Y09` | 6 | `te` | `direct_factual` | 6.107.1, 6.107.4 | 2.68.5, 3.11.80, 1.25.11, 1.25.12, 6.50.64 | true |
| `U04` | 7 | `en` | `multi_verse` | 7.49.1, 7.66.1, 7.66.7, 7.66.8 | 7.97.5, 7.99.2, 7.95.2, 2.61.17, 1.32.1 | true |
| `U09` | 7 | `te` | `event_sequence` | 7.97.15, 7.97.20 | 5.13.42, 3.45.37, 2.4.9, 7.60.6, 2.74.31 | true |
| `VR2_04` | 2 | `en` | `dharma_philosophy` | 2.100.25, 2.100.68 | 2.115.25, 2.71.1, 2.115.22, 2.115.1, 2.107.15 | true |
| `VR2_10` | 4 | `en` | `dharma_philosophy` | 4.38.1 | 4.26.41, 1.1.67, 4.27.26, 4.41.25, 4.37.34 | true |

### Representative Failure Analysis
- **B07 (en, Kāṇḍa 1, `multi_verse`)**: "How did Rama break Shiva's bow before Janaka and marry Sita in the presence of Agni?"
  - Expected: `1.67.15, 1.67.17, 1.73.25` | Retrieved: `1.71.17, 1.66.7, 1.67.2, 1.66.8, 7.21.42` | In-Scope: `true`
  - Lead Thesis: Retrieved evidence at Bāla Kāṇḍa 71.17 provides only partial alignment with your specific inquiry (unconfirmed query focus: breaking Shiva’s bow / wedding before Agni): "He (Sudhanva) sent me a message: 'give me the great bow of Siva and the lotuseyed maiden Sita'."
- **B08 (te, Kāṇḍa 1, `direct_factual`)**: "వాల్మీకి మహర్షి నారదుడిని సకల సద్గుణసంపన్నుడైన పురుషుని గురించి ఏమని అడిగారు?"
  - Expected: `1.1.1, 1.1.2` | Retrieved: `4.43.50, 2.45.3, 3.31.15, 7.17.22, 2.14.25` | In-Scope: `true`
  - Lead Thesis: ప్రస్తుత శోధనలో లభించిన Kiṣkindhā Kāṇḍa (43వ సర్గ, 50వ శ్లోకము) మరియు ఇతర శ్లోకాలు కేవలం ప్రాథమిక పద-సరిపోలికలు మాత్రమే; ఇవి మీ నిర్దిష్ట ప్రశ్నకు ప్రత్యక్ష ప్రామాణిక సమాధానముగా నిర్ధారించబడలేదు.
- **A01 (en, Kāṇḍa 2, `direct_factual`)**: "What were the two boons Kaikeyi demanded from King Dasharatha in Ayodhya Kanda?"
  - Expected: `2.11.24, 2.11.26` | Retrieved: `6.131.23, 2.34.26, 2.11.1, 2.107.6, 2.107.5` | In-Scope: `true`
  - Lead Thesis: Top-ranked lexical retrieval surfaced Yuddha Kāṇḍa 131.23, which only tangentially touches the query; within the retrieved set, Ayodhyā Kāṇḍa 107.6 aligns more closely (Thereafter, O tiger among men, your illustrious mother of fair complexion, under oath demanded of that best of men, king Dasaratha, the two boons, namely kingdom for you and…), though key query specifics remain only partially confirmed.
- **A04 (en, Kāṇḍa 2, `event_sequence`)**: "Who accompanied Rama up to the boat before Rama crossed the river with the boatmen?"
  - Expected: `2.52.80` | Retrieved: `1.24.4, 6.62.14, 3.8.1, 6.33.16, 4.11.65` | In-Scope: `true`
  - Lead Thesis: Retrieved evidence at Bāla Kāṇḍa 24.4 provides only partial alignment with your specific inquiry (unconfirmed query focus: boat / boatmen crossing): "'Be it so', said Viswamitra and paid respect to all those sages. And accompanied by them (Rama and Lakshmana), crossed the river flowing towards the sea."
- **A08 (te, Kāṇḍa 2, `direct_factual`)**: "కైకేయి దశరథ మహారాజును కోరిన రెండు వరాలు ఏమిటి?"
  - Expected: `2.11.24, 2.11.26` | Retrieved: `1.77.17, 2.38.3, 2.8.22, 1.16.23, 2.64.78` | In-Scope: `true`
  - Lead Thesis: వాల్మీకి రామాయణంలోని Bāla Kāṇḍa (77వ సర్గ, 17వ శ్లోకము) ఈ ప్రశ్నకు పాక్షికమైన ప్రస్తావన మాత్రమే అందిస్తున్నది; ప్రశ్నలోని అన్ని అంశాలు పూర్తిగా నిర్ధారించబడలేదు.
- **A09 (te, Kāṇḍa 2, `dharma_philosophy`)**: "సత్యము మరియు అహింస రాజధర్మంగా రాముడు అయోధ్యకాండలో ఏమి బోధించాడు?"
  - Expected: `2.109.10, 2.109.12` | Retrieved: `2.81.9, 5.52.6, 5.52.7, 2.112.10, 2.58.20` | In-Scope: `true`
  - Lead Thesis: వాల్మీకి రామాయణంలోని Ayodhyā Kāṇḍa (81వ సర్గ, 9వ శ్లోకము) ఆధారంగా ఈ ప్రశ్నకు ప్రామాణికమైన ప్రస్తావన లభించినది (అనుసంధాన శ్లోకములు: Ayodhyā Kāṇḍa 112.10, Ayodhyā Kāṇḍa 58.20).

---

## 8. Human Semantic Evaluation Protocol

Mechanical citation checks verify existence and structural accuracy, not semantic entailment. A stratified sample of **16 responses** (covering all 7 Kāṇḍas, English and Telugu queries, and any observed failures) has been exported to `evaluation/human_review.v2.json` for manual 1–5 rubric grading across Factual Correctness, Query Relevance, Evidence Coverage, Unsupported Claims, and Scholarly Language Quality.

---

## 9. Conversation & Corpus-Safety Suites (`scripts/testConversations.ts` & `scripts/testSafety.ts`)

The automated verification suites cover:
- Task 01: Isolated conversation persistence across server restarts, history limits, chronological ordering, `/api/query` & `/api/v1/ask` backward compatibility
- Task 02: Pronoun resolution (`he`/`she`/`there`), ordinary-word filtering, ambiguity detection, out-of-domain isolation
- Task 03: Ambiguity clarification without fabricated scholarly responses + brief clarification reply resolution
- Task 04: Per-conversation write serialization under 12 concurrent requests & atomic temp-file cleanup recovery
- Task 05 & 05.1: Subsequent-narrative & Sarga-boundary `next_verse` continuity, zero cross-topic historical citation leakage
- Task 06: Competing female character clarification, multi-Kāṇḍa topic transitions (`1 → 5 → 7`), explicit citation after unrelated history (`6.18.33 → 6.18.34`), and same-topic follow-ups without prior citations
- Task 07 (`npm run test:safety`): 85+ tests covering invalid citations, false premises, out-of-corpus subjects, valid 7-Kāṇḍa controls, and multi-turn conversation safety against stale/rejected history contamination

---

## 10. Known Limitations & Honest Assessment

1. **Telugu Translation Gap (Kāṇḍas 2–7)**: Because `teluguTranslation` is only populated in `1_bala.json`, Telugu natural-language queries targeting Ayodhyā through Uttara Kāṇḍas depend on cross-script phonetic matching against Sanskrit verses rather than native Telugu prose.
2. **Rule-Conservative False-Premise Scope**: Pre-retrieval false-premise validation targets explicit invalid references, out-of-corpus subjects, attested milestone contradictions, parental attributions, and unattested inter-character conflict claims; subtle uncurated semantic contradictions not anchored in these mechanisms may still depend on post-retrieval lexical/Kāṇḍa overlap checks.
3. **Next Engineering Priorities**:
   - Add curated Telugu lexical/translation enrichment for Kāṇḍas 2–7 or Telugu-to-Sanskrit concept glossaries.
   - Expand manual semantic audit scoring in `human_review.v2.json` alongside retrieval ranking improvements.
