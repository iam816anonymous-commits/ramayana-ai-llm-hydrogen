# Ramayana AI Hydrogen — Master Product & Engineering Roadmap

**Document:** `docs/MASTER_ROADMAP.md`  
**Status:** Active master plan  
**Primary scripture:** Vālmīki Rāmāyaṇa — subject to corpus source and edition audit  
**Repository:** `https://github.com/iam816anonymous-commits/ramayana-ai-llm-hydrogen`  
**Development approach:** Incremental, benchmark-driven, two parallel product tracks

---

# 1. Vision

Build a trustworthy Rāmāyaṇa knowledge and reading ecosystem consisting of two connected products.

## Product A — Ramayana AI

A source-grounded AI research assistant that:

- Understands questions about the selected Rāmāyaṇa source.
- Retrieves relevant original verses.
- Explains characters, events, relationships, chronology, and philosophy.
- Provides verifiable citations for factual claims.
- Recognizes false premises and source/version ambiguity.
- Refuses unsupported questions instead of inventing answers.
- Maintains conversation continuity without treating conversation history as scriptural evidence.
- Eventually uses its own Rāmāyaṇa-specialized generative language model (only after evidence, retrieval, and claim-level verification gates are mature).

## Product B — Guided Ramayana Reading

A personal scripture-reading application (separate parallel track) that:

- Helps readers establish realistic weekly reading habits.
- Supports time-based, śloka-based, and flexible reading goals.
- Provides Sanskrit text (Devanāgarī and IAST), Telugu script, English and Telugu translations, and pratipadārtha word-by-word support.
- Tracks reading progress, bookmarks, and non-punitive streaks.
- Offers an optional contextual study companion scoped to the reader's active Sarga and Śloka.

---

# 2. Current Baseline & Audit State (Tasks 01–07 Completed)

## Completed Milestones

| Task | Title | Status | Key Deliverables |
|---|---|---|---|
| **Task 01** | Persistent Conversation Memory | **Completed** | `src/server/conversationManager.ts`, JSON persistence under `data/conversations/`, `/api/conversations/*`, preserved `/api/query` and `/api/v1/ask` contracts |
| **Task 02** | Follow-up Question Understanding | **Completed** | Character/place entity prioritization, pronoun resolution, ordinary-word filtering, ambiguity detection, topic-shift boundaries |
| **Task 03** | Clarification Flow | **Completed** | `ambiguous: true` short-circuit returning structured clarification prompts (`needsClarification: true`) without invoking the engine or fabricating scholarly answers |
| **Task 04** | Concurrency Safety & Startup Hygiene | **Completed** | Per-conversation serialized write queues, atomic writes with orphan temp cleanup, removal of unsolicited auto-submitted inquiry on startup/restore failure |
| **Task 05 & 05.1** | Evidence-Aware Follow-Up Retrieval & Topic Isolation | **Completed** | `next_verse` and `subsequent_narrative` continuity, active-topic-scoped citations with zero cross-topic leakage |
| **Task 06** | Evaluation & Reliability Benchmark | **Completed** | Immutable `evaluation/benchmark.v1.json` (80 items across 7 Kāṇḍas, EN & TE), `scripts/runEvaluation.ts`, `evaluation/REPORT.md` |
| **Task 07** | Corpus-Bound Answer Safety & False-Premise Validation | **Completed** | `src/server/safetyValidator.ts`, immutable `evaluation/benchmark.v2.json` (148 items: 91 answerable + 57 unanswerable), `scripts/testSafety.ts`, `evaluation/REPORT.v2.md` |

## Verified Baseline Metrics (Pre-Task 08)

- **Indexed Corpus (`data/kandas/*.json`)**: `24,483` ślokas across `7` Kāṇḍas (`1_bala.json` through `7_uttara.json`).
- **Benchmark v1 (`evaluation/benchmark.v1.json`, 80 items)**:
  - Direct Citation Accuracy (`explicit_verse`, n=14): **100.0% (14/14)**
  - Unanswerable Rejection Accuracy (n=10): **100.0% (10/10)** (up from 30.0% in Task 06)
  - Valid Question False-Rejection Rate: **0.0%**
  - Strict Exact Match: `Hit@5 = 60.0%`, `MRR = 0.4921`
  - Citations Verified: `364` (`0` fabricated IDs / `0` structural integrity errors)
