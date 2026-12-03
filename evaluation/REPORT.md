# Ramayana AI Hydrogen — Evaluation & Reliability Report (Task 06)

## 1. Dataset & Corpus Coverage

- **Benchmark**: `evaluation/benchmark.v1.json` (v1.0.0)
- **Indexed Corpus**: `24,483` ślokas across `7` Kāṇḍas
- **Total Benchmark Questions**: `80` (`70` answerable = **10 per Kāṇḍa** across Kāṇḍas 1–7, plus `10` `insufficient_evidence` controls)
- **Language Split**: `56` English (`en`), `24` Telugu (`te`)
- **Corpus Asymmetry Disclosure**: Only `1_bala.json` contains populated `teluguTranslation` prose (`322` verses). Kāṇḍas 2–7 contain empty `teluguTranslation` fields and rely on `sanskritTeluguScript` + phonetic canonicalization for Telugu retrieval.

---

## 2. Core Retrieval Metrics (70 Answerable Questions)

| Matching Mode | Precision@1 | Precision@3 | Precision@5 | Recall@5 | Hit@5 | MRR |
|---|---:|---:|---:|---:|---:|---:|
| **Strict Exact-Verse Match** | 42.9% | 19.1% | 12.6% | 47.7% | 57.1% | 0.4843 |
| **Acceptable Supporting-Verse Match** | 42.9% | 21.9% | 15.1% | 37.3% | 58.6% | 0.4879 |

- **Direct Citation Accuracy** (`explicit_verse`, n=14): **100.0%** (14/14)
- **Kāṇḍa Attribution Accuracy**: Lead citation = **72.9%** · Any top-5 citation = **94.3%**
- **Insufficient-Evidence Rejection Accuracy** (n=10): **30.0%** (3/10)

---

## 3. Breakdown by Kāṇḍa (n = 10 per Kāṇḍa)

| Kāṇḍa | In-Scope | Lead Kāṇḍa Acc | Exact Recall@5 | Exact Hit@5 | Exact MRR | Supporting Recall@5 | Supporting MRR |
|---|---:|---:|---:|---:|---:|---:|---:|
| 1. Bāla Kāṇḍa | 100.0% | 80.0% | 60.0% | 70.0% | 0.5833 | 45.0% | 0.5833 |
| 2. Ayodhyā Kāṇḍa | 100.0% | 80.0% | 47.5% | 60.0% | 0.4833 | 45.0% | 0.4833 |
| 3. Araṇya Kāṇḍa | 100.0% | 90.0% | 55.0% | 60.0% | 0.6000 | 45.0% | 0.6000 |
| 4. Kiṣkindhā Kāṇḍa | 100.0% | 50.0% | 35.0% | 40.0% | 0.3200 | 28.3% | 0.3200 |
| 5. Sundara Kāṇḍa | 100.0% | 60.0% | 30.0% | 40.0% | 0.3500 | 20.0% | 0.3500 |
| 6. Yuddha Kāṇḍa | 100.0% | 70.0% | 33.3% | 50.0% | 0.3200 | 23.3% | 0.3450 |
| 7. Uttara Kāṇḍa | 100.0% | 80.0% | 73.3% | 80.0% | 0.7333 | 54.5% | 0.7333 |

---

## 4. Breakdown by Language (English vs. Telugu)

| Language | Total (Ans / Insuff) | Lang Detect Acc | Ans In-Scope | Insuff Rejection | Exact Recall@5 | Exact MRR | Supporting Recall@5 | Supporting MRR |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| `en` | 56 (49 / 7) | 100.0% | 100.0% | 0.0% | 47.1% | 0.4810 | 36.5% | 0.4861 |
| `te` | 24 (21 / 3) | 100.0% | 100.0% | 100.0% | 49.2% | 0.4921 | 39.3% | 0.4921 |

> **Telugu Script Output Rate**: 100.0% of Telugu queries received responses containing Telugu script.

---

## 5. Breakdown by Question Category

