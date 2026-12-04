# Ramayana AI Hydrogen — Evaluation & Conversation Reliability Framework (Task 06)

> **Master Plan**: See [`docs/MASTER_ROADMAP.md`](../docs/MASTER_ROADMAP.md) for the active two-track product & engineering roadmap, current baseline status (Tasks 01–07 completed), and benchmark policy.

## 1. Purpose & Scope

This evaluation suite measures the **factual accuracy, retrieval quality, conversational continuity, citation integrity, and corpus-groundedness** of the existing Ādikāvya / Ramayana AI Hydrogen system without replacing its retrieval architecture (`BM25F + SGNS + MLP + Thematic Anchors`) or introducing external LLMs.

All ground-truth verse IDs and summaries in `evaluation/benchmark.v1.json` were verified directly against the loaded raw corpus JSON files in `data/kandas/` (`1_bala.json` through `7_uttara.json`), never generated from `ramayanaEngine.query()`.

---

## 2. Corpus Representation & Known Asymmetries

- **Canonical Verse IDs**: `<kandaNumber>.<sarga>.<shloka>` (e.g., `1.1.1`, `6.18.33`, `7.97.15`).
- **Seven Kāṇḍas Indexed (`24,483` ślokas total)**:
  1. `1_bala.json` — Bāla Kāṇḍa (`bala`, 2,275 verses, 77 sargas)
  2. `2_ayodhya.json` — Ayodhyā Kāṇḍa (`ayodhya`, 4,385 verses, 119 sargas)
  3. `3_aranya.json` — Araṇya Kāṇḍa (`aranya`, 2,474 verses, 75 sargas)
  4. `4_kishkindha.json` — Kiṣkindhā Kāṇḍa (`kishkindha`, 2,488 verses, 67 sargas)
  5. `5_sundara.json` — Sundara Kāṇḍa (`sundara`, 2,906 verses, 68 sargas)
  6. `6_yuddha.json` — Yuddha Kāṇḍa (`yuddha`, 6,436 verses, 131 sargas)
  7. `7_uttara.json` — Uttara Kāṇḍa (`uttara`, 3,519 verses, 111 sargas)
- **Telugu Corpus Asymmetry**:
  Only `1_bala.json` currently contains populated `teluguTranslation` prose (`322` verses). `2_ayodhya.json` through `7_uttara.json` store Sanskrit in Telugu script (`sanskritTeluguScript`) with empty `teluguTranslation`, relying on phonetic canonicalization (`Telugu → Devanāgarī → IAST → phonetic canonical`) for retrieval and `sanskritTeluguScript` + `englishTranslation` fallback in response synthesis. Because of this asymmetry, English and Telugu metrics are reported independently.

---

## 3. Benchmark Dataset (`evaluation/benchmark.v1.json`)

- **Size**: `80` manually verified questions:
  - `70` answerable questions: exactly **`10` per Kāṇḍa** across all 7 Kāṇḍas (`7` English + `3` Telugu per Kāṇḍa).
  - `10` `insufficient_evidence` / unanswerable questions (`7` English + `3` Telugu), covering out-of-domain queries, Mahābhārata/non-Rāmāyaṇa episodes, non-existent verse citations, and unattested claims.
- **Eight Required Categories**:
  1. `direct_factual`
  2. `character_relationship`
  3. `event_sequence`
  4. `dharma_philosophy`
  5. `location_geography`
  6. `explicit_verse`
  7. `multi_verse`
  8. `insufficient_evidence`
- **Dual Ground-Truth Granularity**:
  - `exactExpectedVerseIds`: Canonical primary locus/loci directly answering the question.
  - `supportingVerseIds`: Adjacent or closely corroborating verses in the same episode that also legitimately support the answer.

---

## 4. Retrieval & Citation Metrics

Computed deterministically over the `70` answerable benchmark items (and `10` unanswerable items separately):

1. **Precision@k (`k = 1, 3, 5`)**:
   $$\text{P@}k = \frac{|\text{Retrieved}_{1..k} \cap \text{Expected}|}{k}$$