- **Benchmark v2 (`evaluation/benchmark.v2.json`, 148 items: 91 answerable, 57 unanswerable)**:
  - Direct Citation Accuracy (`explicit_verse`, n=20): **100.0% (20/20)**
  - Unanswerable Rejection Accuracy (n=57): **100.0% (57/57)** (Invalid Reference `16/16`, False Premise `20/20`, Out-of-Corpus `17/17`, General Insufficient-Evidence `4/4`)
  - Valid Question False-Rejection Rate: **0.0% (0/91)**
  - Strict Exact Match: `Hit@5 = 67.0%`, `MRR = 0.5566`, `Lead Kāṇḍa Acc = 74.7%`
  - Citations Verified: `446` (`0` fabricated IDs / `0` structural integrity errors)

## Known Baseline Weaknesses & Honest Limitations

1. **Telugu Translation Gap (Kāṇḍas 2–7)**: Only `1_bala.json` currently contains populated `teluguTranslation` prose (`322` verses). `2_ayodhya.json` through `7_uttara.json` store empty `teluguTranslation` fields and depend on `sanskritTeluguScript` + cross-script phonetic canonicalization for Telugu retrieval and `sanskritTeluguScript` + `englishTranslation` fallback during response synthesis.
2. **Retrieval & Ranking Weaknesses**: `29 / 91` answerable items on `benchmark.v2.json` have `0` hits in the top 5 (`27 / 70` on v1), and Lead Kāṇḍa attribution accuracy is `74.7%` (`68/91`), causing off-episode or wrong-Kāṇḍa lead citations on several natural-language queries (e.g., `B08`, `A01`, `A04`, `A08`, `K01`, `K08`, `S01`, `S08`, `Y08`, `U08`).
3. **Synthesis & Thematic-Anchor Leakage**: `synthesizeScholarlyResponse()` in `src/server/ramayanaEngine.ts` injects broad `THEMATIC_ANCHORS` summaries into `thesis` even when they cover unrelated episodes (e.g., `B01` receiving Krauñca-vadha commentary alongside `1.1.2`, or `A01` receiving `6.131.23` lead citation with generic Ayodhyā summary prose), and does not separate primary directly-answering evidence from supplementary parallels or calibrate confidence when lead-passage relevance is weak.
4. **Pending Human Semantic Review**: `evaluation/human_review.json` and `evaluation/human_review.v2.json` still contain uncompleted (`null`) human rubric scores prior to Task 08.
5. **Claim-Level Verification Not Yet Implemented**: Current automated checks verify mechanical verse-ID existence and structural label consistency (`checkCitationMechanicalIntegrity`), not claim-by-claim semantic entailment between synthesized prose and cited ślokas.

---

# 3. Architectural Principles

- **3.1 Strict Corpus-Groundedness & Anti-Hallucination**: Every factual claim must be anchored in attested verses from the loaded corpus. When evidence is absent, invalid, or contradictory, the system must refuse rather than fabricate.
- **3.2 Conversation State vs. Scriptural Evidence Separation**: Conversation memory (`src/server/conversationManager.ts`) resolves pronouns, topic boundaries, and ambiguity, but prior dialogue turns never substitute for scriptural citations.
- **3.3 Explicit Source, Recension, and Edition Provenance**: Track and expose contributing corpus sources (`venkatreddy`, `iitk_shloka_dataset`, `gitapress`) and edition/recension boundaries transparently without silently conflating textual variants.
- **3.4 Multilingual & Multi-Script Fidelity**: Maintain lossless Devanāgarī ↔ IAST ↔ Telugu script phonetic alignment (`src/shared/linguistics.ts`) and disclose asymmetric translation coverage (`teluguTranslation` prose in Bāla Kāṇḍa only) honestly.
- **3.5 Safety & Refusal Precedence Over Fluency**: Pre-retrieval validation, explicit verse bounds checks, false-premise checks, and post-retrieval evidence guards take precedence over generating fluent answers.
- **3.6 Evidence-Before-Synthesis & Claim-Level Verification Gate**: Retrieval, structured evidence selection, and claim-level verification must precede narrative generation. Domain-specialized generative model work is gated behind these verification milestones.
- **3.7 Incremental, Benchmark-Driven Delivery**: Execute one roadmap task at a time with immutable historical benchmarks, targeted regression suites, and transparent reporting.