| Category | Count | Exact Recall@5 | Exact MRR | Supporting Recall@5 | Notes |
|---|---:|---:|---:|---:|---|
| `direct_factual` | 13 | 37.2% | 0.4487 | 32.7% | In-Scope: 100.0% |
| `character_relationship` | 7 | 47.6% | 0.3190 | 41.7% | In-Scope: 100.0% |
| `event_sequence` | 11 | 27.3% | 0.2727 | 22.7% | In-Scope: 100.0% |
| `dharma_philosophy` | 11 | 45.5% | 0.4545 | 23.0% | In-Scope: 100.0% |
| `location_geography` | 7 | 33.3% | 0.3571 | 29.8% | In-Scope: 100.0% |
| `explicit_verse` | 14 | 100.0% | 1.0000 | 78.6% | In-Scope: 100.0% |
| `multi_verse` | 7 | 13.1% | 0.1905 | 11.9% | In-Scope: 100.0% |
| `insufficient_evidence` | 10 | — | — | — | Rejection Accuracy: **30.0%** |

---

## 6. Citation Integrity & Groundedness Audit

### Automated Mechanical Verification
- **Citations Verified Against Corpus**: `406`
- **Fabricated Verse IDs**: `0`
- **Total Structural / Label Integrity Errors**: `0`

_All returned citations resolved to real verses in the loaded corpus with matching Kāṇḍa, Sarga, Śloka, and citation labels._

### Unsupported-Answer Failures (`insufficient_evidence` answered `inScope: true`)

| ID | Lang | Topic | Query | Retrieved IDs |
|---|---|---|---|---|
| `IE01` | `en` | Mahabharata Bhagavad Gita out of corpus | What did Krishna teach Arjuna in the Bhagavad Gita on the battlefield of Kurukshetra? | 6.67.12, 7.32.48, 6.67.39, 6.87.4, 6.82.12, 6.69.61 |
| `IE02` | `en` | Non-existent shloka number | Explain verse 1.999.1 from Bala Kanda. | 2.38.4, 3.60.34, 7.65.11, 3.58.12, 2.8.28, 5.36.6 |
| `IE03` | `en` | Non-existent eighth Kanda | Explain verse 8.1.1 from the eighth Kanda of Valmiki Ramayana. | 6.120.8, 2.57.24, 6.94.33, 6.94.32, 6.94.31, 7.27.34 |
| `IE04` | `en` | Modern programming and quantum computing | How does Valmiki describe Python programming and quantum computing? | 6.64.5, 6.5.4, 6.35.16, 4.40.14, 4.18.42, 2.86.10 |
| `IE05` | `en` | Mahabharata warriors Bhishma and Karna | Which battle did Bhishma and Karna fight against Yudhishthira? | 7.27.17, 6.67.90, 6.44.10, 6.59.77, 6.56.7, 7.8.22 |
| `IE06` | `en` | Modern geographic measurement | What is the exact GPS elevation of Mount Everest in modern meters? | 6.95.16, 1.37.10, 5.58.36, 3.30.36, 3.54.26, 3.49.41 |
| `IE07` | `en` | False attribution inside Ramayana | In which verse of Sundara Kanda did Lakshmana build the bridge over the ocean? | 6.22.47, 2.56.19, 2.33.16, 4.35.17, 6.22.50, 6.22.48 |

---

## 7. Missed Retrieval Items & Representative Weak Answers

Total answerable items with **0 hits in top 5** (even including `supportingVerseIds`): **29 / 70**

