# Ramayana AI Hydrogen — Task 08 Completion Report: Answer Quality Audit & Synthesis Reliability

**Roadmap Reference:** `docs/MASTER_ROADMAP.md` (Track A, Task 08)  
**Status:** Completed (Hard stop prior to Task 09)

---

## 1. Audit Findings (Pre-Task-08 Baseline)

Auditing all 16 stratified samples in `evaluation/human_review.v2.json` alongside `synthesizeScholarlyResponse()` in `src/server/ramayanaEngine.ts` at baseline commit `ff9ea1b` revealed five systematic synthesis defects:

1. **Irrelevant `THEMATIC_ANCHORS` Injection into `thesis`**: `THEMATIC_ANCHORS` narrative summaries were prepended to factual `thesis` answers even when they referenced unrelated episodes (e.g., `B01` receiving the Krauñca-bird episode `Bāla 2.15`, `A01` receiving Citrakūṭa/pādukā/Nandigrāma alongside `6.131.23`, and `U08` receiving Bāla genesis notes).
2. **Cross-Language English Leakage into Telugu Answers**: In Telugu (`te`) responses such as `R08` and `U08`, raw English `thematicNote` strings were concatenated directly onto Telugu `thesis` prose.
3. **Unqualified Authority & Confidence `0.99` on Weak/Mismatched Retrieval**: Every in-scope response emitted `confidence: 0.99` (`Math.min(0.99, ...)`). Wrong-Kāṇḍa or off-episode lexical hits (`B08` at `4.43.50`, `A01` at `6.131.23`, `K08` at `5.21.20`, `S01` at `6.118.7`, `S08` at `1.3.30`, `U08` at `1.4.3`, `Y08` at `6.86.32`) were presented as `"strongest primary textual locus"` or `"ప్రామాణికమైన ప్రస్తావన లభించినది"`.
4. **No Primary vs. Supplementary Evidence Separation**: Directly answering verses and tangential cross-Kāṇḍa parallels were merged into undifferentiated corroboration lists (`B01` treating `6.131.109` identically to `1.1.2`; `Y01` grouping `4.4.19` with `6.18.32–33`).
5. **Quotation Formatting Artifacts**: Dataset translations beginning or ending with literal quote marks (e.g., `6.18.32`, `1.24.4`, `1.66.8`) rendered doubled outer quotes (`""...""`) inside English exposition blocks.

---

## 2. Implemented Changes

- **`src/server/synthesisAudit.ts` (New)**:
  - Implements deterministic `auditSynthesisEvidence()` evaluating every retrieved citation (`Evidence[]`) against requested Kāṇḍas, non-framing character entities (`extractFocusEntities`, ignoring `"Valmiki"` when part of `"Valmiki Ramayana"`), body-level query-concept checks (`CONCEPT_CHECKS` excluding `sargaHeading` boilerplate), Bāla Sarga `3–4` epic-summary guards, and substantive phonetic/token overlap.
  - Classifies overall alignment (`direct` | `strong` | `partial` | `weak`), calibrates `confidence` across honest bands (`direct`: `0.95–0.98`, `strong`: `0.72–0.93`, `partial`: `0.42–0.68`, `weak`: `0.26–0.41`), and partitions `evidence` into `primaryEvidence` and `supplementaryEvidence` while preserving `response.citations` retrieval order for benchmark parity.
- **`src/server/ramayanaEngine.ts` (Updated)**:
  - Decoupled `THEMATIC_ANCHORS` notes from `synthesizeScholarlyResponse()` (retaining anchor retrieval boosts strictly for candidate discovery, never as factual prose).
  - Rewrote EN, TE, SA, and HI synthesis using `audit` tiers, separating `Primary Textual Witness` / `Closest Query-Aligned Passage (Partial Match)` / `Tentative Retrieval Match` from `Supplementary Corpus Parallels` / `Additional Retrieved Passages (Lexical Context Only)`, eliminating English leakage into Telugu, normalizing nested translation quotes (`normalizeQuoteText`), and preserving exact explicit citations & `next_verse` continuation.
- **`scripts/runEvaluation.ts` (Updated)**:
  - Added `actualConfidence` to `human_review*.json` samples and preserved completed manual `humanReview` rubric scores across evaluation re-runs when `actualLeadCitationId` and `actualThesis` remain unchanged.
- **`scripts/testSynthesis.ts` & `package.json` (Added)**:
  - Added `npm run test:synthesis` covering `B01`, `B07`, `B08`, `A01`, `A04`, `R08`, `K08`, `S01`, `S08`, `Y01`, `U01`, `U08`, explicit direct citations (`1.1.1`, `6.18.33`, `5.15.18` EN/TE), EN/TE `next_verse` continuity, and zero doubled-quote / invalid-citation-ID invariants across all 16 review samples.

---

## 3. Concrete Before-and-After Examples (`human_review.v2.json`)