---

# 4. Track A — Ramayana AI Roadmap (Tasks 08–22)

## Phase A1 — Synthesis Quality, Provenance & Retrieval Foundations (Tasks 08–11)
- **Task 08 — Answer Quality Audit & Synthesis Reliability** *(Immediate Next Task)*
  - Audit all sampled outputs in `evaluation/human_review.v2.json` against raw corpus verses.
  - Decouple `THEMATIC_ANCHORS` from factual `thesis` assertions so unrelated narrative summaries are never injected as answers.
  - Separate primary textual evidence from supplementary corpus parallels, improve query-focused synthesis relevance and confidence calibration, maintain EN/TE coherence, complete `human_review.v2.json` semantic scores, add regression tests, and document concrete before-and-after examples.
- **Task 09 — Corpus Provenance, Recension Audit & Verse Metadata Integrity**
  - Audit verse counts, sarga bounds, source provenance (`venkatreddy`, `iitk_shloka_dataset`, `gitapress`), `sargaHeading`, and recension divergences across `data/kandas/*.json`.
- **Task 10 — Hybrid Retrieval Ranking Overhaul & Query-Focused Passage Scoring**
  - Address the `29/91` retrieval misses and `74.7%` lead Kāṇḍa attribution accuracy through improved Kāṇḍa/episode signal weighting, pratipadārtha/entity scoring, and query-intent alignment without regressing Task 07 safety (`0%` false rejection, `100%` unanswerable rejection).
- **Task 11 — Telugu Corpus Enrichment & Cross-Script Lexical Alignment**
  - Address the Kāṇḍas 2–7 `teluguTranslation` gap via curated Telugu lexical/concept glossaries and translation enrichment while keeping `en` and `te` metrics transparently stratified.

## Phase A2 — Structured Knowledge, Evidence Assembly & Claim Verification (Tasks 12–17)
- **Task 12 — Ramayana Structured Knowledge Graph & Entity-Relation Index**
  - Build a corpus-derived index of characters, epithets, genealogies, places, and chronological Sarga episodes.
- **Task 13 — Evidence-Unit Extraction & Multi-Verse Narrative Assembly**
  - Assemble coherent multi-verse evidence bundles for `multi_verse` and `event_sequence` inquiries.
- **Task 14 — Claim-Level Groundedness & Entailment Verification Gate**
  - Decompose synthesized claims and verify semantic support against cited ślokas before response emission.
- **Task 15 — Cross-Recension & Interpretive Divergence Handling**
  - Surface edition differences and textual variants explicitly when multiple recensions or commentaries diverge.
- **Task 16 — Conversational Reasoning & Deep Discourse Continuity**
  - Extend multi-turn comparative reasoning, episode-state tracking, and clarification UX while preserving strict topic-boundary isolation.
- **Task 17 — Expanded Benchmark v3 & Adversarial Red-Teaming Suite**
  - Introduce multi-hop, subtle false-premise, mixed-script, and extended multi-turn adversarial evaluations.

## Phase A3 — Ramayana-Specialized Generative Model Pipeline (Tasks 18–22)
*Strictly gated behind completion of Tasks 08–17 (evidence assembly, retrieval quality, provenance audit, and claim-level verification gate).*