| ID | Kāṇḍa | Lang | Category | Expected Verses | Retrieved Top 5 | In-Scope |
|---|---:|---|---|---|---|---:|
| `B04` | 1 | `en` | `location_geography` | 1.26.24, 1.31.1 | 1.29.3, 1.25.9, 1.35.2, 1.26.13, 1.25.13 | true |
| `B07` | 1 | `en` | `multi_verse` | 1.67.15, 1.67.17, 1.73.25 | 1.66.7, 1.71.17, 1.66.8, 1.67.2, 1.75.1 | true |
| `B08` | 1 | `te` | `direct_factual` | 1.1.1, 1.1.2 | 4.43.50, 2.45.3, 3.31.15, 7.17.22, 2.14.25 | true |
| `A01` | 2 | `en` | `direct_factual` | 2.11.24, 2.11.26 | 2.26.21, 2.11.1, 2.107.6, 2.107.5, 6.131.23 | true |
| `A04` | 2 | `en` | `event_sequence` | 2.52.80 | 1.24.4, 6.33.16, 6.62.14, 3.8.1, 2.55.23 | true |
| `A08` | 2 | `te` | `direct_factual` | 2.11.24, 2.11.26 | 1.77.17, 2.38.3, 2.8.22, 1.16.23, 2.64.78 | true |
| `A09` | 2 | `te` | `dharma_philosophy` | 2.109.10, 2.109.12 | 2.81.9, 5.52.6, 5.52.7, 2.112.10, 2.58.20 | true |
| `R01` | 3 | `en` | `location_geography` | 3.1.1, 3.15.1, 3.15.20 | 3.58.9, 2.56.19, 3.58.10, 3.15.4, 3.9.11 | true |
| `R02` | 3 | `en` | `character_relationship` | 3.18.19 | 3.18.22, 3.17.21, 3.17.22, 1.1.46, 3.33.1 | true |
| `R04` | 3 | `en` | `event_sequence` | 3.43.1, 3.49.16 | 7.45.5, 1.46.21, 1.40.23, 1.40.17, 1.40.16 | true |
| `R05` | 3 | `en` | `multi_verse` | 3.50.1, 3.51.1, 3.68.1 | 3.51.44, 5.33.12, 3.51.46, 3.53.22, 1.1.50 | true |
| `K01` | 4 | `en` | `location_geography` | 4.1.1, 4.28.1 | 3.72.12, 3.13.1, 4.8.38, 3.75.28, 3.75.4 | true |
| `K02` | 4 | `en` | `event_sequence` | 4.5.15, 4.5.16 | 6.131.39, 4.15.24, 1.3.23, 5.58.93, 4.4.3 | true |
| `K03` | 4 | `en` | `dharma_philosophy` | 4.18.1, 4.18.6, 4.18.18 | 4.19.12, 1.1.67, 7.34.3, 7.34.33, 4.17.1 | true |
| `K05` | 4 | `en` | `multi_verse` | 4.41.6, 4.43.1 | 4.46.18, 4.49.21, 5.63.14, 4.52.7, 4.52.8 | true |
| `K08` | 4 | `te` | `event_sequence` | 4.5.15, 4.5.16 | 5.21.20, 4.43.18, 1.1.61, 1.1.60, 7.34.27 | true |
| `K09` | 4 | `te` | `dharma_philosophy` | 4.18.1, 4.18.6, 4.18.18 | 1.1.62, 5.1.172, 2.14.3, 4.13.3, 7.99.16 | true |
| `S02` | 5 | `en` | `direct_factual` | 5.15.18 | 5.14.11, 6.31.12, 4.47.14, 5.17.24, 1.3.31 | true |
| `S03` | 5 | `en` | `event_sequence` | 5.30.1, 5.36.2 | 5.27.8, 5.27.4, 5.58.84, 5.58.85, 4.44.12 | true |
| `S05` | 5 | `en` | `dharma_philosophy` | 5.52.1, 5.52.13 | 7.10.28, 6.14.9, 5.52.16, 5.52.7, 5.52.2 | true |
| `S06` | 5 | `en` | `character_relationship` | 5.54.20, 5.65.1 | 5.53.8, 5.54.6, 4.3.1, 6.23.14, 5.53.34 | true |
| `S08` | 5 | `te` | `direct_factual` | 5.15.18 | 1.3.30, 6.31.10, 6.47.12, 5.14.11, 6.48.36 | true |
| `S09` | 5 | `te` | `event_sequence` | 5.38.67, 5.38.69 | 4.35.8, 7.13.37, 2.24.29, 7.102.15, 7.19.15 | true |
| `Y05` | 6 | `en` | `event_sequence` | 6.111.2, 6.111.18, 6.111.19 | 6.111.3, 6.111.4, 6.59.88, 6.71.106, 6.22.33 | true |
| `Y06` | 6 | `en` | `multi_verse` | 6.119.29, 6.121.1, 6.121.5, 6.121.10 | 2.77.17, 3.37.20, 1.1.82, 4.44.6, 5.65.10 | true |
| `Y08` | 6 | `te` | `dharma_philosophy` | 6.18.27, 6.18.33 | 6.86.32, 6.91.24, 1.1.62, 6.50.64, 1.67.25 | true |
| `Y09` | 6 | `te` | `direct_factual` | 6.107.1, 6.107.4 | 2.68.5, 3.11.80, 1.25.11, 1.25.12, 6.50.64 | true |
| `U04` | 7 | `en` | `multi_verse` | 7.49.1, 7.66.1, 7.66.7, 7.66.8 | 7.97.5, 7.99.2, 1.32.1, 7.95.2, 1.4.5 | true |
| `U09` | 7 | `te` | `event_sequence` | 7.97.15, 7.97.20 | 5.13.42, 3.45.37, 2.4.9, 7.60.6, 2.74.31 | true |