2. **Recall@5**:
   $$\text{Recall@5} = \frac{|\text{Retrieved}_{1..5} \cap \text{Expected}|}{|\text{Expected}|}$$
   (Also tracked as **Hit@5**: fraction of queries with at least one expected verse in top 5.)
3. **Mean Reciprocal Rank (MRR)**:
   $$\text{MRR} = \frac{1}{|Q|} \sum_{q \in Q} \frac{1}{\text{rank}_q}$$
   where $\text{rank}_q \in \{1..6\}$ is the rank of the first retrieved expected verse (`0` if absent).
4. **Exact vs. Supporting Match Reporting**:
   All core retrieval metrics (`P@1`, `P@3`, `P@5`, `Recall@5`, `MRR`) are reported twice:
   - **Strict Exact-Verse Match**: `Expected = exactExpectedVerseIds`
   - **Acceptable Supporting-Verse Match**: `Expected = exactExpectedVerseIds ∪ supportingVerseIds`
5. **Stratified Breakdowns**:
   - Recall@5 and MRR per Kāṇḍa (`1` through `7`)
   - Recall@5 and MRR per Language (`en`, `te`)
   - Direct Citation Accuracy (`explicit_verse` category — lead citation `citations[0]` matches `exactExpectedVerseIds`)
   - Insufficient-Evidence Rejection Accuracy (`inScope === false` on `insufficient_evidence` queries)

---

## 5. Citation Integrity & Groundedness: Mechanical vs. Human Evaluation

The framework strictly separates **automated mechanical checks** from **human semantic verification**:

### Automated Mechanical Checks (`scripts/runEvaluation.ts`)
- **Corpus Existence**: Every returned `citation.shloka.id` exists in `verseById` (`0` fabricated IDs).
- **Label & Structural Consistency**: `citationLabel` matches `${shloka.kandaName} ${shloka.sarga}.${shloka.shloka}`, and `shloka.id` matches `${shloka.kandaNumber}.${shloka.sarga}.${shloka.shloka}`.
- **Kāṇḍa Attribution Accuracy**: Retrieved lead/any citations match `expectedKandaNumber` on answerable items.
- **Language Detection & Script Consistency**: `detectedLanguage` matches benchmark `language` (`en` / `te`), and Telugu responses contain Telugu script in `thesis` / `exposition`.
- **Unsupported-Answer Failure Tracking**: Flags any `insufficient_evidence` item where the engine returned `inScope: true`.

### Human Semantic Verification (`evaluation/human_review.json`)
Automated overlap checks cannot verify whether generated prose accurately summarizes a verse without subtle over-claims or mistranslation. `scripts/runEvaluation.ts` generates `evaluation/human_review.json` containing sampled responses across all 7 Kāṇḍas, both languages, and observed failures with structured 1–5 / boolean rubrics for:
- **Factual Correctness** (1–5)
- **Relevance to Query** (1–5)
- **Evidence Coverage** (1–5)
- **Absence of Unsupported Claims** (boolean + notes)
- **Scholarly Language & Transliteration Quality** (1–5)

---

## 6. Conversation Reliability Regressions (`scripts/testConversations.ts`)

Extends the live HTTP + `ConversationManager` regression suite to verify:
- Multi-turn continuity & persistence across server restarts
- Male (`he`/`him`) and female (`she`/`her`) pronoun resolution
- Competing character ambiguity detection, clarification prompt, and user reply resolution
- Topic shifts across different Kāṇḍas (`Bāla` → `Sundara` → `Uttara`) with zero historical citation leakage
- Explicit verse citations after unrelated multi-turn history + Sarga-boundary `next_verse` continuity
- Subsequent-narrative continuity (`"What happened immediately after that?"`)
- Same-topic follow-ups where the latest in-scope assistant response has `citations: []` (safe handling, no crash, no cross-topic leakage)

---

## 7. Reproducibility

```bash
# 1. Run full deterministic benchmark & generate results.json, REPORT.md, human_review.json
npx tsx scripts/runEvaluation.ts

# 2. Run conversation reliability suite (with server running on http://localhost:3000)
npx tsx scripts/testConversations.ts phase1
# Restart server, then verify post-restart persistence:
npx tsx scripts/testConversations.ts phase2 <PERSIST_CHECK_ID>
```