| ID | Lang | Expected | Before Task 08 (`ff9ea1b`) | After Task 08 |
|---|---|---|---|---|
| **B01** | `en` | `1.1.1, 1.1.2` | `conf=0.99`. Thesis injected `", The genesis of the Ādikāvya... (Bāla 2.15)"` (Krauñca episode) and listed `6.131.109` as corroborating passage. | `conf=0.93` (`strong`). Clean direct thesis citing `1.1.2` (`Narada-Valmiki`); `6.131.109` separated under `Supplementary Corpus Parallels`; zero Krauñca leakage. |
| **A01** | `en` | `2.11.24, 2.11.26` | `conf=0.99`. Thesis injected `Citrakūṭa`, `pādukās`, `Nandigrāma` and declared `Yuddha Kāṇḍa 131.23` `"The strongest primary textual locus"`. | `conf=0.61` (`partial`). Flags `Yuddha Kāṇḍa 131.23` as tangential, elevates `Ayodhyā Kāṇḍa 107.6` & `107.5` (explicitly recounting Kaikeyī's two boons) into `Closest Query-Aligned Passage`, and discloses partial confirmation. |
| **B08** | `te` | `1.1.1, 1.1.2` | `conf=0.99`. Presented off-topic `Kiṣkindhā Kāṇḍa 43.50` as authoritative (`"ప్రామాణికమైన ప్రస్తావన లభించినది"`). | `conf=0.35` (`weak`). Qualifies `4.43.50` in Telugu as `"కేవలం ప్రాథమిక పద-సరిపోలికలు మాత్రమే; ఇవి మీ నిర్దిష్ట ప్రశ్నకు ప్రత్యక్ష ప్రామాణిక సమాధానముగా నిర్ధారించబడలేదు"` and notes unconfirmed entities (`Vālmīki`, `Nārada`). |
| **S01** | `en` | `5.1.1, 5.1.8, 5.1.40` | `conf=0.99`. Declared wrong-Kāṇḍa `Yuddha Kāṇḍa 118.7` `"The strongest primary textual locus"`, burying `5.1.8` & `5.1.1`. | `conf=0.61` (`partial`). Flags `Yuddha Kāṇḍa 118.7` as misaligned, elevates `Sundara Kāṇḍa 1.8` & `1.1` into Primary witness, and explicitly notes `"unconfirmed query focus: Hanumān’s vow before leaping to Laṅkā"` (`5.1.40`). |
| **U08** | `te` | `7.66.1, 7.66.7, 7.66.8` | `conf=0.99`. Presented `Bāla Kāṇḍa 4.3` as authoritative AND appended raw English Krauñca-bird `thematicNote` to Telugu `thesis`. | `conf=0.58` (`partial`). Flags `Bāla 4.3` as mismatched, elevates `Uttara Kāṇḍa 66.7` (Kuśa's naming) into Primary witness, notes `Lava` is unconfirmed, and contains zero English leakage. |
| **R08** | `te` | `3.37.13` | `conf=0.99`. Appended raw English `thematicNote` (`"Vālmīki’s inquiry... Mārīca’s dictum..."`) onto Telugu `thesis`. | `conf=0.93` (`strong`). Pure Telugu `thesis` citing `Araṇya Kāṇḍa 37.13` (`31.50`, `57.1`), zero English sentence leakage. |
| **Y01** | `en` | `6.18.27, 6.18.33` | `conf=0.99`. Injected generic Sargas `17–19` summary in `thesis` and mixed `4.4.19` with `6.18.32–33`. | `conf=0.93` (`strong`). Direct `thesis` citing `6.18.32` (`6.18.33`, `6.18.29`), clean quote formatting (no `""...""`), and `4.4.19`/`7.10.28` separated into `Supplementary Corpus Parallels`. |
| **K08** | `te` | `4.5.15, 4.5.16` | `conf=0.99`. Presented off-topic `Sundara Kāṇḍa 21.20` as authoritative proof. | `conf=0.38` (`weak`). Honestly qualifies `Kiṣkindhā 43.18` in Telugu as unconfirmed lexical similarity only (`Rāma` unconfirmed). |

---

## 4. Human Semantic Evaluation Summary (`evaluation/human_review.v2.json`, n = 16)

All 16 stratified samples (`B01, B07, B08, A01, A04, A08, R01, R08, K01, K08, S01, S08, Y01, Y08, U01, U08`) were manually graded against `exactExpectedVerseIds` and retrieved corpus verses:

- **Completed Samples:** `16 / 16` (`0` incomplete)
- **Mean Factual Correctness (1–5):** **`4.44`** (no response fabricates unsupported episodes; strong matches score `5`, honest partial/weak disclaimers score `4–5`)
- **Mean Query Relevance (1–5):** **`3.19`** (reflects preserved pre-Task-10 retrieval misses on `B07, B08, A04, A08, K08, Y08`)
- **Mean Evidence Coverage (1–5):** **`2.56`** (`29/91` retrieval misses remain untouched per Task 08 scope, deferred to Task 10)
- **Unsupported Claims Present:** **`0 / 16`** (`false` across all 16 samples)
- **Mean Scholarly Language & Transliteration Quality (1–5):** **`4.94`** (`15/16` scored `5`, `Y01` scored `4` due to corpus-level `6.18.32.englishSecondary` Gita Press verse-number offset)

---

## 5. Remaining Limitations & Next Roadmap Dependencies

1. **Retrieval Misses (`29/91` on v2, `27/70` on v1) & Lead Kāṇḍa Attribution (`74.7%`)**: Task 08 makes synthesis honest about weak or off-Kāṇḍa hits without altering retrieval ranking; fixing underlying ranking belongs to **Task 10**.
2. **Corpus Recension Alignment Offset (`Y01` `6.18.32.englishSecondary`)**: Parallel Gita Press English rendering on `6.18.32` reflects a verse-numbering offset in `data/kandas/6_yuddha.json`; auditing verse/recension metadata belongs to **Task 09**.
3. **Telugu Prose Coverage Asymmetry (Kāṇḍas 2–7)**: Native `teluguTranslation` prose remains limited to `322` verses in `1_bala.json`; Telugu enrichment belongs to **Task 11**.
4. **Explicit Reference Shorthand Minor Quirk**: While canonical citations (`1.1.1`, `6.18.33`, `5.15.18`) resolve at `100.0%` accuracy, omitted-Kāṇḍa shorthand `"Sundara Kanda 15.18"` triggers `Invalid Kāṇḍa number "15"` in `safetyValidator.ts` (`inspectExplicitReferences`). Kept unchanged in Task 08 to preserve Task 07's verified `100%` safety gate.