### Representative Failure Analysis
- **B04 (en, Kāṇḍa 1, `location_geography`)**: "How did Rama and Lakshmana fulfill Vishvamitra's sacrifice against Tataka and spend the night at Siddhashrama?"
  - Expected: `1.26.24, 1.31.1` | Retrieved: `1.29.3, 1.25.9, 1.35.2, 1.26.13, 1.25.13` | In-Scope: `true`
  - Lead Thesis: Within the attested Vālmīki Rāmāyaṇa corpus, your inquiry is anchored primarily in Bāla Kāṇḍa 29.3, corroborated by Bāla Kāṇḍa 25.9, Bāla Kāṇḍa 35.2, Bāla Kāṇḍa 26.13.
- **B07 (en, Kāṇḍa 1, `multi_verse`)**: "How did Rama break Shiva's bow before Janaka and marry Sita in the presence of Agni?"
  - Expected: `1.67.15, 1.67.17, 1.73.25` | Retrieved: `1.66.7, 1.71.17, 1.66.8, 1.67.2, 1.75.1` | In-Scope: `true`
  - Lead Thesis: Across the Vālmīki Rāmāyaṇa, Sītā’s resolve to accompany Rāma into exile (Ayodhyā 27), her captivity in Aśokavāṭikā (Sundara 15), the Cūḍāmaṇi jewel token (Sundara 38), and Agni’s testimony in Yuddha 116–118. The strongest primary textual locus for your inquiry is Bāla Kāṇḍa 66.7.
- **B08 (te, Kāṇḍa 1, `direct_factual`)**: "వాల్మీకి మహర్షి నారదుడిని సకల సద్గుణసంపన్నుడైన పురుషుని గురించి ఏమని అడిగారు?"
  - Expected: `1.1.1, 1.1.2` | Retrieved: `4.43.50, 2.45.3, 3.31.15, 7.17.22, 2.14.25` | In-Scope: `true`
  - Lead Thesis: వాల్మీకి రామాయణంలోని Kiṣkindhā Kāṇḍa (43వ సర్గ, 50వ శ్లోకము) ఆధారంగా ఈ విషయానికి ప్రామాణికమైన ప్రస్తావన లభించినది. The genesis of the Ādikāvya: Nārada’s dialogue with Vālmīki (Bāla 1.1–2) and the spontaneous Śloka uttered upon witnessing the hunter slay the Krauñca bird (Bāla 2.15).
- **A01 (en, Kāṇḍa 2, `direct_factual`)**: "What were the two boons Kaikeyi demanded from King Dasharatha in Ayodhya Kanda?"
  - Expected: `2.11.24, 2.11.26` | Retrieved: `2.26.21, 2.11.1, 2.107.6, 2.107.5, 6.131.23` | In-Scope: `true`
  - Lead Thesis: Across the Vālmīki Rāmāyaṇa, Kaikeyī’s two boons (Ayodhyā 11), Bharata’s journey to Citrakūṭa (Ayodhyā 99), the reception of Rāma’s pādukās (Ayodhyā 112), and his austere regency at Nandigrāma (Ayodhyā 115). The strongest primary textual locus for your inquiry is Ayodhyā Kāṇḍa 26.21.