- **Task 18 — Training Corpus Curation & Grounded Instruction-Citation Dataset**
  - Construct audited `(query, verified_evidence_bundle, grounded_response, refusal_label)` datasets derived strictly from verified corpus data.
- **Task 19 — Domain-Specialized Ramayana Tokenizer & Continual Pretraining Foundation**
  - Multilingual Sanskrit/IAST/Telugu/English tokenizer and base domain adaptation.
- **Task 20 — Evidence-Conditioned Fine-Tuning (SFT) with Citation Constraints**
  - Train the specialized generator to synthesize strictly from supplied evidence units with exact canonical citations.
- **Task 21 — Refusal Calibration & Verifier-in-the-Loop Alignment (DPO/RL)**
  - Align the model against false-premise compliance and unsupported extrapolation using the Task 14 claim verifier.
- **Task 22 — Production Model Serving, Latency Optimization & Deterministic Fallback**
  - Deploy the specialized generative engine behind the verification gate with automatic deterministic scholarly synthesis fallback.

---

# 5. Track B — Guided Ramayana Reading Roadmap (Phases R0–R7, Parallel Track)

Track B runs as an independent parallel product track sharing the verified corpus and linguistic utilities (`data/kandas/*.json`, `src/shared/linguistics.ts`, `src/shared/types.ts`) without altering Track A's safety gates or API contracts.

- **Phase R0 — Product & Reading UX Architecture**: Define reader journeys, goal models, and corpus integration contracts.
- **Phase R1 — Structured Reader Corpus & Sarga/Śloka Navigation Index**: Kāṇḍa → Sarga → Śloka browser with Sarga titles, verse counts, and reading time estimates.
- **Phase R2 — Reading Plans & Flexible Goal Engine**: Support time-based (e.g., 10 min/day), śloka-based (e.g., 5 ślokas/day), and flexible weekly reading schedules with non-punitive catch-up.
- **Phase R3 — Multi-Script Reading Surface**: Toggleable Devanāgarī, IAST, Telugu script, English translation, Telugu translation (where available), and pratipadārtha glosses.
- **Phase R4 — Progress, Bookmarks & Weekly Habit Streaks**: Local/persistent reading checkpoints, completion history, and weekly habit summaries.
- **Phase R5 — Guided Contextual Companion**: Optional inline "Ask about this Śloka / Sarga" bridge invoking Track A Ramayana AI with explicit passage anchoring.
- **Phase R6 — Audio Chanting Alignment & Memorization Aids**: Chandas/meter metadata, chanting playback alignment, and repetition tools.
- **Phase R7 — Personal Study Notes & Exportable Reading Journals**: Private verse reflections and Markdown/JSON journal export.

---

# 6. Benchmark Policy

1. **Immutable Benchmark Files**: `evaluation/benchmark.v1.json` (80 items) and `evaluation/benchmark.v2.json` (148 items) must **never** be modified retroactively to inflate scores. New benchmarks must be versioned as `v3+`.
2. **Corpus-First Ground Truth**: Expected verse IDs and reference summaries must be verified directly against `data/kandas/*.json`, never generated from engine outputs.
3. **Mandatory Metric Set**:
   - Exact & Supporting `Precision@1/3/5`, `Recall@5`, `Hit@5`, `MRR`
   - Direct Citation Accuracy (`explicit_verse`)
   - Disaggregated Safety Metrics (`invalid_citation`, `false_premise`, `out_of_corpus`, `insufficient_evidence`, `Valid Question False-Rejection Rate`, `Unsupported-Answer Rate`)
   - Citation Mechanical Integrity (`0` fabricated IDs, `0` structural errors)
   - Language-stratified (`en` vs. `te`) and Kāṇḍa-stratified (`1–7`) breakdowns
   - Human Semantic Evaluation (`human_review*.json`) covering Factual Correctness, Query Relevance, Evidence Coverage, Unsupported Claims, and Scholarly Language Quality.

---

# 7. Shared Infrastructure & Engineering Standards