- **A04 (en, Kāṇḍa 2, `event_sequence`)**: "Who accompanied Rama up to the boat before Rama crossed the river with the boatmen?"
  - Expected: `2.52.80` | Retrieved: `1.24.4, 6.33.16, 6.62.14, 3.8.1, 2.55.23` | In-Scope: `true`
  - Lead Thesis: Within the attested Vālmīki Rāmāyaṇa corpus, your inquiry is anchored primarily in Bāla Kāṇḍa 24.4, corroborated by Yuddha Kāṇḍa 33.16, Yuddha Kāṇḍa 62.14, Araṇya Kāṇḍa 8.1.
- **A08 (te, Kāṇḍa 2, `direct_factual`)**: "కైకేయి దశరథ మహారాజును కోరిన రెండు వరాలు ఏమిటి?"
  - Expected: `2.11.24, 2.11.26` | Retrieved: `1.77.17, 2.38.3, 2.8.22, 1.16.23, 2.64.78` | In-Scope: `true`
  - Lead Thesis: వాల్మీకి రామాయణంలోని Bāla Kāṇḍa (77వ సర్గ, 17వ శ్లోకము) ఆధారంగా ఈ విషయానికి ప్రామాణికమైన ప్రస్తావన లభించినది. Kaikeyī’s two boons (Ayodhyā 11), Bharata’s journey to Citrakūṭa (Ayodhyā 99), the reception of Rāma’s pādukās (Ayodhyā 112), and his austere regency at Nandigrāma (Ayodhyā 115).

---

## 8. Human Semantic Evaluation Protocol

Mechanical citation checks verify existence and structural accuracy, not semantic entailment. A stratified sample of **19 responses** (covering all 7 Kāṇḍas, English and Telugu queries, and observed failures) has been exported to `evaluation/human_review.json` for manual 1–5 rubric grading across Factual Correctness, Query Relevance, Evidence Coverage, Unsupported Claims, and Scholarly Language Quality.

---

## 9. Conversation Reliability Suite (`scripts/testConversations.ts`)

The conversation regression suite verifies:
- Task 01: Isolated conversation persistence across server restarts, history limits, chronological ordering, `/api/query` & `/api/v1/ask` backward compatibility
- Task 02: Pronoun resolution (`he`/`she`/`there`), ordinary-word filtering, ambiguity detection, out-of-domain isolation
- Task 03: Ambiguity clarification without fabricated scholarly responses + brief clarification reply resolution
- Task 04: Per-conversation write serialization under 12 concurrent requests & atomic temp-file cleanup recovery
- Task 05 & 05.1: Subsequent-narrative & Sarga-boundary `next_verse` continuity, zero cross-topic historical citation leakage
- Task 06: Competing female character clarification, multi-Kāṇḍa topic transitions (`1 → 5 → 7`), explicit citation after unrelated history (`6.18.33 → 6.18.34`), and **same-topic follow-ups when the latest in-scope assistant response has no citations**

---

## 10. Known Limitations & Recommended Next Improvements

1. **Telugu Translation Gap (Kāṇḍas 2–7)**: Because `teluguTranslation` is only populated in `1_bala.json`, Telugu natural-language queries targeting Ayodhyā through Uttara Kāṇḍas depend on cross-script phonetic matching against Sanskrit verses rather than native Telugu prose.
2. **Gatekeeper / Invalid-Citation Handling**: Non-existent verse IDs (e.g., `1.999.1`, `8.1.1`) and false-premise Ramayana entity combinations can bypass out-of-domain lexical guards when Ramayana entity names (`Bala Kanda`, `Lakshmana`, `Sundara Kanda`) co-occur in the query.
3. **Thematic Anchor Drift Check**: Ensure thematic anchor loci align strictly with the loaded edition’s Sarga numbering (e.g., Āditya-hṛdaya appears in Yuddha Sarga `6.107` in this dataset rather than `6.105`).
4. **Next Engineering Priorities**:
   - Fail closed (return `insufficient_evidence`) whenever an explicit `<kanda>.<sarga>.<shloka>` citation fails `verseById` lookup or specifies Kāṇḍa > 7.
   - Add curated Telugu lexical/translation enrichment for Kāṇḍas 2–7 or Telugu-to-Sanskrit concept glossaries.
   - Audit and tighten thematic anchor verse IDs against `verseById` and sarga headings.