- **Runtime & Tooling**: Node.js, TypeScript (`npm run lint`), Vite (`npm run build`), Express (`server.ts`), Windows-native and Linux-compatible CLI workflows (no Docker requirement).
- **Core Verification Commands**:
  - `npm run lint` (`tsc --noEmit`)
  - `npm run build` (`vite build`)
  - `npm run test:safety` (`tsx scripts/testSafety.ts`)
  - `npm run test:conversations` (`tsx scripts/testConversations.ts phase1` / `phase2`)
  - `npm run eval` (`tsx scripts/runEvaluation.ts` for v1)
  - `npx tsx scripts/runEvaluation.ts --benchmark evaluation/benchmark.v2.json` (for v2)
- **API Contract Stability**: `/api/query`, `/api/v1/ask`, `/api/conversations`, `/api/conversations/:id`, and `/api/conversations/:id/messages` must preserve backward-compatible request/response shapes.

---

# 8. Execution Rules & Mandatory Task Completion Report

1. **One Task at a Time**: Implement only the currently authorized roadmap task, then stop for user review before starting the next task.
2. **Audit Before Code**: Inspect all relevant implementation files, evaluation samples, and corpus entries before editing code.
3. **Smallest Safe Change**: Avoid unrequested rewrites; preserve all prior task invariants and safety guarantees.
4. **Mandatory Completion Report Format**: Every completed task report must include:
   - Task number and title
   - Objective
   - Files changed
   - Architecture or behavior changes
   - Implementation details
   - Human-review findings and before-and-after examples (when applicable)
   - Tests added and exact commands executed with actual observed outputs
   - Benchmark comparison (`v1` and `v2` before vs. after)
   - Remaining limitations and known risks
   - Commit reference (when committed)
   - Explicit completion status and hard-stop confirmation before the next task

---

# 9. Sequencing & Dependencies

```
Tasks 01–07 (Completed Baseline)
   └─▶ Task 08 (Answer Quality Audit & Synthesis Reliability)   [NEXT]
          └─▶ Task 09 (Corpus Provenance & Metadata Audit)
                 └─▶ Task 10 (Hybrid Retrieval Ranking Overhaul)
                        └─▶ Task 11 (Telugu Enrichment & Alignment)
                               └─▶ Tasks 12–14 (Knowledge Graph + Evidence Units + Claim Verifier)
                                      └─▶ Tasks 15–17 (Recensions + Deep Discourse + Benchmark v3)
                                             └─▶ Tasks 18–22 (Ramayana-Specialized Generative Model)

Parallel Track:
Shared Corpus & Linguistics ──▶ Track B Phases R0–R7 (Guided Ramayana Reading)
```

---

# 10. Immediate Next Task

**Task 08 — Answer Quality Audit and Synthesis Reliability**

Scope:
- Inspect `src/server/ramayanaEngine.ts` response synthesis and all sampled items in `evaluation/human_review.v2.json`.
- Fix irrelevant `THEMATIC_ANCHORS` injection into `thesis`, separate primary textual evidence from supplementary corpus parallels, improve query-relevant synthesis and confidence calibration, guard against presenting weak/off-topic matches as authoritative answers, preserve exact direct citations, maintain English and Telugu coherence, complete semantic grading in `evaluation/human_review.v2.json`, add focused regression tests, document before-and-after examples, and verify all build, safety, conversation, and v1/v2 evaluation suites.
- **Stop after Task 08** for user review before starting Task 09 or any later roadmap task.

---

# 11. Final Product Definition

When all roadmap phases are complete, **Ramayana AI Hydrogen** will deliver:
1. **Ramayana AI (Track A)**: A corpus-bound, citation-verified, claim-checked, multilingual Rāmāyaṇa scholarly assistant powered by a specialized evidence-conditioned generative model with deterministic fallback across all 7 Kāṇḍas.
2. **Guided Ramayana Reading (Track B)**: A multilingual, habit-centered scripture reading companion built on the same verified corpus, enabling sustainable daily/weekly engagement with optional source-grounded AI study assistance.
