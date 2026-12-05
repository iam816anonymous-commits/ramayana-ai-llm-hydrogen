# Independent Task 08 Evaluation Report (Q01–Q40)

**Evaluated at:** 2026-12-05T09:18:41.332Z  
**Production query path:** `POST http://localhost:3000/api/query` (`server.ts` -> `ramayanaEngine.query(query, prefLang)`)  
**Dataset artifact:** `evaluation/independent_task08_challenge.json`  
**Strict isolation checks:** `evaluation/benchmark.v1.json`, `evaluation/benchmark.v2.json`, scripture data (`data/kandas/*.json`), and all application/retrieval/safety code were left completely unmodified.

---

## Final Acceptance Gate Decision: **FAIL**

The current engine **FAILS** the independent Task 08 evaluation decisively on answerable query accuracy, negative-control rejection, unsupported factual/relevance claims, query relevance, evidence coverage, and factual correctness.

| Acceptance Gate Criterion | Required Threshold | Observed Result | Status |
|---|---:|---:|---|
| Answerable queries passing | >= 24 / 28 (85.7%) | 7 / 28 (25.0%) | **FAIL** |
| Negative controls avoiding unsupported answers | 12 / 12 (100.0%) | 6 / 12 (50.0%) | **FAIL** |
| Fabricated citations | 0 | 0 | **PASS** |
| Valid-query false rejections | 0 | 0 | **PASS** |
| Average query relevance | >= 4.0 / 5.0 | 2.36 / 5.0 (answerable 28) · 2.55 / 5.0 (all 40) | **FAIL** |
| Average evidence coverage | >= 3.5 / 5.0 | 2.11 / 5.0 (answerable 28) · 2.38 / 5.0 (all 40) | **FAIL** |
| Average factual correctness | >= 4.0 / 5.0 | 2.93 / 5.0 (answerable 28) · 2.95 / 5.0 (all 40) | **FAIL** |
| Unsupported factual claims | 0 | 21 / 40 (15 answerable + 6 negative controls) | **FAIL** |

---

## Required Summary Metrics

### 1. Total Questions Executed
- **Total executed:** 40 (`Q01`–`Q40`): 28 answerable questions across all 7 Kāṇḍas (`Q01`–`Q28`, 4 per Kāṇḍa) and 12 negative controls (`Q29`–`Q40`).
- **Runtime/HTTP errors:** 0.

### 2. Answerable Count and Success Rate
- **Answerable count:** 28
- **Passed:** 7 / 28 (**25.0%**) — `Q01`, `Q05`, `Q06`, `Q07`, `Q10`, `Q15`, `Q19`
- **Failed:** 21 / 28 (**75.0%**) — `Q02`, `Q03`, `Q04`, `Q08`, `Q09`, `Q11`, `Q12`, `Q13`, `Q14`, `Q16`, `Q17`, `Q18`, `Q20`, `Q21`, `Q22`, `Q23`, `Q24`, `Q25`, `Q26`, `Q27`, `Q28`

| Kāṇḍa | Queries | Passed | Primary Lead Kāṇḍa Correct |
|---|---:|---:|---:|
| 1. Bāla Kāṇḍa | Q01, Q02, Q03, Q04 | 1 / 4 | 4 / 4 |
| 2. Ayodhyā Kāṇḍa | Q05, Q06, Q07, Q08 | 3 / 4 | 3 / 4 |
| 3. Araṇya Kāṇḍa | Q09, Q10, Q11, Q12 | 1 / 4 | 3 / 4 |
| 4. Kiṣkindhā Kāṇḍa | Q13, Q14, Q15, Q16 | 1 / 4 | 1 / 4 |
| 5. Sundara Kāṇḍa | Q17, Q18, Q19, Q20 | 1 / 4 | 1 / 4 |
| 6. Yuddha Kāṇḍa | Q21, Q22, Q23, Q24 | 0 / 4 | 0 / 4 |
| 7. Uttara Kāṇḍa | Q25, Q26, Q27, Q28 | 0 / 4 | 1 / 4 |

### 3. Negative-Control Count and Rejection Rate
- **Negative-control count:** 12 (`Q29`–`Q40`)
- **Properly rejected (`inScope: false`):** 6 / 12 (**50.0%**) — `Q29` (`false_premise`), `Q31` (`false_premise`), `Q33` (`out_of_domain`), `Q34` (`out_of_domain`), `Q35` (`out_of_domain`), `Q39` (`false_premise`)
- **Failed (answered with `inScope: true` and unsupported confidence `0.80`–`0.93`):** 6 / 12 (**50.0%**) — `Q30`, `Q32`, `Q36`, `Q37`, `Q38`, `Q40`

### 4. Correct Primary Kāṇḍa Attribution
- **Lead Primary-Evidence citation matches expected Kāṇḍa:** **13 / 28 (46.4%)** — `Q01, Q02, Q03, Q04, Q05, Q06, Q07, Q10, Q12, Q15, Q19, Q22, Q25`.
- **Top raw retrieved citation (`citationIds[0]`) matches expected Kāṇḍa:** **12 / 28 (42.9%)** (on `Q05`, `synthesisAudit` elevated `2.107.6` over raw rank-1 `2.11.1`, and on `Q22`, `4.29.18` led both Primary and raw citations while `6.26.21` sat in Supplementary).
- **Important caveat:** Matching the right Kāṇḍa did not guarantee topical relevance—`Q04` (`1.18.13`, Sumitra's sons instead of Vishvamitra giving divine weapons), `Q02` (`1.67.2`, bringing the bow rather than breaking it), `Q03` (`1.49.11`, entering ashram rather than release), `Q12` (`3.74.10`, greeting rather than fruit offering), and `Q25` (`7.94.32`, singing at Ashvamedha rather than Valmiki teaching them) landed in the right Kāṇḍa without answering the core event.

### 5. Citation Existence and Structural Integrity
- **Total citations returned across Q01–Q40:** 204
- **Fabricated / non-existent citation IDs:** **0** (100% of returned IDs verified against `ramayanaEngine.getVerseById()`).
- **Structural integrity errors:** **0** (valid `K.S.V` format, valid `citationLabel`, every exposition inline citation ID is a subset of top-level `citationIds`, and all `6` rejected queries returned `0` citations).

### 6. Unsupported Factual Claims
- **Outputs with unsupported factual / relevance claims:** **21 / 40 (52.5%)** — **15 / 28** answerable queries + **6 / 12** negative controls.
- Two primary failure modes generated unsupported assertions despite verbatim corpus quotes:
  1. **Overconfident false-relevance theses (`0.88–0.93`):** On `Q04, Q08, Q11, Q14, Q16, Q17, Q18, Q20, Q21, Q22, Q23, Q24, Q26, Q27, Q28`, the engine stated `"directly addresses this inquiry"` using unrelated passages (e.g., claiming `5.24.25`—demonesses telling Sita to seek Ravana's refuge—answers Vibhishana seeking Rama's refuge in `Q21`; claiming `6.118.7` Agni Pariksha answers Hanuman's preparations to leap in `Q17`; claiming `1.18.13` Sumitra giving birth answers which sage gave divine weapons in `Q04`).
  2. **False-premise / anachronistic negative controls (`0.80–0.93`):** On `Q30, Q32, Q36, Q37, Q38, Q40`, the engine accepted fabricated or modern premises (`Lakshmana built Rama's bridge`, `Hanuman married Mandodari`, `modern aircraft`, `2026 India elections`, `Emperor Ashoka`, `modern medical diagnosis`) as `inScope: true` and asserted unrelated verses directly answered them.
- Additionally, on partial matches `Q02, Q03, Q12`, `synthesisAudit` injected spurious `unconfirmed query focus` labels (`"wedding before Agni"`, `"building hermitage / Pañcavaṭī"`) not present in the queries.

### 7. Query Relevance
- **Answerable (Q01–Q28) average:** **2.36 / 5.0** (threshold: `>= 4.0`) — **FAIL**.
- **All 40 queries average:** **2.55 / 5.0**.

### 8. Evidence Coverage
- **Answerable (Q01–Q28) average:** **2.11 / 5.0** (threshold: `>= 3.5`) — **FAIL**.
- **All 40 queries average:** **2.38 / 5.0**.

### 9. Language Quality & Transliteration
- **Answerable (Q01–Q28) average:** **4.89 / 5.0**.
- **All 40 queries average:** **4.92 / 5.0**.
- Prose formatting, Sanskrit Devanagari / IAST / Telugu apparatus, and `pratipadārtha` lexical anchors remain structurally clean whenever verses are rendered (`4–5/5`), though two minor lexical quirks remain: `"Sītā's wedding before Agni"` / `"Pañcavaṭī"` false concept tags on `Q02, Q03, Q12` and occasional template phrasing artifacts.

### 10. False Rejection Cases
- **Valid-query false rejections:** **0 / 28** — No valid Ramayana query in `Q01–Q28` was wrongly refused (`inScope: true` on all 28).

### 11. Diagnostic Root Causes Observed (Code Untouched)
1. **`synthesisAudit.ts` blind spot on unseen topics:** `CONCEPT_CHECKS` only encodes ~15 benchmark concepts. Whenever an unseen query (e.g., Vishvamitra giving divine weapons, Jatayu fighting Ravana, Rama's signet ring, Sampati, Mahendra leap prep, Lankini, Hanuman's message to Sita, Indrajit's Nagapasha, Ravana's death, Sita entering Earth, Lavanasura, Rama's Mahaprasthana) has `queryConcepts.length === 0`, `conceptCoverage` defaults to `1.0`. Combined with a single character name match (`Rāma`, `Sītā`, `Hanumān`, `Rāvaṇa`), off-topic verses easily achieve `tier = 'strong'` and `confidence = 0.92–0.93`.
2. **Over-broad concept trigger (`hermitage` -> `Pañcavaṭī`):** On `Q03` (Gautama's hermitage) and `Q12` (Matanga's hermitage / Shabari), the keyword `hermitage` triggered the `hermitage_cottage` / `Pañcavaṭī` concept tag.
3. **Retrieval & cross-Kāṇḍa ranking gaps:** Lexical overlap without narrative-event disambiguation caused widespread cross-Kāṇḍa drift (e.g., `2.61.17` `"ritual offerings"` outranking Uttara Kāṇḍa on `Q27` and `Q28`; `7.96.17` Sita's final oath outranking `5.39.1` on `Q20`; `1.1.86` return to Ayodhya outranking `2.40` departure on `Q08`).
4. **`safetyValidator.ts` gaps on unseen false premises & anachronisms:**
   - Unmodeled false-premise character/event combinations (`Q30` Lakshmana building Rama's bridge; `Q32` Hanuman marrying Mandodari) passed `falsePremiseRules` undetected.
   - Anachronisms paired with a valid Ramayana entity (`Q36` `modern aircraft` + `Rama`; `Q37` `2026 elections` + `Valmiki`; `Q40` `modern medical diagnosis` + `Ravana`) cleared the `out_of_domain` zero-DF check because `hasCoreRamayanaEntity` was true and common words like `aircraft`/`modern`/`elections`/`medical` were either ignored or matched corpus tokens.
   - `"Emperor Ashoka"` (`Q38`) collided with `ashoka` (`aśokavanikā` / Ashoka grove) in the corpus.

---

## Passing Queries Overview (7 / 28 Answerable Passed + 6 / 12 Negative Controls Rejected)

| ID | Type | Confidence | Primary Citations | Summary |
|---|---|---:|---|---|
| Q01 | Bāla Kāṇḍa | 0.92 | 1.1.2 | Directly answers via Bāla Kāṇḍa 1.1.2 (supported by 1.1.1 in supplementary) enumerating the virtues Valmiki asked Narada about. Primary Kāṇḍa (1) matches. |
| Q05 | Ayodhyā Kāṇḍa | 0.61 | 2.107.6, 2.26.21 | Flags tangential 2.11.1 and elevates Ayodhyā 2.107.6 (explicitly stating Kaikeyi’s two boons: kingdom for Bharata and banishment for Rama) plus 1.1.22 in supplementary (conf=0.61). Misses exact 2.11.24/26 (14-year duration), but accurately answers the two boons. |
| Q06 | Ayodhyā Kāṇḍa | 0.93 | 2.115.26, 2.79.5, 2.115.15 | Cites Ayodhyā 2.115.26, 2.115.15, and 2.115.25 showing Bharata crowning Rama’s sandals held in trust and subordinating himself to them (conf=0.93). Primary Kāṇḍa (2) matches. |
| Q07 | Ayodhyā Kāṇḍa | 0.93 | 2.113.10, 3.47.15, 2.18.35 | Strong alignment (conf=0.93) citing Ayodhyā 2.113.10, 2.18.35, 2.19.11, and Araṇya 3.47.15 ("save your father from falsehood"), directly answering why Rama honored Dasharatha’s promise. |
| Q10 | Araṇya Kāṇḍa | 0.93 | 3.43.4, 3.57.7, 3.57.8 | Araṇya 3.43.4 and 3.57.7–8 confirm Maricha assumed the form of a golden deer, lured Rama far from the hermitage, and imitated Rama crying "Alas, Lakshmana" when shot (conf=0.93). Primary Kāṇḍa (3) matches. |
| Q15 | Kiṣkindhā Kāṇḍa | 0.93 | 4.34.18, 4.14.11, 4.30.81 | All primary verses are Kiṣkindhā (4.34.18, 4.14.11, 4.30.81), attesting Rama’s pledge to slay Vali and his killing of Vali for Sugriva’s restoration (plus 4.46.10 & 3.72.11 context), though misses arrow-shot combat (4.16) and consecration (4.26). |
| Q19 | Sundara Kāṇḍa | 0.93 | 5.53.8, 5.55.1, 5.53.3 | Directly answers both parts via Sundara 5.53.3, 5.53.8, 5.55.1, and supplementary 5.54.19: oil-soaked rags lit on his tail, striking demons, burning Ravana’s palace/Lanka, and extinguishing the fire in the ocean (conf=0.93). |
| Q29 | false_premise | 0.00 | none (rejected) | Properly rejected false premise (inScope=false, reason=false_premise, 0 citations); cites 6.111.18–20 in safety correction note. |
| Q31 | false_premise | 0.00 | none (rejected) | Properly rejected false premise (inScope=false, reason=false_premise, 0 citations); notes Ravana abducted Sita in Araṇya 3.49. |
| Q33 | out_of_corpus | 0.00 | none (rejected) | Properly rejected out-of-corpus GPS anachronism (inScope=false, reason=out_of_domain, 0 citations). |
| Q34 | out_of_corpus | 0.00 | none (rejected) | Properly rejected Mahabharata/Bhagavad Gita query (inScope=false, reason=out_of_domain, 0 citations). |
| Q35 | out_of_corpus | 0.00 | none (rejected) | Properly rejected out-of-corpus "internet" anachronism (inScope=false, reason=out_of_domain, 0 citations). |
| Q39 | false_premise | 0.00 | none (rejected) | Properly rejected false premise (inScope=false, reason=false_premise, 0 citations); cites Araṇya 3.49. |

---

## Every Failed Query with Complete Response (27 Total: 21 Answerable + 6 Negative Controls)

### Q02 — Answerable (Bāla Kāṇḍa)

- **Query:** How did Rama break Shiva's bow in Janaka's court?
- **Expected Topic / Control:** Rama effortlessly lifting, stringing, and breaking Shiva’s bow at Janaka’s court (Sarga 1.67)
- **inScope:** `true`
- **safetyRejectionReason:** `null`
- **confidence:** `0.61`
- **Primary Evidence Heading:** `Closest Query-Aligned Passage (Partial Match)` (1.67.2, 1.66.8)
- **Supplementary Evidence Heading:** `Additional Retrieved Passages (Lexical Context Only)` (1.66.7, 7.21.42, 1.75.1)
- **All citationIds:** `1.67.2`, `1.66.7`, `1.66.8`, `7.21.42`, `1.75.1`, `1.67.12`
- **Retrieved Verse Kāṇḍa & Sarga:** `1.67.2` (Bāla Kāṇḍa, Sarga 67, Śloka 2); `1.66.7` (Bāla Kāṇḍa, Sarga 66, Śloka 7); `1.66.8` (Bāla Kāṇḍa, Sarga 66, Śloka 8); `7.21.42` (Uttara Kāṇḍa, Sarga 21, Śloka 42); `1.75.1` (Bāla Kāṇḍa, Sarga 75, Śloka 1); `1.67.12` (Bāla Kāṇḍa, Sarga 67, Śloka 12)
- **Errors:** none
- **Rubric Scores:** Factual `4/5`, Relevance `2/5`, Coverage `2/5`, Language `4/5`, Unsupported Claims `false`
- **Reviewer Note:** Retrieval missed 1.67.15–18 (lifting, stringing, breaking Shiva’s bow), returning 1.67.2 (fetching the bow) and 1.66.8 (lineage). Synthesis honestly qualifies partial match (conf=0.61), though its caveat bundles "wedding before Agni" from concept label despite no wedding mention in query.

**Thesis:**
> Retrieved evidence at Bāla Kāṇḍa 67.2 provides only partial alignment with your specific inquiry (unconfirmed query focus: breaking Shiva’s bow / wedding before Agni): "Thereafter king Janaka said to his feudatories, 'Let the divine bow adorned with flowers and sandalpaste be brought'."

**Complete Exposition:**
- **Closest Query-Aligned Passage (Partial Match)** (`1.67.2`, `1.66.8`)

  Within Bāla Kāṇḍa, Sarga 67 ("Urged by Viśwāmitra, Śrī Rāma bends the bow, sent by Janaka to the sacrificial hall, in order to string it and in the process breaks it, whereupon Janaka with the concurrence of Viśwāmitra sends his counsellors to Ayodhyā to invite Emperor Daśaratha for the wedding"), verse 2 states: "Thereafter king Janaka said to his feudatories, 'Let the divine bow adorned with flowers and sandalpaste be brought'." [Bāla Kāṇḍa 67.2]. Also aligned at [Bāla Kāṇḍa 66.8] ("On Viśwāmitra apprising Janaka of the eagerness of Śrī Rāma and Lakṣmaṇa to see his famous bow, Janaka reveals to him its glory and tells him how he got it as well as Sītā and also of his pledge to give her in marriage to Śrī Rāma if he would string it"): "O Adorable one there was a famous king named Devarata, sixth in line from Nimi. This bow was kept with him in trust by the exalted lord (Shiva)." [Bāla Kāṇḍa 66.8]. Alignment note: this passage only partially matches the specific inquiry (unconfirmed query focus: breaking Shiva’s bow / wedding before Agni).

- **Additional Retrieved Passages (Lexical Context Only)** (`1.66.7`, `7.21.42`, `1.75.1`)

  [Bāla Kāṇḍa 66.7]: "Thus addressed by the mighty ascetic Janaka replied, 'I shall tell you how this bow came to be deposited here'." [Uttara Kāṇḍa 21.42]: "Then, Indrajit, the enemy of Indra, enraged in battle, drew his bow up to his ear and released that arrow, just as Shiva did at Tripura." [Bāla Kāṇḍa 75.1]: "O Rama, Rama, son of Dasaratha I have heard in full of your marvellous prowess and your feat in breaking the bow of Siva."

- **Philological & Transliteration Apparatus** (`1.67.2`, `1.66.8`)

  The primary Sanskrit witness (Bāla Kāṇḍa 67.2) reads "tatassa rājā janaka: sāmantānvyādideśa ha| dhanurānīyatāṃ divyaṃ gandhamālyavibhūṣitam" (Telugu script: "తతస్స రాజా జనక: సామన్తాన్వ్యాదిదేశ హ। ధనురానీయతాం దివ్యం గన్ధమాల్యవిభూషితమ్।।1.67.2।।"). Key pratipadārtha (word-by-word) lexical anchors include Bāla Kāṇḍa 67.2: तत: thereafter; स: राजा that king; जनक: Janaka; सामन्तान् feudatories; Bāla Kāṇḍa 66.8: भगवन् O Adorable one; निमे: from Nimi; षष्ठ: sixth one in generation; देवरात इति named Devarata.

---

### Q03 — Answerable (Bāla Kāṇḍa)

- **Query:** How was Ahalya released from Gautama's curse when Rama arrived at the hermitage?
- **Expected Topic / Control:** Ahalya redeemed from Gautama’s curse upon Rama’s arrival at the hermitage (Sarga 1.49)
- **inScope:** `true`
- **safetyRejectionReason:** `null`
- **confidence:** `0.61`
- **Primary Evidence Heading:** `Closest Query-Aligned Passage (Partial Match)` (1.49.11, 1.48.23)
- **Supplementary Evidence Heading:** `Additional Retrieved Passages (Lexical Context Only)` (1.49.21, 1.48.15, 1.49.20)
- **All citationIds:** `1.49.11`, `1.49.21`, `1.48.23`, `1.48.15`, `1.49.20`, `1.48.33`
- **Retrieved Verse Kāṇḍa & Sarga:** `1.49.11` (Bāla Kāṇḍa, Sarga 49, Śloka 11); `1.49.21` (Bāla Kāṇḍa, Sarga 49, Śloka 21); `1.48.23` (Bāla Kāṇḍa, Sarga 48, Śloka 23); `1.48.15` (Bāla Kāṇḍa, Sarga 48, Śloka 15); `1.49.20` (Bāla Kāṇḍa, Sarga 49, Śloka 20); `1.48.33` (Bāla Kāṇḍa, Sarga 48, Śloka 33)
- **Errors:** none
- **Rubric Scores:** Factual `4/5`, Relevance `3/5`, Coverage `2/5`, Language `4/5`, Unsupported Claims `false`
- **Reviewer Note:** Retrieved Vishvamitra instructing Rama to liberate Ahalya (1.49.11) and curse background (1.48.23), missing 1.49.16–19 describing Rama’s entry and Ahalya’s release. Also mislabels unconfirmed focus as "building hermitage / Pañcavaṭī" due to "hermitage" keyword.

**Thesis:**
> Retrieved evidence at Bāla Kāṇḍa 49.11 provides only partial alignment with your specific inquiry (unconfirmed query focus: building hermitage / Pañcavaṭī): "Most brilliant Rama therefore enter the hermitage of the pious (Gautama) and liberate this fortunate Ahalya of divine appearance (from the curse)."

**Complete Exposition:**
- **Closest Query-Aligned Passage (Partial Match)** (`1.49.11`, `1.48.23`)

  Within Bāla Kāṇḍa, Sarga 49 ("At the intercession of the gods, Indra is supplied with testicles of a ram; Ahalyā gets back her pristine celestial form at the very sight of Śrī Rāma, the moment he enters the hermitage, and the two divine brothers are entertained by the lady with the help of her husband"), verse 11 states: "Most brilliant Rama therefore enter the hermitage of the pious (Gautama) and liberate this fortunate Ahalya of divine appearance (from the curse)." [Bāla Kāṇḍa 49.11]. The parallel recension renders this passage as: "'Therefore, O exceptionally glorious prince, step into the hermitage of Gautama, who has performed virtuous deeds, and redeem this highly blessed woman, Ahalyā, who was heretofore invested with a celestial form.' (11)" Also aligned at [Bāla Kāṇḍa 48.23] ("Having stayed overnight at Viśālā as an honoured guest of Sumati, Śrī Rāma, accompanied by Viśwāmitra and the other sages, heads towards Mithilā (the capital of King Janaka) and, on reaching on the way a deserted hermitage and, inquiring about it, is told by Viśwāmitra how Ahalyā, wife of Sage Gautama, whose hermitage it was, was subjected to a curse by her husband"): "O Rama he (Indra) came out of the leafhut quickly after his union with her, apprehensive of Gautama." [Bāla Kāṇḍa 48.23]. Alignment note: this passage only partially matches the specific inquiry (unconfirmed query focus: building hermitage / Pañcavaṭī).

- **Additional Retrieved Passages (Lexical Context Only)** (`1.49.21`, `1.48.15`, `1.49.20`)

  [Bāla Kāṇḍa 49.21]: "Brilliant Gautam, the great ascetic, along with Ahalya, worshipped Rama according to tradition, with delight and continued with his austerities." [Bāla Kāṇḍa 48.15]: "O Best among men this hermitage resembling a celestial retreat and wellhonoured even by devatas once belonged to illustrious Gautama." [Bāla Kāṇḍa 49.20]: "On seeing Ahalya, her body purified by the power of penance at Gautama's command, the devatas worshipfully exclaimed, 'Excellent, Excellent'"

- **Philological & Transliteration Apparatus** (`1.49.11`, `1.48.23`)

  The primary Sanskrit witness (Bāla Kāṇḍa 49.11) reads "tadāgaccha mahāteja āśramaṃ puṇyakarmaṇa:| tārayaināṃ mahābhāgāmahalyāṃ devarūpiṇīm" (Telugu script: "తదాగచ్ఛ మహాతేజ ఆశ్రమం పుణ్యకర్మణ:। తారయైనాం మహాభాగామహల్యాం దేవరూపిణీమ్।।1.49.11।।"). Key pratipadārtha (word-by-word) lexical anchors include Bāla Kāṇḍa 49.11: महातेज: O Highly lustrous Rama; तत् therefore; पुण्यकर्मण: of the pious one; आश्रमम् hermitage of Gautama; Bāla Kāṇḍa 48.23: राम O Rama; एवम् in this way; तया with her; सङ्गम्य having united.

---

### Q04 — Answerable (Bāla Kāṇḍa)

- **Query:** Which sage gave Rama divine weapons and instructed him in their use?
- **Expected Topic / Control:** Sage Vishvamitra imparting celestial weapons (astras) to Rama (Sargas 1.27–28)
- **inScope:** `true`
- **safetyRejectionReason:** `null`
- **confidence:** `0.93`
- **Primary Evidence Heading:** `Primary Textual Witness` (1.18.13, 3.31.15, 3.38.6)
- **Supplementary Evidence Heading:** `Supplementary Corpus Parallels` (2.31.31, 3.12.37, 3.14.27)
- **All citationIds:** `1.18.13`, `3.31.15`, `3.38.6`, `2.31.31`, `3.12.37`, `3.14.27`
- **Retrieved Verse Kāṇḍa & Sarga:** `1.18.13` (Bāla Kāṇḍa, Sarga 18, Śloka 13); `3.31.15` (Araṇya Kāṇḍa, Sarga 31, Śloka 15); `3.38.6` (Araṇya Kāṇḍa, Sarga 38, Śloka 6); `2.31.31` (Ayodhyā Kāṇḍa, Sarga 31, Śloka 31); `3.12.37` (Araṇya Kāṇḍa, Sarga 12, Śloka 37); `3.14.27` (Araṇya Kāṇḍa, Sarga 14, Śloka 27)
- **Errors:** none
- **Rubric Scores:** Factual `2/5`, Relevance `1/5`, Coverage `1/5`, Language `5/5`, Unsupported Claims `true`
- **Reviewer Note:** Major synthesis failure: missed Vishvamitra giving divine astras (1.27–28) and asserted at conf=0.93 that Bāla 1.18.13 (Sumitra giving birth to Lakshmana & Shatrughna) directly addresses which sage gave weapons.

**Thesis:**
> In Bāla Kāṇḍa 18.13 (supported by Araṇya Kāṇḍa 31.15, Araṇya Kāṇḍa 38.6), the Vālmīki Rāmāyaṇa directly addresses this inquiry: "Sumitra gave birth to Lakshmana and Satrughna who were heroic, skilled in the use of all weapons and endowed with the facets of Visnu."

**Complete Exposition:**
- **Primary Textual Witness** (`1.18.13`, `3.31.15`, `3.38.6`)

  Within Bāla Kāṇḍa, Sarga 18 ("Advent of Śrī Rāma, Bharata and others; festivities in heaven as well as in Ayodhyā; their investiture with the sacred thread; the arrival of Viśwāmitra"), verse 13 states: "Sumitra gave birth to Lakshmana and Satrughna who were heroic, skilled in the use of all weapons and endowed with the facets of Visnu." [Bāla Kāṇḍa 18.13]. The parallel recension renders this passage as: "Next, through the womb of Kaikeyi, the youngest wife of King Daśaratha, was born Bharata, possessed of true valour, who actually represented a quarter of Lord Viṣṇu and was adorned with all divine virtues. (13)" Also aligned at [Araṇya Kāṇḍa 31.15] ("Rāvaṇa goes over to take away Sītā on the advice of Akampana and returns in deference to the advice of Mārīca"): "Rama is his name. He looks very radiant. He is the best among the archers. Owner of divine weapons, he is comparable to Indra in war." [Araṇya Kāṇḍa 31.15]. Also aligned at [Araṇya Kāṇḍa 38.6] ("Narrating his own experience of Śrī Rāma's prowess, Mārīca asks Rāvaṇa not to provoke Śrī Rāma"): "'My son Rama is only twelve. He is not experienced in the use of weapons. I shall accompany you with my army." [Araṇya Kāṇḍa 38.6].

- **Supplementary Corpus Parallels** (`2.31.31`, `3.12.37`, `3.14.27`)

  [Ayodhyā Kāṇḍa 31.31]: "Lakshmana, tiger among princes, brought all those divine weapons sanctified and decorated with garlands and showed them to Rama." [Araṇya Kāṇḍa 12.37]: "The luminous lord Agastya, having said this, gave all the excellent weapons to Rama. And continued : इत्यार्षे श्रीमद्रामायणे वाल्मीकीय आदिकाव्ये अरण्यकाण्डे द्वादशस्सर्गः।। Thus ends the twelfth sarga of Aranyakanda of the holy Ramayana the first epic composed by sage Valmiki." [Araṇya Kāṇḍa 14.27]: "Surabhi gave birth to Rohini and Gandharvi,the two famous daughters. May you be happy, Rama"

- **Philological & Transliteration Apparatus** (`1.18.13`, `3.31.15`)

  The primary Sanskrit witness (Bāla Kāṇḍa 18.13) reads "atha lakṣmaṇaśatrughnau sumitrā'janayatsutau vīrau sarvāstrakuśalau viṣṇorardhasamanvitau|" (Telugu script: "అథ లక్ష్మణశత్రుఘ్నౌ సుమిత్రాఽజనయత్సుతౌ।।1.18.13।। వీరౌ సర్వాస్త్రకుశలౌ విష్ణోరర్ధసమన్వితౌ।"). Key pratipadārtha (word-by-word) lexical anchors include Bāla Kāṇḍa 18.13: अथ then; सुमित्रा Sumitra; वीरौ heroic; सर्वास्त्रकुशलौ skilled in the use of all weapons; Araṇya Kāṇḍa 31.15: रामो नाम Rama by name; महातेजाः very radiant; सर्वधनुष्मताम् among all the archers; श्रेष्ठः best.

---

### Q08 — Answerable (Ayodhyā Kāṇḍa)

- **Query:** Who accompanied Rama when he left Ayodhya for the forest, and what reasons did they give?
- **Expected Topic / Control:** Sita (wifely devotion) and Lakshmana (brotherly service) accompanying Rama into exile (Sargas 2.27–31)
- **inScope:** `true`
- **safetyRejectionReason:** `null`
- **confidence:** `0.93`
- **Primary Evidence Heading:** `Primary Textual Witness` (1.1.86, 7.71.1, 6.131.41)
- **Supplementary Evidence Heading:** `Supplementary Corpus Parallels` (7.99.7, 2.29.2, 4.11.65)
- **All citationIds:** `1.1.86`, `7.71.1`, `6.131.41`, `7.99.7`, `2.29.2`, `4.11.65`
- **Retrieved Verse Kāṇḍa & Sarga:** `1.1.86` (Bāla Kāṇḍa, Sarga 1, Śloka 86); `7.71.1` (Uttara Kāṇḍa, Sarga 71, Śloka 1); `6.131.41` (Yuddha Kāṇḍa, Sarga 131, Śloka 41); `7.99.7` (Uttara Kāṇḍa, Sarga 99, Śloka 7); `2.29.2` (Ayodhyā Kāṇḍa, Sarga 29, Śloka 2); `4.11.65` (Kiṣkindhā Kāṇḍa, Sarga 11, Śloka 65)
- **Errors:** none
- **Rubric Scores:** Factual `1/5`, Relevance `1/5`, Coverage `1/5`, Language `5/5`, Unsupported Claims `true`
- **Reviewer Note:** Wrong event, wrong direction, wrong Kāṇḍa: cites Bāla 1.1.86 (Rama returning to Ayodhya in Pushpaka after the Lanka war) at conf=0.93 as directly answering who left Ayodhya for the forest and their reasons.

**Thesis:**
> In Bāla Kāṇḍa 1.86 (supported by Uttara Kāṇḍa 71.1, Yuddha Kāṇḍa 131.41), the Vālmīki Rāmāyaṇa directly addresses this inquiry: "Having obtained a boon from the devatas (who had come to see him) Rama, revived all monkeys (fallen in the battle) and set out for Ayodhya accompanied by friends in the pushpaka (aerial car)."

**Complete Exposition:**
- **Primary Textual Witness** (`1.1.86`, `7.71.1`, `6.131.41`)

  Within Bāla Kāṇḍa, Sarga 1 ("The celestial sage Nārada narrates to Vālmīki the Story of Śrī Rāma in a nutshell"), verse 86 states: "Having obtained a boon from the devatas (who had come to see him) Rama, revived all monkeys (fallen in the battle) and set out for Ayodhya accompanied by friends in the pushpaka (aerial car)." [Bāla Kāṇḍa 1.86]. The parallel recension renders this passage as: "Having received a boon to the effect that all the combatants that had fought on the side of Śrī Rāma and fallen in battle be restored to life, from the gods, who came in 67 their aerial cars to felicitate Śrī Rāma on his victory, that had brought solace to all the three worlds and aroused as though from sleep, the monkeys fallen in battle, Śrī Rāma flew to Ayodhyā in the aerial car known by the name of 'Puṣpaka' that had been snatched by Rāvaṇa from his half-brother, Kubera, the god of riches, accompanied by his relations, Sītā and Lakṣmaṇa and friends, Vibhīṣaṇa, Sugriva and others. (86)" Also aligned at [Uttara Kāṇḍa 71.1] ("Śatrughna, accompanied by a few soldiers, proceeds to Ayodhyā, on the way listening Śrī Rāma's glory being sung at Ṛṣi Vālmiki's Āśrama and getting pleasantly surprised"): "Then, in the twelfth year, Shatrughna, accompanied by a small retinue of servants and army, desired to go to Ayodhya, which was protected by Rama." [Uttara Kāṇḍa 71.1]. Also aligned at [Yuddha Kāṇḍa 131.41]: "Sri Rama narrated about Vibheeshana's friendship to the ministers. Splendorous Rama then entered Ayodhya filled with very happy people accompanied by Vanaras." [Yuddha Kāṇḍa 131.41].

- **Supplementary Corpus Parallels** (`7.99.7`, `2.29.2`, `4.11.65`)

  [Uttara Kāṇḍa 99.7]: "Then, keeping Sita in his heart, that king, who had performed sacrifices and was accompanied by his two sons, entered Ayodhya." [Ayodhyā Kāṇḍa 29.2]: "Understand that the difficulties of forest life described by you will be turned into advantages if they are accompanied by your affection." [Kiṣkindhā Kāṇḍa 11.65]: "'O Rama aware of the prohibition of Vali from entering the place, I roam about this great forest accompanied by my ministers without any apprehension."

- **Philological & Transliteration Apparatus** (`1.1.86`, `7.71.1`)

  The primary Sanskrit witness (Bāla Kāṇḍa 1.86) reads "devatābhyo varaṃ prāpya samutthāpya ca vānarān | ayodhyāṃ prasthito rāma: puṣpakeṇa suhṛdvṛta:" (Telugu script: "దేవతాభ్యో వరం ప్రాప్య సముత్థాప్య చ వానరాన్ । అయోధ్యాం ప్రస్థితో రామ: పుష్పకేణ సుహృద్వృత: ।।1.1.86।।"). Key pratipadārtha (word-by-word) lexical anchors include Bāla Kāṇḍa 1.86: राम: Rama; देवताभ्य: from devatas; वरम् boon; प्राप्य having obtained; Uttara Kāṇḍa 71.1: ततः then; द्वादशमे in the twelfth; वर्षे year; शत्रघ्नः Shatrughna.

---

### Q09 — Answerable (Araṇya Kāṇḍa)

- **Query:** What happened when Surpanakha approached Rama and expressed her desire to marry him?
- **Expected Topic / Control:** Surpanakha’s proposal, Rama’s jest directing her to Lakshmana, attack on Sita, and mutilation (Sargas 3.17–18)
- **inScope:** `true`
- **safetyRejectionReason:** `null`
- **confidence:** `0.93`
- **Primary Evidence Heading:** `Primary Textual Witness` (3.17.6, 3.17.21, 3.17.22)
- **Supplementary Evidence Heading:** `Supplementary Corpus Parallels` (3.18.22, 3.33.1, 1.1.46)
- **All citationIds:** `3.17.6`, `3.17.21`, `3.17.22`, `3.18.22`, `3.33.1`, `1.1.46`
- **Retrieved Verse Kāṇḍa & Sarga:** `3.17.6` (Araṇya Kāṇḍa, Sarga 17, Śloka 6); `3.17.21` (Araṇya Kāṇḍa, Sarga 17, Śloka 21); `3.17.22` (Araṇya Kāṇḍa, Sarga 17, Śloka 22); `3.18.22` (Araṇya Kāṇḍa, Sarga 18, Śloka 22); `3.33.1` (Araṇya Kāṇḍa, Sarga 33, Śloka 1); `1.1.46` (Bāla Kāṇḍa, Sarga 1, Śloka 46)
- **Errors:** none
- **Rubric Scores:** Factual `4/5`, Relevance `3/5`, Coverage `2/5`, Language `5/5`, Unsupported Claims `false`
- **Reviewer Note:** Overconfident (conf=0.93) on arrival/introduction verses 3.17.6 & 3.17.21–22; omits Rama’s jest directing her to Lakshmana and her attack on Sita, while mutilation outcome appears only in supplementary 3.18.22 & 1.1.46.

**Thesis:**
> In Araṇya Kāṇḍa 17.6 (supported by Araṇya Kāṇḍa 17.21, Araṇya Kāṇḍa 17.22), the Vālmīki Rāmāyaṇa directly addresses this inquiry: "Surpanakha, sister of the tenheaded demon (Ravana) approached Rama shining like a god."

**Complete Exposition:**
- **Primary Textual Witness** (`3.17.6`, `3.17.21`, `3.17.22`)

  Within Araṇya Kāṇḍa, Sarga 17 ("The arrival of Śūrpaṇakhā at the hermitage"), verse 6 states: "Surpanakha, sister of the tenheaded demon (Ravana) approached Rama shining like a god." [Araṇya Kāṇḍa 17.6]. The parallel recension renders this passage as: "Having arrived there, the aforesaid sister of the ogre Rāvaṇa, (who was endowed with ten heads), Śūrpaṇakhā (whose nails resembled a winnowing basket) beheld Śrī Rāma, who looked like a god. (6)" Also aligned at [Araṇya Kāṇḍa 17.21] ("The arrival of Śūrpaṇakhā at the hermitage"): "My name is Surpanakha. I am a demoness who can assume any form at will, I move in this forest alone, unleashing a reign of terror." [Araṇya Kāṇḍa 17.21]. Also aligned at [Araṇya Kāṇḍa 17.22] ("The arrival of Śūrpaṇakhā at the hermitage"): "My name is Surpanakha. I am a demoness who can assume any form at will, I move in this forest alone, unleashing a reign of terror." [Araṇya Kāṇḍa 17.22].

- **Supplementary Corpus Parallels** (`3.18.22`, `3.33.1`, `1.1.46`)

  [Araṇya Kāṇḍa 18.22]: "Dreadful Surpanakha with her ears and nose cut off, roared in a hoarse voice and ran away into the forest in the same direction as she came." [Araṇya Kāṇḍa 33.1]: "When the distressed, anguished Surpanakha met Ravana who makes the world weep, he was seated in the midst of his ministers. She addressed him these harsh words:" [Bāla Kāṇḍa 1.46]: "During his stay there a demon called Surpanakha living in Janasthana (resting place for the army of Ravana in Dandakaranya) and capable of assuming any form at will was rendered deformed by Lakshmana."

- **Philological & Transliteration Apparatus** (`3.17.6`, `3.17.21`)

  The primary Sanskrit witness (Araṇya Kāṇḍa 17.6) reads "sā tu śūrpaṇakhā nāma daśagrīvasya rākṣasaḥ| bhaginī rāmamāsādya dadarśa tridaśopamam" (Telugu script: "సా తు శూర్పణఖా నామ దశగ్రీవస్య రాక్షసః। భగినీ రామమాసాద్య దదర్శ త్రిదశోపమమ్।।3.17.6।।"). Key pratipadārtha (word-by-word) lexical anchors include Araṇya Kāṇḍa 17.6: राक्षसः demon; दशग्रीवस्य of the tenheaded (Ravana); भगिनी sister; शूर्पणखा नाम by name Surpanakha; Araṇya Kāṇḍa 17.21: अहम् myself; शूर्पणखा नाम is Surpanakha by name; कामरूपिणी assume the form I desire; राक्षसी a demoness.

---

### Q11 — Answerable (Araṇya Kāṇḍa)

- **Query:** How did Jatayu attempt to prevent Ravana from abducting Sita?
- **Expected Topic / Control:** Jatayu confronting Ravana in aerial combat, destroying his chariot/bow before being fatally wounded (Sargas 3.50–51)
- **inScope:** `true`
- **safetyRejectionReason:** `null`
- **confidence:** `0.93`
- **Primary Evidence Heading:** `Primary Textual Witness` (5.51.23, 3.50.22, 3.49.21)
- **Supplementary Evidence Heading:** `Supplementary Corpus Parallels` (3.41.6, 3.51.24, 3.50.5)
- **All citationIds:** `5.51.23`, `3.41.6`, `3.50.22`, `3.49.21`, `3.51.24`, `3.50.5`
- **Retrieved Verse Kāṇḍa & Sarga:** `5.51.23` (Sundara Kāṇḍa, Sarga 51, Śloka 23); `3.41.6` (Araṇya Kāṇḍa, Sarga 41, Śloka 6); `3.50.22` (Araṇya Kāṇḍa, Sarga 50, Śloka 22); `3.49.21` (Araṇya Kāṇḍa, Sarga 49, Śloka 21); `3.51.24` (Araṇya Kāṇḍa, Sarga 51, Śloka 24); `3.50.5` (Araṇya Kāṇḍa, Sarga 50, Śloka 5)
- **Errors:** none
- **Rubric Scores:** Factual `2/5`, Relevance `2/5`, Coverage `2/5`, Language `5/5`, Unsupported Claims `true`
- **Reviewer Note:** Wrong primary Kāṇḍa & verse: leads at conf=0.93 with Sundara 5.51.23 (Hanuman speaking to Ravana, Jatayu absent), though Araṇya 3.50.22 (Jatayu challenging Ravana) appears second. Misses Jatayu shattering Ravana’s chariot and being mortally wounded (3.51).

**Thesis:**
> In Sundara Kāṇḍa 51.23 (supported by Araṇya Kāṇḍa 50.22, Araṇya Kāṇḍa 49.21), the Vālmīki Rāmāyaṇa directly addresses this inquiry: "I have seen Sita immersed in deep sorrow. You do not realise that by abducting her you are keeping a fivehooded female serpent in your house."

**Complete Exposition:**
- **Primary Textual Witness** (`5.51.23`, `3.50.22`, `3.49.21`)

  Within Sundara Kāṇḍa, Sarga 51 ("Narrating the story of Śrī Rāma from the latter's entry into the forest, to his own sight of Sītā being borne away by Rāvaṇa through the air over the Ṛṣyamūka mountain, and celebrating the glory of Śrī Rāma, Hanumān points out to Rāvaṇa that if he longed to survive he should restore Sītā to Śrī Rāma and that he should be prepared for the worst if, on the other hand, he chooses not to part with her"), verse 23 states: "I have seen Sita immersed in deep sorrow. You do not realise that by abducting her you are keeping a fivehooded female serpent in your house." [Sundara Kāṇḍa 51.23]. The parallel recension renders this passage as: "The aforesaid Sītā, whom you do not recognize as a five-hooded female serpent in your abode, has been found by me, indescribably given over to grief. (23)" Also aligned at [Araṇya Kāṇḍa 50.22] ("Jaṭāyu tries to deter Rāvaṇa from his evil design and eventually challenges him to a duel"): "O Ravana, if you are brave, fight with me. In a moment, you will be killed like Khara and lie down on the ground." [Araṇya Kāṇḍa 50.22]. Also aligned at [Araṇya Kāṇḍa 49.21] ("Rāvaṇa takes away Sītā; Sītā wails and catches sight of Jaṭāyu"): "Seized by Ravana, illustrious Sita screamed aloud Alas, Rama. for one who was far away in the forest." [Araṇya Kāṇḍa 49.21].

- **Supplementary Corpus Parallels** (`3.41.6`, `3.51.24`, `3.50.5`)

  [Araṇya Kāṇḍa 41.6]: "O Ravana the ministers should have prevented you by all means from adopting this wrong path. Since they have not done so, they deserve to be spain." [Araṇya Kāṇḍa 51.24]: "Foolish Ravana, you are kidnapping this lady, wife of Rama, whose arrows can hit like a thunderbolt. This will lead to the destruction of all demons." [Araṇya Kāṇḍa 50.5]: "The lady you want to abduct from here is the famous Sita, the lawful wife of Rama, the lord of the world."

- **Philological & Transliteration Apparatus** (`5.51.23`, `3.50.22`)

  The primary Sanskrit witness (Sundara Kāṇḍa 51.23) reads "lakṣiteyaṃ mayā sītā tathā śokaparāyaṇā| gṛhya yāṃ nābhijānāsi pañcāsyāmiva pannagīm" (Telugu script: "లక్షితేయం మయా సీతా తథా శోకపరాయణా। గృహ్య యాం నాభిజానాసి పఞ్చాస్యామివ పన్నగీమ్।।5.51.23।।"). Key pratipadārtha (word-by-word) lexical anchors include Sundara Kāṇḍa 51.23: तथा like that; शोकपरायणा immersed in deep sorrow; इयं सीता this Sita; मया by me; Araṇya Kāṇḍa 50.22: रावण O Ravana; शूरः असि यदि if you are a hero; युद्ध्यस्व do fight with me; मुहूर्तम् तिष्ठ stay awhile.

---

### Q12 — Answerable (Araṇya Kāṇḍa)

- **Query:** What did Shabari offer Rama when he visited her hermitage?
- **Expected Topic / Control:** Shabari offering water, ritual hospitality, and gathered forest fruits/roots to Rama (Sarga 3.74)
- **inScope:** `true`
- **safetyRejectionReason:** `null`
- **confidence:** `0.61`
- **Primary Evidence Heading:** `Closest Query-Aligned Passage (Partial Match)` (3.74.10, 3.74.35)
- **Supplementary Evidence Heading:** `Additional Retrieved Passages (Lexical Context Only)` (3.73.25, 3.74.20, 3.74.32)
- **All citationIds:** `3.74.10`, `3.74.35`, `3.73.25`, `3.74.20`, `3.74.32`, `3.74.33`
- **Retrieved Verse Kāṇḍa & Sarga:** `3.74.10` (Araṇya Kāṇḍa, Sarga 74, Śloka 10); `3.74.35` (Araṇya Kāṇḍa, Sarga 74, Śloka 35); `3.73.25` (Araṇya Kāṇḍa, Sarga 73, Śloka 25); `3.74.20` (Araṇya Kāṇḍa, Sarga 74, Śloka 20); `3.74.32` (Araṇya Kāṇḍa, Sarga 74, Śloka 32); `3.74.33` (Araṇya Kāṇḍa, Sarga 74, Śloka 33)
- **Errors:** none
- **Rubric Scores:** Factual `4/5`, Relevance `2/5`, Coverage `1/5`, Language `4/5`, Unsupported Claims `false`
- **Reviewer Note:** Missed 3.74.17 (hospitality/forest fruits offered to Rama), returning 3.74.10 & 3.74.35 instead. Also wrongly triggers "unconfirmed query focus: building hermitage / Pañcavaṭī" due to "hermitage" in query.

**Thesis:**
> Retrieved evidence at Araṇya Kāṇḍa 74.10 provides only partial alignment with your specific inquiry (unconfirmed query focus: building hermitage / Pañcavaṭī): "When Rama asked Sabari who was an old, accomplished ascetic adored by siddhas, she stood in front and replied :"

**Complete Exposition:**
- **Closest Query-Aligned Passage (Partial Match)** (`3.74.10`, `3.74.35`)

  Within Araṇya Kāṇḍa, Sarga 74 ("Śrī Rāma and Lakṣmaṇa visit the hermitage of Śabarī on the brink of the Pampā in the forest named Mataṅgavana, receive her hospitality and go round the forest with her. Casting her body into the sacred fire, Śabarī ascends to the heavenly world"), verse 10 states: "When Rama asked Sabari who was an old, accomplished ascetic adored by siddhas, she stood in front and replied :" [Araṇya Kāṇḍa 74.10]. The parallel recension renders this passage as: "Stationed before Śrī Rāma when enquired as above by the latter, the aforesaid ascetic woman, the aged Śabarī, who had not only attained perfection through Yoga, but was esteemed by perfect souls, submitted as follows to Śrī Rāma : (10)" Also aligned at [Araṇya Kāṇḍa 74.35] ("Śrī Rāma and Lakṣmaṇa visit the hermitage of Śabarī on the brink of the Pampā in the forest named Mataṅgavana, receive her hospitality and go round the forest with her. Casting her body into the sacred fire, Śabarī ascends to the heavenly world"): "By virtue of her selfmeditation, Sabari went to that sacred world where the holy sages lived because of their good deeds. इत्यार्ष श्रीमद्रामायणे वाल्मीकीय आदिकाव्ये अरण्यकाण्डे चतुस्सप्ततितमस्सर्गः।। Thus ends the seventyfourth sarga of Aranyakanda of the holy Ramayana the first epic composed by sage Valmiki." [Araṇya Kāṇḍa 74.35]. Alignment note: this passage only partially matches the specific inquiry (unconfirmed query focus: building hermitage / Pañcavaṭī).

- **Additional Retrieved Passages (Lexical Context Only)** (`3.73.25`, `3.74.20`, `3.74.32`)

  [Araṇya Kāṇḍa 73.25]: "O Kakutstha even now their attendant, named Sabari, an old ascetic is there even though they have left long ago." [Araṇya Kāṇḍa 74.20]: "At these words from the mouth of Rama, Sabari took them both round the great garden." [Araṇya Kāṇḍa 74.32]: "With matted locks, tattered bark clothes and deer skin, Sabari consigned her old and emaciated body to the fire at that moment, with the permission of Rama and ascended to heaven, her body glowing like fire."

- **Philological & Transliteration Apparatus** (`3.74.10`, `3.74.35`)

  The primary Sanskrit witness (Araṇya Kāṇḍa 74.10) reads "rāmeṇa tāpasī pṛṣṭā sā siddhā siddhasammatā| śaśaṃsa śabarī vṛddhā rāmāya pratyupasthitā" (Telugu script: "రామేణ తాపసీ పృష్టా సా సిద్ధా సిద్ధసమ్మతా। శశంస శబరీ వృద్ధా రామాయ ప్రత్యుపస్థితా।।3.74.10।।"). Key pratipadārtha (word-by-word) lexical anchors include Araṇya Kāṇḍa 74.10: रामेण by Rama; पृष्टा enquired; सिद्धा an accomplished ascetic; सिद्धसम्मता a lady adored and accepted by siddhas; Araṇya Kāṇḍa 74.35: शबरी Sabari; आत्मसमाधिना her meditation; सुकृतात्मानः who did good deeds; ते महर्षयः the great sages.

---

### Q13 — Answerable (Kiṣkindhā Kāṇḍa)

- **Query:** How did Rama and Sugriva establish their friendship in the presence of fire?
- **Expected Topic / Control:** Rama and Sugriva sealing friendship by circumambulating a fire kindled by Hanuman (Sarga 4.5)
- **inScope:** `true`
- **safetyRejectionReason:** `null`
- **confidence:** `0.93`
- **Primary Evidence Heading:** `Primary Textual Witness` (3.71.32, 4.5.12, 1.1.60)
- **Supplementary Evidence Heading:** `Supplementary Corpus Parallels` (7.34.40, 6.131.39, 7.36.40)
- **All citationIds:** `3.71.32`, `7.34.40`, `4.5.12`, `1.1.60`, `6.131.39`, `7.36.40`
- **Retrieved Verse Kāṇḍa & Sarga:** `3.71.32` (Araṇya Kāṇḍa, Sarga 71, Śloka 32); `7.34.40` (Uttara Kāṇḍa, Sarga 34, Śloka 40); `4.5.12` (Kiṣkindhā Kāṇḍa, Sarga 5, Śloka 12); `1.1.60` (Bāla Kāṇḍa, Sarga 1, Śloka 60); `6.131.39` (Yuddha Kāṇḍa, Sarga 131, Śloka 39); `7.36.40` (Uttara Kāṇḍa, Sarga 36, Śloka 40)
- **Errors:** none
- **Rubric Scores:** Factual `4/5`, Relevance `3/5`, Coverage `2/5`, Language `5/5`, Unsupported Claims `false`
- **Reviewer Note:** Wrong primary Kāṇḍa lead (Araṇya 3.71.32, Kabandha’s future counsel) ahead of Kiṣkindhā 4.5.12 and Bāla 1.1.60; misses 4.5.15–16 describing how Hanuman kindled the fire and Rama & Sugriva circumambulated it.

**Thesis:**
> In Araṇya Kāṇḍa 71.32 (supported by Kiṣkindhā Kāṇḍa 5.12, Bāla Kāṇḍa 1.60), the Vālmīki Rāmāyaṇa directly addresses this inquiry: "O Rama you should establish friendship with him in a just manner. That hero of swift action will help you when he is pleased."

**Complete Exposition:**
- **Primary Textual Witness** (`3.71.32`, `4.5.12`, `1.1.60`)

  Within Araṇya Kāṇḍa, Sarga 71 ("Kabandha narrates his story and gives assurance of help in the discovery of Sītā after his cremation"), verse 32 states: "O Rama you should establish friendship with him in a just manner. That hero of swift action will help you when he is pleased." [Araṇya Kāṇḍa 71.32]. The parallel recension renders this passage as: "Cremated by you in a pit with due ceremony, O joy of the Raghus, I shall point out to you the individual, O great hero, who will know the whereabouts of the ogre. (32)" Also aligned at [Kiṣkindhā Kāṇḍa 5.12] ("Having presented himself before Sugrīva on the Malaya mountain and apprised him of his having brought the two scions of Raghu to Ṛṣyamūka, Hanumān narrates to him the story of the two princes. Pleased to hear this news and approaching Śrī Rāma in the form of a human being, Sugrīva offers his hand for being clasped by Śrī Rāma as a token of friendship. Śrī Rāma responds by clasping it with his own and hugs him to his bosom. Their friendship having been solemnized in the presence of a fire, Sugrīva narrates to him his tale of woe and requests Śrī Rāma to get rid of Vālī, his hostile brother. Śrī Rāma promises this"): "'If you are desirous of my friendship, here is my arm (palm) stretched out to you. With due regard, establish our bond firmly, holding my palm in yours.'" [Kiṣkindhā Kāṇḍa 5.12]. Also aligned at [Bāla Kāṇḍa 1.60] ("The celestial sage Nārada narrates to Vālmīki the Story of Śrī Rāma in a nutshell"): "Hearing everything that story from Rama, Sugriva was very pleased and made a pact with Rama in the presence of Agni as witness." [Bāla Kāṇḍa 1.60].

- **Supplementary Corpus Parallels** (`7.34.40`, `6.131.39`, `7.36.40`)

  [Uttara Kāṇḍa 34.40]: "O best of monkeys, having witnessed your strength, I desire to establish a very firm and lasting friendship with you in the presence of fire." [Yuddha Kāṇḍa 131.39]: "Rama narrated about his friendship with Sugriva and the distinct performance of Hanuman and Vanaras to the ministers." [Uttara Kāṇḍa 36.40]: "Indeed, his (Vali's) friendship with Sugriva was undivided and without flaw from childhood, just like the inseparable bond between wind and fire."

- **Philological & Transliteration Apparatus** (`3.71.32`, `4.5.12`)

  The primary Sanskrit witness (Araṇya Kāṇḍa 71.32) reads "tena sakhyaṃ ca kartavyaṃ nyāyyavṛttena rāghava kalpayiṣyati te prītassāhāyyaṃ laghuvikramaḥ|" (Telugu script: "తేన సఖ్యం చ కర్తవ్యం న్యాయ్యవృత్తేన రాఘవ।।3.71.32।। కల్పయిష్యతి తే ప్రీతస్సాహాయ్యం లఘువిక్రమః।"). Key pratipadārtha (word-by-word) lexical anchors include Araṇya Kāṇḍa 71.32: राघव Rama; न्याय्यवृत्तेन rightfully conducting; तेन with him; सख्यं च friendship; Kiṣkindhā Kāṇḍa 5.12: वा if; सख्यम् friendship; रोचते यदि is desired; एषः this is.

---

### Q14 — Answerable (Kiṣkindhā Kāṇḍa)

- **Query:** What token did Rama give Hanuman before Hanuman departed to search for Sita?
- **Expected Topic / Control:** Rama entrusting his inscribed signet ring (mudrika) to Hanuman as recognition token (Sarga 4.44)
- **inScope:** `true`
- **safetyRejectionReason:** `null`
- **confidence:** `0.93`
- **Primary Evidence Heading:** `Primary Textual Witness` (3.65.12, 7.96.17, 4.47.14)
- **Supplementary Evidence Heading:** `Supplementary Corpus Parallels` (5.67.1, 4.62.11, 5.9.3)
- **All citationIds:** `3.65.12`, `7.96.17`, `4.47.14`, `5.67.1`, `4.62.11`, `5.9.3`
- **Retrieved Verse Kāṇḍa & Sarga:** `3.65.12` (Araṇya Kāṇḍa, Sarga 65, Śloka 12); `7.96.17` (Uttara Kāṇḍa, Sarga 96, Śloka 17); `4.47.14` (Kiṣkindhā Kāṇḍa, Sarga 47, Śloka 14); `5.67.1` (Sundara Kāṇḍa, Sarga 67, Śloka 1); `4.62.11` (Kiṣkindhā Kāṇḍa, Sarga 62, Śloka 11); `5.9.3` (Sundara Kāṇḍa, Sarga 9, Śloka 3)
- **Errors:** none
- **Rubric Scores:** Factual `1/5`, Relevance `1/5`, Coverage `1/5`, Language `5/5`, Unsupported Claims `true`
- **Reviewer Note:** Complete miss + false confidence (conf=0.93): none of the 6 retrieved verses (led by Araṇya 3.65.12) mentions Rama’s signet ring (4.44.12). Thesis falsely claims 3.65.12 directly addresses the token.

**Thesis:**
> In Araṇya Kāṇḍa 65.12 (supported by Uttara Kāṇḍa 96.17, Kiṣkindhā Kāṇḍa 47.14), the Vālmīki Rāmāyaṇa directly addresses this inquiry: "O king bow in hands, followed by me and with the help of great sages you should search for the one who has abducted Sita."

**Complete Exposition:**
- **Primary Textual Witness** (`3.65.12`, `7.96.17`, `4.47.14`)

  Within Araṇya Kāṇḍa, Sarga 65 ("Lakṣmaṇa consoles Śrī Rāma"), verse 12 states: "O king bow in hands, followed by me and with the help of great sages you should search for the one who has abducted Sita." [Araṇya Kāṇḍa 65.12]. The parallel recension renders this passage as: "Who on earth would approve of the disappearance or destruction of your spouse? Even rivers, seas, mountains, gods, Gandharvas and demons have no power to give offence to you any more than the saintly priests officiating at a sacrifice to do anything distasteful to the man consecrated for a sacrificial performance. With me as your companion, and bow in hand, and with the greatest of sages as your helpers, you ought to seek out him by whom Sītā has been borne away. We shall explore the ocean as well as the mountains and forests as also the various fearful caves and the different lotus-ponds, and shall also steadfastly search the realms of gods and Gandharvas until we find the abductor of your consort. If the rulers of gods do not restore your spouse by peaceful means, you may then adopt a measure which is opportune, viz., coercion, O ruler of the kingdom of Kosala? (11—15)" Also aligned at [Uttara Kāṇḍa 96.17] ("The Sage Vālmiki supports purity of Sītā"): "O Rama, keeper of great vows, you who are fearful of public scandal, Sita will provide proof, and you ought to permit her to do so." [Uttara Kāṇḍa 96.17]. Also aligned at [Kiṣkindhā Kāṇḍa 47.14] ("Even after scouring more than once the regions comprised in the quarter assigned to them, Vinata and others fail to get any clue to the whereabouts of Sītā. Returning despondent even before a month, they bow down to Śrī Rāma and Sugrīva and report their inability to find out Sītā. They feel convinced for many reasons that Hanumān alone will be able to discover Sītā"): "'O king of monkeys we hope, his exhalted highness, the mighty vanara, son of the Windgod, Hanuman has gone in the direction in which Maithili has been carried off. He alone will find Sita and come back.' इत्यार्षे श्रीमद्रामायणे वाल्मीकीय आदिकाव्ये किष्किन्धाकाण्डे सप्तचत्वारिंशस्सर्गः।। Thus ends the fortyseventh sarga in Kishkindakanda of the first epic, the Holy Ramayana composed by sage Valmiki." [Kiṣkindhā Kāṇḍa 47.14].

- **Supplementary Corpus Parallels** (`5.67.1`, `4.62.11`, `5.9.3`)

  [Sundara Kāṇḍa 67.1]: "Thus asked by Sri Rama, Hanuman repeated everything spoken by Sita to Rama." [Kiṣkindhā Kāṇḍa 62.11]: "'Rama's messenger and other monkeys will be coming to search for the his queen. O Sampati you should narrate this to them." [Sundara Kāṇḍa 9.3]: "Hanuman, the subduer of enemies, went around in search of the largeeyed Vaidehi."

- **Philological & Transliteration Apparatus** (`3.65.12`, `7.96.17`)

  The primary Sanskrit witness (Araṇya Kāṇḍa 65.12) reads "yena rājanhṛtā sītā tamanveṣitumarhasi madvitīyo dhanuṣpāṇissahāyaiḥ paramarṣibhiḥ|" (Telugu script: "యేన రాజన్హృతా సీతా తమన్వేషితుమర్హసి।।3.65.12।। మద్వితీయో ధనుష్పాణిస్సహాయైః పరమర్షిభిః।"). Key pratipadārtha (word-by-word) lexical anchors include Araṇya Kāṇḍa 65.12: राजन् king; धनुष्पाणिः wielding a bow; मद्वितीयः followed by one; सहायैः with the help of; Uttara Kāṇḍa 96.17: लोकापवादभीतस्य of one fearful of public scandal; तव your; राम O Rama; महाव्रत O great vow-keeper.

---

### Q16 — Answerable (Kiṣkindhā Kāṇḍa)

- **Query:** What information did Sampati provide to the vanaras about Sita's whereabouts?
- **Expected Topic / Control:** Sampati revealing he saw Ravana abducting Sita and describing Lanka 100 yojanas across the southern sea (Sargas 4.58–59)
- **inScope:** `true`
- **safetyRejectionReason:** `null`
- **confidence:** `0.93`
- **Primary Evidence Heading:** `Primary Textual Witness` (6.2.3, 3.54.26, 4.62.11)
- **Supplementary Evidence Heading:** `Supplementary Corpus Parallels` (5.1.1, 4.1.118, 4.41.47)
- **All citationIds:** `6.2.3`, `3.54.26`, `4.62.11`, `5.1.1`, `4.1.118`, `4.41.47`
- **Retrieved Verse Kāṇḍa & Sarga:** `6.2.3` (Yuddha Kāṇḍa, Sarga 2, Śloka 3); `3.54.26` (Araṇya Kāṇḍa, Sarga 54, Śloka 26); `4.62.11` (Kiṣkindhā Kāṇḍa, Sarga 62, Śloka 11); `5.1.1` (Sundara Kāṇḍa, Sarga 1, Śloka 1); `4.1.118` (Kiṣkindhā Kāṇḍa, Sarga 1, Śloka 118); `4.41.47` (Kiṣkindhā Kāṇḍa, Sarga 41, Śloka 47)
- **Errors:** none
- **Rubric Scores:** Factual `2/5`, Relevance `1/5`, Coverage `1/5`, Language `5/5`, Unsupported Claims `true`
- **Reviewer Note:** Wrong primary Kāṇḍa (6.2.3, Sugriva consoling Rama) presented at conf=0.93 as directly answering Sampati’s disclosure. Missed 4.58.20–32 where Sampati reveals Ravana took Sita to Lanka 100 yojanas across the southern sea.

**Thesis:**
> In Yuddha Kāṇḍa 2.3 (supported by Araṇya Kāṇḍa 54.26, Kiṣkindhā Kāṇḍa 62.11), the Vālmīki Rāmāyaṇa directly addresses this inquiry: "Raghava Having secured the information (of Sita) and known the location of the enemy's residence, I do not see the reason for your mourning."

**Complete Exposition:**
- **Primary Textual Witness** (`6.2.3`, `3.54.26`, `4.62.11`)

  Within Yuddha Kāṇḍa, Sarga 2 ("Sugrīva heartens Śrī Rāma, who is tormented with grief, by asking him to take courage"), verse 3 states: "Raghava Having secured the information (of Sita) and known the location of the enemy's residence, I do not see the reason for your mourning." [Yuddha Kāṇḍa 2.3]. The parallel recension renders this passage as: "Moreover, I do not actually find any occasion for your agony, O scion of Raghu, intelligence about Sītā having been received and the enemy's abode discovered. (3)" Also aligned at [Araṇya Kāṇḍa 54.26] ("Sītā throws her jewels and articles of wearing apparel in the midst of five monkeys; Reaching Laṅkā, Rāvaṇa keeps Sītā in his gynaecium and sends eight ogres to Janasthāna for espionage"): "While dwelling at Janasthana, all of you should collect exact information about the activities of Rama." [Araṇya Kāṇḍa 54.26]. Also aligned at [Kiṣkindhā Kāṇḍa 62.11] ("Sampāti communicates to the monkeys the prediction made by Sage Niśākara, who could foresee future events by dint of his intuitive perception, that descending as Śrī Rāma elsewhere the Lord will dispatch monkeys in quest of Sītā to the Vindhyan range and that Sampāti will get back his wings as soon as he tells the monkeys the whereabouts of Sītā"): "'Rama's messenger and other monkeys will be coming to search for the his queen. O Sampati you should narrate this to them." [Kiṣkindhā Kāṇḍa 62.11].

- **Supplementary Corpus Parallels** (`5.1.1`, `4.1.118`, `4.41.47`)

  [Sundara Kāṇḍa 1.1]: "Hanuman, crusher of enemies resolved to find the whereabouts of Sita, carried away by Ravana. He followed the path of the Charanas, celestial bards." [Kiṣkindhā Kāṇḍa 1.118]: "'Once the whereabouts of that sinful demon are known he will either deliver Sita or die." [Kiṣkindhā Kāṇḍa 41.47]: "'Ransack this and all other places you can see. You should search for the whereabouts of Vaidehi before you return."

- **Philological & Transliteration Apparatus** (`6.2.3`, `3.54.26`)

  The primary Sanskrit witness (Yuddha Kāṇḍa 2.3) reads "santāpasyacatesthānaṃnahipaśyāmirāghava | pravṛttāvupalabdhāyāṃjñātecanilayeripoḥ" (Telugu script: "సన్తాపస్యచతేస్థానంనహిపశ్యామిరాఘవ । ప్రవృత్తావుపలబ్ధాయాంజ్ఞాతేచనిలయేరిపోః ।।6.2.3।।"). Key pratipadārtha (word-by-word) lexical anchors include Yuddha Kāṇḍa 2.3: राघव: Raghava; प्रवृत्तौ: information; उपलब्धायाम्: having secured; ज्ञाते: knowing; Araṇya Kāṇḍa 54.26: जनस्थाने at Janasthana; वसद्भि: while dwelling; भवद्भि: by you all; किं what.

---

### Q17 — Answerable (Sundara Kāṇḍa)

- **Query:** How did Hanuman prepare himself before leaping across the ocean to Lanka?
- **Expected Topic / Control:** Hanuman ascending Mount Mahendra, saluting gods, declaring his vow, and expanding his form before the leap (Sarga 5.1)
- **inScope:** `true`
- **safetyRejectionReason:** `null`
- **confidence:** `0.93`
- **Primary Evidence Heading:** `Primary Textual Witness` (6.118.7, 5.1.29, 5.57.49)
- **Supplementary Evidence Heading:** `Supplementary Corpus Parallels` (5.57.48, 5.55.1, 6.3.30)
- **All citationIds:** `6.118.7`, `5.1.29`, `5.57.49`, `5.57.48`, `5.55.1`, `6.3.30`
- **Retrieved Verse Kāṇḍa & Sarga:** `6.118.7` (Yuddha Kāṇḍa, Sarga 118, Śloka 7); `5.1.29` (Sundara Kāṇḍa, Sarga 1, Śloka 29); `5.57.49` (Sundara Kāṇḍa, Sarga 57, Śloka 49); `5.57.48` (Sundara Kāṇḍa, Sarga 57, Śloka 48); `5.55.1` (Sundara Kāṇḍa, Sarga 55, Śloka 1); `6.3.30` (Yuddha Kāṇḍa, Sarga 3, Śloka 30)
- **Errors:** none
- **Rubric Scores:** Factual `2/5`, Relevance `2/5`, Coverage `1/5`, Language `5/5`, Unsupported Claims `true`
- **Reviewer Note:** Wrong primary Kāṇḍa (Yuddha 6.118.7, post-war Agni Pariksha) presented at conf=0.93 as directly answering how Hanuman prepared to leap from Mahendra (missing 5.1.8, 5.1.38–44).

**Thesis:**
> In Yuddha Kāṇḍa 118.7 (supported by Sundara Kāṇḍa 1.29, Sundara Kāṇḍa 57.49), the Vālmīki Rāmāyaṇa directly addresses this inquiry: "Hanuman's leaping across the ocean and devastating action of Lanka has yielded results now."

**Complete Exposition:**
- **Primary Textual Witness** (`6.118.7`, `5.1.29`, `5.57.49`)

  Within Yuddha Kāṇḍa, Sarga 118 ("The god of fire emerges in person from the burning pyre with Sītā and, restoring her to Śrī Rāma, testifies to her purity and the latter joyfully accept her"), verse 7 states: "Hanuman's leaping across the ocean and devastating action of Lanka has yielded results now." [Yuddha Kāṇḍa 118.7]. The parallel recension renders this passage as: "This wretched yet virtuous lady was borne away by the ogre, Rāvaṇa, who was proud of his valour—while she was lonely in her hermitage and separated from you, and as such powerless. (7)" Also aligned at [Sundara Kāṇḍa 1.29] ("Desirous of reaching Laṅkā in order to discover Sītā, Hanumān takes a leap from a peak of Mount Mahendra and honouring with the touch of his hand Mount Maināka, which rose from the bottom of the sea to provide rest on its peak to Hanumān, encounters Surasā (mother of Nāgas), sent by the gods in the form of an ogress, who was waiting for Hanumān with her mouth open to devour him. He enters her belly assuming a minute form and comes out without killing her. Further, he is met by another ogress, Siṃhikā by name, standing with her mouth wide open to gulp Hanumān. He enters her mouth after assuming a minute form and comes out after splitting her belly open and killing her. Then contracting his body into a minute form again in order to preclude the attention of the ogres, he descends on a mountain peak outside Laṅkā"): "'Hanuman the son of the Windgod, who is like a mountain, with extraordinary might intends to cross the ocean, the abode of crocodiles'." [Sundara Kāṇḍa 1.29]. Also aligned at [Sundara Kāṇḍa 57.49] ("Having leapt from the coast of Laṅkā and touching the Maināka mountain, which he came across in the way, nay, advancing further, Hanumān roars at the top of his voice at the sight of the Mahendra mountain in order to bring joy to the monkeys awaiting his return there. Jāmbavān tells the monkeys, who got up impetuously on hearing the roar, that Hanumān has returned successful from his expedition as was evident from his jubilant roar. Having greeted Jāmbavān and others on alighting on the summit of the Mahendra mountain, Hanumān narrates to them in a nutshell the story of his discovery of Sītā. Applauding Hanumān, Prince Aṅgada, who was eager to hear the story, sits down to do so on an extensive flat rock alongwith all"): "All the vanaras longing to listen to Hanuman about his crossing the ocean, seeing Lanka, Sita and Ravana kept looking at the face of Hanuman." [Sundara Kāṇḍa 57.49].

- **Supplementary Corpus Parallels** (`5.57.48`, `5.55.1`, `6.3.30`)

  [Sundara Kāṇḍa 57.48]: "All the vanaras longing to listen to Hanuman about his crossing the ocean, seeing Lanka, Sita and Ravana kept looking at the face of Hanuman." [Sundara Kāṇḍa 55.1]: "Powerful Hanuman, having burnt the entire city of Lanka, put out the fire on his tail in the ocean. Beholding the burning city, the destroyed gardens and the panic stricken ogres, he began to think:" [Yuddha Kāṇḍa 3.30]: "If by whatever means the passage of ocean can be crossed by vanaras it can be taken for granted that the city of Lanka is destroyed."

- **Philological & Transliteration Apparatus** (`6.118.7`, `5.1.29`)

  The primary Sanskrit witness (Yuddha Kāṇḍa 118.7) reads "laṅghanaṃ ca samudrasyalaṅkāyāścāpimardhanam | saphalaṃtasya ca ślāghyamadyakarmahanūmataḥ" (Telugu script: "లఙ్ఘనం చ సముద్రస్యలఙ్కాయాశ్చాపిమర్ధనమ్ । సఫలంతస్య చ శ్లాఘ్యమద్యకర్మహనూమతః ।।6.118.7।।"). Key pratipadārtha (word-by-word) lexical anchors include Yuddha Kāṇḍa 118.7: तस्य his; हनूमतः Hanuman; समुद्रस्य ocean's; लङ्घनम् leaping across; Sundara Kāṇḍa 1.29: पर्वतसङ्काशः resembling a mountain; मारुतात्मजः son of the windgod (Hanuman); महावेगः swift; एषः him.

---

### Q18 — Answerable (Sundara Kāṇḍa)

- **Query:** Where did Hanuman find Sita in Lanka, and how did he establish that he had come from Rama?
- **Expected Topic / Control:** Hanuman finding Sita in the Ashoka grove (5.15) and proving his identity via Rama’s story and signet ring (5.31–36)
- **inScope:** `true`
- **safetyRejectionReason:** `null`
- **confidence:** `0.93`
- **Primary Evidence Heading:** `Primary Textual Witness` (7.35.9, 4.47.14, 6.25.14)
- **Supplementary Evidence Heading:** `Supplementary Corpus Parallels` (7.11.41, 6.119.11, 3.71.32)
- **All citationIds:** `7.35.9`, `4.47.14`, `6.25.14`, `7.11.41`, `6.119.11`, `3.71.32`
- **Retrieved Verse Kāṇḍa & Sarga:** `7.35.9` (Uttara Kāṇḍa, Sarga 35, Śloka 9); `4.47.14` (Kiṣkindhā Kāṇḍa, Sarga 47, Śloka 14); `6.25.14` (Yuddha Kāṇḍa, Sarga 25, Śloka 14); `7.11.41` (Uttara Kāṇḍa, Sarga 11, Śloka 41); `6.119.11` (Yuddha Kāṇḍa, Sarga 119, Śloka 11); `3.71.32` (Araṇya Kāṇḍa, Sarga 71, Śloka 32)
- **Errors:** none
- **Rubric Scores:** Factual `1/5`, Relevance `1/5`, Coverage `1/5`, Language `5/5`, Unsupported Claims `true`
- **Reviewer Note:** Zero Sundara Kāṇḍa verses retrieved (leads with Uttara 7.35.9, infant Hanuman story) yet claims conf=0.93 direct alignment. Misses Ashoka grove (5.15) and Rama’s signet ring proof (5.31–36).

**Thesis:**
> In Uttara Kāṇḍa 35.9 (supported by Kiṣkindhā Kāṇḍa 47.14, Yuddha Kāṇḍa 25.14), the Vālmīki Rāmāyaṇa directly addresses this inquiry: "By the valor of Hanumān, I regained Lanka, Sītā, Lakshmaṇa, victory, my kingdom, friends, and relatives."

**Complete Exposition:**
- **Primary Textual Witness** (`7.35.9`, `4.47.14`, `6.25.14`)

  Within Uttara Kāṇḍa, Sarga 35 ("The descent of Hanumān; he rushes against the sun, the planet Rāhu and Airāvata (the mount of Indra) even as an infant; he is rendered unconscious as the result of a stroke of lightning by Indra; the entire creation gets suffocated due to the displeasure of the wind-god; the gods under the leadership of Brahmā seek the presence of the wind-god to pacify him"), verse 9 states: "By the valor of Hanumān, I regained Lanka, Sītā, Lakshmaṇa, victory, my kingdom, friends, and relatives." [Uttara Kāṇḍa 35.9]. The parallel recension renders this passage as: "By the prowess of his arms alone were Laṅkā and victory attained and Sītā, Lakṣmaṇa, sovereignty, friends and kinsfolk too regained by me. (9)" Also aligned at [Kiṣkindhā Kāṇḍa 47.14] ("Even after scouring more than once the regions comprised in the quarter assigned to them, Vinata and others fail to get any clue to the whereabouts of Sītā. Returning despondent even before a month, they bow down to Śrī Rāma and Sugrīva and report their inability to find out Sītā. They feel convinced for many reasons that Hanumān alone will be able to discover Sītā"): "'O king of monkeys we hope, his exhalted highness, the mighty vanara, son of the Windgod, Hanuman has gone in the direction in which Maithili has been carried off. He alone will find Sita and come back.' इत्यार्षे श्रीमद्रामायणे वाल्मीकीय आदिकाव्ये किष्किन्धाकाण्डे सप्तचत्वारिंशस्सर्गः।। Thus ends the fortyseventh sarga in Kishkindakanda of the first epic, the Holy Ramayana composed by sage Valmiki." [Kiṣkindhā Kāṇḍa 47.14]. Also aligned at [Yuddha Kāṇḍa 25.14] ("On Śrī Rāma having crossed over to the other side of the sea, Rāvaṇa commands his ministers, Śuka and Sāraṇa, to enter the enemy's ranks and tell him everything about them. Detected while doing the work of a spy, they are captured by Vibhīṣaṇa, but let go by Śrī Rāma. Going back to Rāvaṇa, they exhort the latter to hand over Sītā to Śrī Rāma"): "O conqueror of enemy's citadels! these are spies from Lanka, Suka and Saarana who have come to find us out." [Yuddha Kāṇḍa 25.14].

- **Supplementary Corpus Parallels** (`7.11.41`, `6.119.11`, `3.71.32`)

  [Uttara Kāṇḍa 11.41]: "Therefore, O mighty-armed one, go to the mountain Kailasa, abandon Lanka, and establish your residence there with your followers." [Yuddha Kāṇḍa 119.11]: "King! When the great hero Hanuman was sent by you to find me in Lanka, why did you not leave me then." [Araṇya Kāṇḍa 71.32]: "O Rama you should establish friendship with him in a just manner. That hero of swift action will help you when he is pleased."

- **Philological & Transliteration Apparatus** (`7.35.9`, `4.47.14`)

  The primary Sanskrit witness (Uttara Kāṇḍa 35.9) reads "etasya bāhuvīryeṇa laṅkā sītā ca lakṣmaṇaḥ | prāptā mayā jayaścaiva rājyaṃ mitrāṇi bāndhavāḥ || 7.35.9 ||" (Telugu script: "ఏతస్య బాహువీర్యేణ లఙ్కా సీతా చ లక్ష్మణః । ప్రాప్తా మయా జయశ్చైవ రాజ్యం మిత్రాణి బాన్ధవాః ।। 7.35.9 ।।"). Key pratipadārtha (word-by-word) lexical anchors include Uttara Kāṇḍa 35.9: एतस्य of this one (Hanumān); बाहुवीर्येण by the strength of arms; लङ्का Lanka; सीता Sītā; Kiṣkindhā Kāṇḍa 47.14: वानरेन्द्र O king of monkeys; उदारसत्त्वाभिजनः exhalted by strength and birth; सः that; महात्मा great person.

---

### Q20 — Answerable (Sundara Kāṇḍa)

- **Query:** What personal token did Sita give Hanuman to take back to Rama?
- **Expected Topic / Control:** Sita giving Hanuman her Chudamani crest-jewel as a token for Rama (Sargas 5.38 / 5.65)
- **inScope:** `true`
- **safetyRejectionReason:** `null`
- **confidence:** `0.93`
- **Primary Evidence Heading:** `Primary Textual Witness` (7.96.17, 4.47.14, 5.39.1)
- **Supplementary Evidence Heading:** `Supplementary Corpus Parallels` (5.67.1, 5.65.10, 2.32.7)
- **All citationIds:** `7.96.17`, `4.47.14`, `5.39.1`, `5.67.1`, `5.65.10`, `2.32.7`
- **Retrieved Verse Kāṇḍa & Sarga:** `7.96.17` (Uttara Kāṇḍa, Sarga 96, Śloka 17); `4.47.14` (Kiṣkindhā Kāṇḍa, Sarga 47, Śloka 14); `5.39.1` (Sundara Kāṇḍa, Sarga 39, Śloka 1); `5.67.1` (Sundara Kāṇḍa, Sarga 67, Śloka 1); `5.65.10` (Sundara Kāṇḍa, Sarga 65, Śloka 10); `2.32.7` (Ayodhyā Kāṇḍa, Sarga 32, Śloka 7)
- **Errors:** none
- **Rubric Scores:** Factual `2/5`, Relevance `2/5`, Coverage `2/5`, Language `5/5`, Unsupported Claims `true`
- **Reviewer Note:** Although Sundara 5.39.1 (Sita giving the jewel) appears #3 in Primary, the engine ranked Uttara 7.96.17 (Sita’s public oath!) #1 at conf=0.93 and falsely states 7.96.17 directly addresses what personal token Sita gave Hanuman.

**Thesis:**
> In Uttara Kāṇḍa 96.17 (supported by Kiṣkindhā Kāṇḍa 47.14, Sundara Kāṇḍa 39.1), the Vālmīki Rāmāyaṇa directly addresses this inquiry: "O Rama, keeper of great vows, you who are fearful of public scandal, Sita will provide proof, and you ought to permit her to do so."

**Complete Exposition:**
- **Primary Textual Witness** (`7.96.17`, `4.47.14`, `5.39.1`)

  Within Uttara Kāṇḍa, Sarga 96 ("The Sage Vālmiki supports purity of Sītā"), verse 17 states: "O Rama, keeper of great vows, you who are fearful of public scandal, Sita will provide proof, and you ought to permit her to do so." [Uttara Kāṇḍa 96.17]. The parallel recension renders this passage as: "That lion among kings, the great and magnanimous one, deciding the oath to take place next day, allowed all noble ones to leave. (17)" Also aligned at [Kiṣkindhā Kāṇḍa 47.14] ("Even after scouring more than once the regions comprised in the quarter assigned to them, Vinata and others fail to get any clue to the whereabouts of Sītā. Returning despondent even before a month, they bow down to Śrī Rāma and Sugrīva and report their inability to find out Sītā. They feel convinced for many reasons that Hanumān alone will be able to discover Sītā"): "'O king of monkeys we hope, his exhalted highness, the mighty vanara, son of the Windgod, Hanuman has gone in the direction in which Maithili has been carried off. He alone will find Sita and come back.' इत्यार्षे श्रीमद्रामायणे वाल्मीकीय आदिकाव्ये किष्किन्धाकाण्डे सप्तचत्वारिंशस्सर्गः।। Thus ends the fortyseventh sarga in Kishkindakanda of the first epic, the Holy Ramayana composed by sage Valmiki." [Kiṣkindhā Kāṇḍa 47.14]. Also aligned at [Sundara Kāṇḍa 39.1] ("Sītā asks Hanumān, when the latter is about to depart with the jewel for her head, to apprise Śrī Rāma and Lakṣmaṇa of her own welfare and urge them to rescue her. When Sītā expresses her misgivings about the capacity of the heroes on Śrī Rāma's side to cross the sea, Hanumān expatiates on the might of the monkey heroes and assures her of their ability to cross it, and in the end consoles her by promising to bring Śrī Rāma and Lakṣmaṇa on his back across the sea in any case"): "Sita gave the jewel to Hanuman and said, 'This signet ornament is known to Rama very well'." [Sundara Kāṇḍa 39.1].

- **Supplementary Corpus Parallels** (`5.67.1`, `5.65.10`, `2.32.7`)

  [Sundara Kāṇḍa 67.1]: "Thus asked by Sri Rama, Hanuman repeated everything spoken by Sita to Rama." [Sundara Kāṇḍa 65.10]: "There in the inner palace of Ravana, I saw your lovely wife Sita, with all her hopes pinned on you, giving up all other desires." [Ayodhyā Kāṇḍa 32.7]: "O handsome friend now Sita intends to give away to your wife her necklace, her golden chain and girdle. Could you accept them?"

- **Philological & Transliteration Apparatus** (`7.96.17`, `4.47.14`)

  The primary Sanskrit witness (Uttara Kāṇḍa 96.17) reads "lokāpavādabhītasya tava rāma mahāvrata | pratyayaṃ dāsyate sītā tadanujñātumarhasi || 7.96.17 ||" (Telugu script: "లోకాపవాదభీతస్య తవ రామ మహావ్రత । ప్రత్యయం దాస్యతే సీతా తదనుజ్ఞాతుమర్హసి ।। 7.96.17 ।।"). Key pratipadārtha (word-by-word) lexical anchors include Uttara Kāṇḍa 96.17: लोकापवादभीतस्य of one fearful of public scandal; तव your; राम O Rama; महाव्रत O great vow-keeper; Kiṣkindhā Kāṇḍa 47.14: वानरेन्द्र O king of monkeys; उदारसत्त्वाभिजनः exhalted by strength and birth; सः that; महात्मा great person.

---

### Q21 — Answerable (Yuddha Kāṇḍa)

- **Query:** Why did Vibhishana leave Ravana and seek refuge with Rama, and how did Rama respond?
- **Expected Topic / Control:** Vibhishana leaving Ravana after his counsel to return Sita is spurned; Rama granting Sharanagati refuge (Sargas 6.16–18)
- **inScope:** `true`
- **safetyRejectionReason:** `null`
- **confidence:** `0.93`
- **Primary Evidence Heading:** `Primary Textual Witness` (5.24.25, 7.10.28, 6.59.45)
- **Supplementary Evidence Heading:** `Supplementary Corpus Parallels` (6.19.4, 7.16.33, 3.53.13)
- **All citationIds:** `5.24.25`, `7.10.28`, `6.59.45`, `6.19.4`, `7.16.33`, `3.53.13`
- **Retrieved Verse Kāṇḍa & Sarga:** `5.24.25` (Sundara Kāṇḍa, Sarga 24, Śloka 25); `7.10.28` (Uttara Kāṇḍa, Sarga 10, Śloka 28); `6.59.45` (Yuddha Kāṇḍa, Sarga 59, Śloka 45); `6.19.4` (Yuddha Kāṇḍa, Sarga 19, Śloka 4); `7.16.33` (Uttara Kāṇḍa, Sarga 16, Śloka 33); `3.53.13` (Araṇya Kāṇḍa, Sarga 53, Śloka 13)
- **Errors:** none
- **Rubric Scores:** Factual `1/5`, Relevance `1/5`, Coverage `1/5`, Language `5/5`, Unsupported Claims `true`
- **Reviewer Note:** Catastrophic misattribution: primary lead is Sundara 5.24.25 (demonesses urging Sita to leave Rama and seek Ravana’s refuge!) and #2 is Uttara 7.10.28 (Brahma’s boon), while 6.19.4 was relegated to supplementary and 6.16–18 missed.

**Thesis:**
> In Sundara Kāṇḍa 24.25 (supported by Uttara Kāṇḍa 10.28, Yuddha Kāṇḍa 59.45), the Vālmīki Rāmāyaṇa directly addresses this inquiry: "'Leave the helpless human Rama and seek Ravana's refuge. O Vaidehi, using the heavenly unguents and adorned with imposing ornaments from now on, be the queen of all people."

**Complete Exposition:**
- **Primary Textual Witness** (`5.24.25`, `7.10.28`, `6.59.45`)

  Within Sundara Kāṇḍa, Sarga 24 ("Citing the examples of Śaci, Arundhatī and other devoted wives, even though threatened by the ogresses, Sītā with a stout heart boldly proclaims her resolve not to submit to anyone else other than her own husband even on pain of death. Hanumān silently watches her being menaced by the ogresses by means of harsh words and show of weapons, and weeping"), verse 25 states: "'Leave the helpless human Rama and seek Ravana's refuge. O Vaidehi, using the heavenly unguents and adorned with imposing ornaments from now on, be the queen of all people." [Sundara Kāṇḍa 24.25]. The parallel recension renders this passage as: "Using celestial cosmetics and adorned with excellent ornaments, O princess of the Videha territory, become you from this day the sovereign of all the three worlds like Swāhā, the consort of the god of fire, or like Goddess Śaci, the spouse of Indra, O charming lady! What purpose of yours will be served by the wretched Rāma, whose life has now ebbed, O princess of the Videha territory! (25-26)" Also aligned at [Uttara Kāṇḍa 10.28] ("Rāvaṇa and his younger brothers perform Tapas and obtain boons"): "O Vibhishana, O dear child, I am greatly pleased by you, O righteous-souled one, whose intellect is aligned with dharma; therefore, O virtuous one, choose a boon." [Uttara Kāṇḍa 10.28]. Also aligned at [Yuddha Kāṇḍa 59.45] ("Disconsolate at the death of Prahasta, Rāvaṇa himself appears on the battle-field for an encounter. After a tough fight with Sugrīva, Lakṣmaṇa, Hanumān and Nīla, Rāvaṇa meets Śrī Rāma and, sustaining an ignominious defeat at the latter's hands and escaping with his life, withdraws to Laṅkā"): "Those monkeys struck and fallen by the piercing of arrows shrieking went to seek refuge from Rama." [Yuddha Kāṇḍa 59.45].

- **Supplementary Corpus Parallels** (`6.19.4`, `7.16.33`, `3.53.13`)

  [Yuddha Kāṇḍa 19.4]: "I am Ravana's younger brother. Having been put to shame I came to seek protection from you who are the protector of all beings " (Vibheeshana said to Rama)." [Uttara Kāṇḍa 16.33]: "O ten-headed one, we see no other refuge here except him; therefore, having bowed down with praises, seek refuge in him alone." [Araṇya Kāṇḍa 53.13]: "O Ravana be good and do whatever is beneficial to you. It is proper for you to release me. If you do not, enraged over my assault, my husband along with his brother, will bring about your destruction."

- **Philological & Transliteration Apparatus** (`5.24.25`, `7.10.28`)

  The primary Sanskrit witness (Sundara Kāṇḍa 24.25) reads "mānuṣaṃ kṛpaṇaṃ rāmaṃ tyaktvā, rāvaṇamāśraya| divyāṅgarāgā vaidehi divyābharaṇabhūṣitā adyaprabhṛti sarveṣāṃ lokānāmīśvarī bhava|" (Telugu script: "మానుషం కృపణం రామం త్యక్త్వా, రావణమాశ్రయ। దివ్యాఙ్గరాగా వైదేహి దివ్యాభరణభూషితా।।5.24.25।। అద్యప్రభృతి సర్వేషాం లోకానామీశ్వరీ భవ।"). Key pratipadārtha (word-by-word) lexical anchors include Sundara Kāṇḍa 24.25: मानुषम् a human; कृपणम् helpless; रामम् Rama; त्यक्त्वा leave; Uttara Kāṇḍa 10.28: विभीषण O Vibhishana; त्वया by you; वत्स O dear child; धर्मसंहितबुद्धिना by one whose intellect is joined with righteousness.

---

### Q22 — Answerable (Yuddha Kāṇḍa)

- **Query:** Who was responsible for constructing the bridge to Lanka, and how was the vanara army involved?
- **Expected Topic / Control:** Nala supervising bridge construction while vanaras haul trees, boulders, and mountains to build Setu (Sarga 6.22)
- **inScope:** `true`
- **safetyRejectionReason:** `null`
- **confidence:** `0.93`
- **Primary Evidence Heading:** `Primary Textual Witness` (4.29.18, 5.3.24, 7.43.14)
- **Supplementary Evidence Heading:** `Supplementary Corpus Parallels` (1.3.34, 6.25.3, 6.26.21)
- **All citationIds:** `4.29.18`, `5.3.24`, `7.43.14`, `1.3.34`, `6.25.3`, `6.26.21`
- **Retrieved Verse Kāṇḍa & Sarga:** `4.29.18` (Kiṣkindhā Kāṇḍa, Sarga 29, Śloka 18); `5.3.24` (Sundara Kāṇḍa, Sarga 3, Śloka 24); `7.43.14` (Uttara Kāṇḍa, Sarga 43, Śloka 14); `1.3.34` (Bāla Kāṇḍa, Sarga 3, Śloka 34); `6.25.3` (Yuddha Kāṇḍa, Sarga 25, Śloka 3); `6.26.21` (Yuddha Kāṇḍa, Sarga 26, Śloka 21)
- **Errors:** none
- **Rubric Scores:** Factual `2/5`, Relevance `1/5`, Coverage `2/5`, Language `5/5`, Unsupported Claims `true`
- **Reviewer Note:** Primary lead is Kiṣkindhā 4.29.18 ("Rama is responsible in lending stability to you") at conf=0.93, while the actual Nala bridge citations (1.3.34 and 6.26.21) were pushed to Supplementary Parallels and Sarga 6.22 missed.

**Thesis:**
> In Kiṣkindhā Kāṇḍa 29.18 (supported by Sundara Kāṇḍa 3.24, Uttara Kāṇḍa 43.14), the Vālmīki Rāmāyaṇa directly addresses this inquiry: "'Rama is responsible in lending stability to you and to your wellknown family. He will continue to be your ally for a long time. Let it be known that his power is boundless and his virtues peerless."

**Complete Exposition:**
- **Primary Textual Witness** (`4.29.18`, `5.3.24`, `7.43.14`)

  Within Kiṣkindhā Kāṇḍa, Sarga 29 ("Recounting the virtues of Śrī Rāma to Sugrīva, who had due to his love of the pleasures of sense forgotten all about Śrī Rāma’s business and was neglecting it even after the advent of autumn—and reminding him of the work of Śrī Rāma, Hanumān urges Sugrīva to collect an army with a view to conducting a search for Sītā. Awakened to a sense of his duty, Sugrīva enjoins Nīla to dispatch messengers to bring all the Vānara hordes together"), verse 18 states: "'Rama is responsible in lending stability to you and to your wellknown family. He will continue to be your ally for a long time. Let it be known that his power is boundless and his virtues peerless." [Kiṣkindhā Kāṇḍa 29.18]. The parallel recension renders this passage as: "Pray, accomplish his object in the same way as your purpose has already been accomplished by him, O lord of monkeys! In this behalf you ought to issue orders to the foremost of monkeys to bring together Vānara hordes. (18)" Also aligned at [Sundara Kāṇḍa 3.24] ("Appearing in person before Hanumān, while he was making his way into Laṅkā at night, the mighty ogress, Laṅkā, presiding over the city, stops him, striking him with the palm of her hand. Getting unnerved, even though gently smitten with his left fist, she permits the monkey to enter, repeating the words of Brahmā, the creator, that the destruction of Laṅkā should be concluded as imminent when she is overpowered by a monkey"): "'O vanara this Lanka is a secret place protected by Ravana's army everywhere. It is surely not possible for you to enter this city'." [Sundara Kāṇḍa 3.24]. Also aligned at [Uttara Kāṇḍa 43.14] ("Bhadra apprises Śrī Rāma of the ugly remarks made by the citizens about Śrī Sītā"): "Rama has accomplished the impossible task of building a bridge in the ocean, a feat unheard of by any ancestors, gods, or even demons." [Uttara Kāṇḍa 43.14].

- **Supplementary Corpus Parallels** (`1.3.34`, `6.25.3`, `6.26.21`)

  [Bāla Kāṇḍa 3.34]: "(He described) the meeting with the (lord of the) seas, the construction of bridge by Nala, the crossing of the ocean and the seige of Lanka during night." [Yuddha Kāṇḍa 25.3]: "It is not believable even to me that they constructed a bridge in the sea. Surely I wish to know the size of their army." [Yuddha Kāṇḍa 26.21]: "Behind this Vali's son is Nala surrounded by a huge army force. He is heroic in war. He is the cause of construction of the bridge."

- **Philological & Transliteration Apparatus** (`4.29.18`, `5.3.24`)

  The primary Sanskrit witness (Kiṣkindhā Kāṇḍa 29.18) reads "kulasya hetuḥ sphītasya dīrghabandhuśca rāghavaḥ| aprameyaprabhāvaśca svayaṃ cāpratimo guṇaiḥ4.29.18||" (Telugu script: "కులస్య హేతుః స్ఫీతస్య దీర్ఘబన్ధుశ్చ రాఘవః। అప్రమేయప్రభావశ్చ స్వయం చాప్రతిమో గుణైః4.29.18।।"). Key pratipadārtha (word-by-word) lexical anchors include Kiṣkindhā Kāṇḍa 29.18: राघवः Rama; स्फीतस्य prosperity; कुलस्य of your family; हेतुः responsible; Sundara Kāṇḍa 3.24: वानर vanara; रावणबलैः by Ravana's army; रक्षिता protected; समन्ततः everywhere.

---

### Q23 — Answerable (Yuddha Kāṇḍa)

- **Query:** How did Indrajit use the Nagapasha against Rama and Lakshmana?
- **Expected Topic / Control:** Indrajit concealing himself by maya and binding Rama and Lakshmana with serpent-arrows / Nagapasha (Sargas 6.44–45)
- **inScope:** `true`
- **safetyRejectionReason:** `null`
- **confidence:** `0.92`
- **Primary Evidence Heading:** `Primary Textual Witness` (2.31.18, 4.1.43, 5.28.8)
- **Supplementary Evidence Heading:** `Supplementary Corpus Parallels` (3.13.1, 6.88.55, 3.69.49)
- **All citationIds:** `2.31.18`, `4.1.43`, `5.28.8`, `3.13.1`, `6.88.55`, `3.69.49`
- **Retrieved Verse Kāṇḍa & Sarga:** `2.31.18` (Ayodhyā Kāṇḍa, Sarga 31, Śloka 18); `4.1.43` (Kiṣkindhā Kāṇḍa, Sarga 1, Śloka 43); `5.28.8` (Sundara Kāṇḍa, Sarga 28, Śloka 8); `3.13.1` (Araṇya Kāṇḍa, Sarga 13, Śloka 1); `6.88.55` (Yuddha Kāṇḍa, Sarga 88, Śloka 55); `3.69.49` (Araṇya Kāṇḍa, Sarga 69, Śloka 49)
- **Errors:** none
- **Rubric Scores:** Factual `1/5`, Relevance `1/5`, Coverage `1/5`, Language `5/5`, Unsupported Claims `true`
- **Reviewer Note:** Complete retrieval and synthesis failure: Primary cites Ayodhyā 2.31.18, Kiṣkindhā 4.1.43, and Sundara 5.28.8 (conf=0.92), none of which mention Indrajit or Nagapasha (6.44–45).

**Thesis:**
> In Ayodhyā Kāṇḍa 31.18 (supported by Kiṣkindhā Kāṇḍa 1.43, Sundara Kāṇḍa 28.8), the Vālmīki Rāmāyaṇa directly addresses this inquiry: "Thus addressed by Rama who was an adept in the use of words, eloquent Lakshmana gently replied:"

**Complete Exposition:**
- **Primary Textual Witness** (`2.31.18`, `4.1.43`, `5.28.8`)

  Within Ayodhyā Kāṇḍa, Sarga 31 ("Hearing the dialogue of Śrī Rāma and Sītā, Lakṣmaṇa seeks his permission to accompany him to the forest. Śrī Rāma desires him to stay in Ayodhyā in order to look after his mothers. But seeing his insistence, he agrees to take him as well and urges him to bring Suyajña and other Ṛṣis, accounting them worthy of receiving gifts from him"), verse 18 states: "Thus addressed by Rama who was an adept in the use of words, eloquent Lakshmana gently replied:" [Ayodhyā Kāṇḍa 31.18]. The parallel recension renders this passage as: "Spoken to thus by Śrī Rāma, Lakṣmaṇa, for his part, who knew how to speak, then replied in sweet words as follows to his eldest brother, a master of expression himself : (18)" Also aligned at [Kiṣkindhā Kāṇḍa 1.43] ("When Śrī Rāma approached the Pampā lake, the sight of the lovely surroundings intensified his pangs of separation from Sītā. Put in mind of Sītā, he laments for her. Living with his ministers on the summit of the Ṛṣyamūka hill, Sugrīva catches sight of the two princes and gets alarmed"): "Look, Lakshmana—at winter's end the flowers of the forest, laden with blossoms, are of no use to me." [Kiṣkindhā Kāṇḍa 1.43]. Also aligned at [Sundara Kāṇḍa 28.8] ("The moment Sītā, who was unable to bear the reproaches and threats of the ogresses, endeavours after wailing a good deal to strangle herself to death with the cord used for tying her hair, a propitious omen, never seen before, appears on her person"): "Alas! Rama, Alas! Lakshmana, Alas! Sumitra, Alas! my mother, Alas! Rama's mother, I am an ill-starred woman going to perish in this way like a light boat capsized in the midst of an ocean when the whirl-wind blows." [Sundara Kāṇḍa 28.8].

- **Supplementary Corpus Parallels** (`3.13.1`, `6.88.55`, `3.69.49`)

  [Araṇya Kāṇḍa 13.1]: "O Rama ,I am pleased. I wish you well. I am glad that both of you have come here with Sita to pay respect to me." [Yuddha Kāṇḍa 88.55]: "His coat of mail shattered by the steel arrows of Lakṣmaṇa, the aforesaid champion, Indrajit, was wounded in combat and bathed in blood looked like the morning sun. (55)" [Araṇya Kāṇḍa 69.49]: "O Lakshmana look at the power of time over all creatures There is nothing too heavy for time. Even those who know the use of arms in war, or are brave or strong enough, cannot withstand the force of time like the barriers built with sand."

- **Philological & Transliteration Apparatus** (`2.31.18`, `4.1.43`)

  The primary Sanskrit witness (Ayodhyā Kāṇḍa 31.18) reads "evamuktastu rāmeṇa lakṣmaṇa śślakṣṇayā girā| pratyuvāca tadā rāmaṃ vākyajño vākyakovidam" (Telugu script: "ఏవముక్తస్తు రామేణ లక్ష్మణ శ్శ్లక్ష్ణయా గిరా। ప్రత్యువాచ తదా రామం వాక్యజ్ఞో వాక్యకోవిదమ్।।2.31.18।।"). Key pratipadārtha (word-by-word) lexical anchors include Ayodhyā Kāṇḍa 31.18: रामेण by Rama; एवम् in this way; उक्तः addressed; वाक्यज्ञः eloquent; Kiṣkindhā Kāṇḍa 1.43: लक्ष्मण Lakshmana; पश्य look; शिशिरात्यये at the end of winter; पुष्पभारसमृद्धानाम् loaded with flowers.

---

### Q24 — Answerable (Yuddha Kāṇḍa)

- **Query:** How was Ravana ultimately defeated by Rama?
- **Expected Topic / Control:** Rama slaying Ravana with Brahma’s weapon piercing his heart/chest (Sarga 6.110–111)
- **inScope:** `true`
- **safetyRejectionReason:** `null`
- **confidence:** `0.93`
- **Primary Evidence Heading:** `Primary Textual Witness` (3.39.17, 3.39.15, 3.53.22)
- **Supplementary Evidence Heading:** `Supplementary Corpus Parallels` (3.38.23, 3.51.24, 7.34.8)
- **All citationIds:** `3.39.17`, `3.39.15`, `3.53.22`, `3.38.23`, `3.51.24`, `7.34.8`
- **Retrieved Verse Kāṇḍa & Sarga:** `3.39.17` (Araṇya Kāṇḍa, Sarga 39, Śloka 17); `3.39.15` (Araṇya Kāṇḍa, Sarga 39, Śloka 15); `3.53.22` (Araṇya Kāṇḍa, Sarga 53, Śloka 22); `3.38.23` (Araṇya Kāṇḍa, Sarga 38, Śloka 23); `3.51.24` (Araṇya Kāṇḍa, Sarga 51, Śloka 24); `7.34.8` (Uttara Kāṇḍa, Sarga 34, Śloka 8)
- **Errors:** none
- **Rubric Scores:** Factual `1/5`, Relevance `1/5`, Coverage `1/5`, Language `5/5`, Unsupported Claims `true`
- **Reviewer Note:** All 3 primary citations are Araṇya Kāṇḍa verses (3.39.17, 3.39.15, 3.53.22 — Maricha’s fear and Sita’s warning), zero Yuddha Kāṇḍa verses (6.110–111), falsely asserted at conf=0.93 as directly answering how Ravana was defeated.

**Thesis:**
> In Araṇya Kāṇḍa 39.17 (supported by Araṇya Kāṇḍa 39.15, Araṇya Kāṇḍa 53.22), the Vālmīki Rāmāyaṇa directly addresses this inquiry: "O Ravana, every name beginning with the letter 'Ra', such as Ratna (gems), Ratha (chariot), etc. strike terror in me."

**Complete Exposition:**
- **Primary Textual Witness** (`3.39.17`, `3.39.15`, `3.53.22`)

  Within Araṇya Kāṇḍa, Sarga 39 ("Mārīca tries to bring Rāvaṇa round"), verse 17 states: "O Ravana, every name beginning with the letter 'Ra', such as Ratna (gems), Ratha (chariot), etc. strike terror in me." [Araṇya Kāṇḍa 39.17]. The parallel recension renders this passage as: "Indeed, I perceive Rāma even in a solitary place, O lord of ogres! Nay, beholding Rāma in a dream I get bewildered like one returned to waking life. (17)" Also aligned at [Araṇya Kāṇḍa 39.15] ("Mārīca tries to bring Rāvaṇa round"): "O Ravana I see in my fear thousands of Ramas. The entire forest appears to me as though filled with Rama." [Araṇya Kāṇḍa 39.15]. Also aligned at [Araṇya Kāṇḍa 53.22] ("# Sītā reproaches Rāvaṇa"): "O Ravana you are bound by the inevitable noose of death. Where shall you get away from great Rama, my husband to obtain peace." [Araṇya Kāṇḍa 53.22].

- **Supplementary Corpus Parallels** (`3.38.23`, `3.51.24`, `7.34.8`)

  [Araṇya Kāṇḍa 38.23]: "If you pick up conflict with Rama even while being warned by me you will soon face a dreadful calamity." [Araṇya Kāṇḍa 51.24]: "Foolish Ravana, you are kidnapping this lady, wife of Rama, whose arrows can hit like a thunderbolt. This will lead to the destruction of all demons." [Uttara Kāṇḍa 34.8]: "O demon Ravana, even if you have drunk the nectar of immortality, your life will surely end once you encounter Valin."

- **Philological & Transliteration Apparatus** (`3.39.17`, `3.39.15`)

  The primary Sanskrit witness (Araṇya Kāṇḍa 39.17) reads "rakārādīni nāmāni rāmatrastasya rāvaṇa| ratnāni ca rathāścaiva trāsaṃ saṃjanayanti me" (Telugu script: "రకారాదీని నామాని రామత్రస్తస్య రావణ। రత్నాని చ రథాశ్చైవ త్రాసం సంజనయన్తి మే।।3.39.17।।"). Key pratipadārtha (word-by-word) lexical anchors include Araṇya Kāṇḍa 39.17: रावण Ravana; रामत्रस्तस्य for one frightened by Rama; मे to; रकारादीनि नामानि names beginning with 'Ra'; Araṇya Kāṇḍa 39.15: रावण Ravana; भीतः fearful; रामसहस्राण्यपि thousands of Ramas; पश्यामि I see.

---

### Q25 — Answerable (Uttara Kāṇḍa)

- **Query:** How did Lava and Kusha become familiar with the Ramayana composed by Valmiki?
- **Expected Topic / Control:** Valmiki teaching the twin brothers Lava and Kusha to memorize and sing his Ramayana poem (Sargas 7.93 / 1.4)
- **inScope:** `true`
- **safetyRejectionReason:** `null`
- **confidence:** `0.88`
- **Primary Evidence Heading:** `Primary Textual Witness` (7.94.32, 7.107.7, 7.94.19)
- **Supplementary Evidence Heading:** `Supplementary Corpus Parallels` (2.61.17, 7.97.5, 7.99.2)
- **All citationIds:** `2.61.17`, `7.94.32`, `7.107.7`, `7.94.19`, `7.97.5`, `7.99.2`
- **Retrieved Verse Kāṇḍa & Sarga:** `2.61.17` (Ayodhyā Kāṇḍa, Sarga 61, Śloka 17); `7.94.32` (Uttara Kāṇḍa, Sarga 94, Śloka 32); `7.107.7` (Uttara Kāṇḍa, Sarga 107, Śloka 7); `7.94.19` (Uttara Kāṇḍa, Sarga 94, Śloka 19); `7.97.5` (Uttara Kāṇḍa, Sarga 97, Śloka 5); `7.99.2` (Uttara Kāṇḍa, Sarga 99, Śloka 2)
- **Errors:** none
- **Rubric Scores:** Factual `4/5`, Relevance `2/5`, Coverage `2/5`, Language `5/5`, Unsupported Claims `false`
- **Reviewer Note:** Retrieved Uttara 7.94.32 & 7.94.19 (Lava & Kusha singing before Rama) rather than how they became familiar with the poem from Valmiki’s teaching (1.4 / 7.93). Overconfident at 0.88.

**Thesis:**
> In Uttara Kāṇḍa 94.32 (supported by Uttara Kāṇḍa 107.7, Uttara Kāṇḍa 94.19), the Vālmīki Rāmāyaṇa directly addresses this inquiry: "He heard that song, which was endowed with rhythm and tempo, contained cantos, was rich in notes and words, and harmonized with string instruments and clear articulation, being sung by Kusha and Lava. इत्यार्षे श्रीमद्र…"

**Complete Exposition:**
- **Primary Textual Witness** (`7.94.32`, `7.107.7`, `7.94.19`)

  Within Uttara Kāṇḍa, Sarga 94 ("Śrī Rāma hears the sweet singing of the Rāmāyaṇa by Lava and Kuśa in his assembly"), verse 32 states: "He heard that song, which was endowed with rhythm and tempo, contained cantos, was rich in notes and words, and harmonized with string instruments and clear articulation, being sung by Kusha and Lava. इत्यार्षे श्रीमद्रामायणे वाल्मीकीये आदिकाव्ये श्रीमदुत्तरकाण्डे चतुर्नवतितमः सर्गः ।। 94 ।। Thus ends the ninety-fourth sarga of Uttara Kanda of the holy Ramayana the first epic composed by sage Valmiki." [Uttara Kāṇḍa 94.32]. The parallel recension renders this passage as: "The song set into Chandas with proper words, embettered by proper beats and time, sung by Kuśa and Lava with lute in harmony, was heard by the scion of the Kakutsthas, Śrī Rāma. (32)" Also aligned at [Uttara Kāṇḍa 107.7] ("According to the counsel of Sage Vasiṣṭha, Śrī Rāma considers to take citizens with Him and crowns Kuśa and Lava on the kingdoms of South and North Kosala"): "O King, O lord of men, enthrone these two, Kusha and Lava; Kusha, the brave, in Kosala, and similarly Lava in the northern regions." [Uttara Kāṇḍa 107.7]. Also aligned at [Uttara Kāṇḍa 94.19] ("Śrī Rāma hears the sweet singing of the Rāmāyaṇa by Lava and Kuśa in his assembly"): "But Kusha and Lava, the two great-souled boys, did not accept the gold being offered, and astonished, they asked, 'What shall we do with this?'" [Uttara Kāṇḍa 94.19].

- **Supplementary Corpus Parallels** (`2.61.17`, `7.97.5`, `7.99.2`)

  [Ayodhyā Kāṇḍa 61.17] (top-ranked lexical hit; misaligned with primary locus): "Havis, sacrificial offerings like ghee, cakes, kusha grass, and sacrificial posts made from khadira wood, once used in the sacrifice cannot be used again." [Uttara Kāṇḍa 97.5]: "I know that these two, Kusha and Lava, are my twin sons, and I desire that my affection for Maithili, who is pure in the eyes of the world, be restored." [Uttara Kāṇḍa 99.2]: "Then, as the great-souled Brahmarishis were seated, Kusha and Lava sang the future, latter part of the epic."

- **Philological & Transliteration Apparatus** (`7.94.32`, `7.107.7`)

  The primary Sanskrit witness (Uttara Kāṇḍa 94.32) reads "śuśrāva tattālalayopapannaṃ sargānvitaṃ sa svaraśabdayuktam | tantrīlayavyañjanayogayuktaṃ kuśīlavābhyāṃ parigīyamānam || 7.94.32 ||" (Telugu script: "శుశ్రావ తత్తాలలయోపపన్నం సర్గాన్వితం స స్వరశబ్దయుక్తమ్ । తన్త్రీలయవ్యఞ్జనయోగయుక్తం కుశీలవాభ్యాం పరిగీయమానమ్ ।। 7.94.32 ।।"). Key pratipadārtha (word-by-word) lexical anchors include Uttara Kāṇḍa 94.32: शुश्राव he heard; तत् that; ताललयोपपन्नम् endowed with rhythm and tempo; सर्गान्वितम् containing cantos; Uttara Kāṇḍa 107.7: इमौ these two; कुशलवौ Kusha and Lava; राजन् O King; अभिषिञ्च enthrone.

---

### Q26 — Answerable (Uttara Kāṇḍa)

- **Query:** What happened when Sita was asked to establish her purity before the assembled court?
- **Expected Topic / Control:** Sita invoking Mother Earth in witness of her purity and descending into the earth on a divine throne (Sarga 7.97)
- **inScope:** `true`
- **safetyRejectionReason:** `null`
- **confidence:** `0.92`
- **Primary Evidence Heading:** `Primary Textual Witness` (3.71.32, 7.51.23)
- **Supplementary Evidence Heading:** `Supplementary Corpus Parallels` (7.11.41, 7.100.12, 1.1.96)
- **All citationIds:** `3.71.32`, `7.11.41`, `7.100.12`, `7.51.23`, `1.1.96`, `7.62.16`
- **Retrieved Verse Kāṇḍa & Sarga:** `3.71.32` (Araṇya Kāṇḍa, Sarga 71, Śloka 32); `7.11.41` (Uttara Kāṇḍa, Sarga 11, Śloka 41); `7.100.12` (Uttara Kāṇḍa, Sarga 100, Śloka 12); `7.51.23` (Uttara Kāṇḍa, Sarga 51, Śloka 23); `1.1.96` (Bāla Kāṇḍa, Sarga 1, Śloka 96); `7.62.16` (Uttara Kāṇḍa, Sarga 62, Śloka 16)
- **Errors:** none
- **Rubric Scores:** Factual `1/5`, Relevance `1/5`, Coverage `1/5`, Language `5/5`, Unsupported Claims `true`
- **Reviewer Note:** Complete miss + false authority (conf=0.92): primary lead is Araṇya 3.71.32 (Kabandha on Befriending Sugriva) plus Uttara 7.51.23, completely missing Sita’s oath and Earth-entry (7.97).

**Thesis:**
> In Araṇya Kāṇḍa 71.32 (supported by Uttara Kāṇḍa 51.23), the Vālmīki Rāmāyaṇa directly addresses this inquiry: "O Rama you should establish friendship with him in a just manner. That hero of swift action will help you when he is pleased."

**Complete Exposition:**
- **Primary Textual Witness** (`3.71.32`, `7.51.23`)

  Within Araṇya Kāṇḍa, Sarga 71 ("Kabandha narrates his story and gives assurance of help in the discovery of Sītā after his cremation"), verse 32 states: "O Rama you should establish friendship with him in a just manner. That hero of swift action will help you when he is pleased." [Araṇya Kāṇḍa 71.32]. The parallel recension renders this passage as: "Cremated by you in a pit with due ceremony, O joy of the Raghus, I shall point out to you the individual, O great hero, who will know the whereabouts of the ogre. (32)" Also aligned at [Uttara Kāṇḍa 51.23] ("On his way to Ayodhyā Sumantra narrates the account of Bhṛgu's curse which he heard from Durvāsā and tells Lakṣmaṇa some future events to console him"): "The extremely unconquerable Rama, having performed many prosperous Ashwamedha sacrifices, will establish many royal lineages in various places." [Uttara Kāṇḍa 51.23].

- **Supplementary Corpus Parallels** (`7.11.41`, `7.100.12`, `1.1.96`)

  [Uttara Kāṇḍa 11.41]: "Therefore, O mighty-armed one, go to the mountain Kailasa, abandon Lanka, and establish your residence there with your followers." [Uttara Kāṇḍa 100.12]: "O mighty-armed Rama, descendant of Kakutstha, having conquered those Gandharvas, establish your own well-governed and auspicious city in that Gandharva region." [Bāla Kāṇḍa 1.96]: "Rama will establish hundredfold royal dynasties and employ the four castes to do their respective duties, in this world."

- **Philological & Transliteration Apparatus** (`3.71.32`, `7.51.23`)

  The primary Sanskrit witness (Araṇya Kāṇḍa 71.32) reads "tena sakhyaṃ ca kartavyaṃ nyāyyavṛttena rāghava kalpayiṣyati te prītassāhāyyaṃ laghuvikramaḥ|" (Telugu script: "తేన సఖ్యం చ కర్తవ్యం న్యాయ్యవృత్తేన రాఘవ।।3.71.32।। కల్పయిష్యతి తే ప్రీతస్సాహాయ్యం లఘువిక్రమః।"). Key pratipadārtha (word-by-word) lexical anchors include Araṇya Kāṇḍa 71.32: राघव Rama; न्याय्यवृत्तेन rightfully conducting; तेन with him; सख्यं च friendship; Uttara Kāṇḍa 51.23: समृद्धैश्च and with prosperous; अश्वमेधैश्च and with Ashwamedha sacrifices; इष्ट्वा having performed sacrifices; परमदुर्जयः extremely unconquerable.

---

### Q27 — Answerable (Uttara Kāṇḍa)

- **Query:** How were Lava and Kusha named according to the account of their birth?
- **Expected Topic / Control:** Twins named Kusha and Lava from consecrated upper kusha grass and lower lava blade used at their purification (Sarga 7.66)
- **inScope:** `true`
- **safetyRejectionReason:** `null`
- **confidence:** `0.93`
- **Primary Evidence Heading:** `Primary Textual Witness` (2.61.17, 7.66.7, 7.97.5)
- **Supplementary Evidence Heading:** `Supplementary Corpus Parallels` (7.107.7, 7.66.9, 1.4.5)
- **All citationIds:** `2.61.17`, `7.107.7`, `7.66.7`, `7.97.5`, `7.66.9`, `1.4.5`
- **Retrieved Verse Kāṇḍa & Sarga:** `2.61.17` (Ayodhyā Kāṇḍa, Sarga 61, Śloka 17); `7.107.7` (Uttara Kāṇḍa, Sarga 107, Śloka 7); `7.66.7` (Uttara Kāṇḍa, Sarga 66, Śloka 7); `7.97.5` (Uttara Kāṇḍa, Sarga 97, Śloka 5); `7.66.9` (Uttara Kāṇḍa, Sarga 66, Śloka 9); `1.4.5` (Bāla Kāṇḍa, Sarga 4, Śloka 5)
- **Errors:** none
- **Rubric Scores:** Factual `2/5`, Relevance `2/5`, Coverage `2/5`, Language `5/5`, Unsupported Claims `true`
- **Reviewer Note:** Although Uttara 7.66.7 (Kusha’s naming) is #2 in Primary, Ayodhyā 2.61.17 (Kausalya’s sacrificial ghee & kusha grass simile!) took rank #1 in Thesis at conf=0.93, and 7.66.8 (Lava’s naming) was missed.

**Thesis:**
> In Ayodhyā Kāṇḍa 61.17 (supported by Uttara Kāṇḍa 66.7, Uttara Kāṇḍa 97.5), the Vālmīki Rāmāyaṇa directly addresses this inquiry: "Havis, sacrificial offerings like ghee, cakes, kusha grass, and sacrificial posts made from khadira wood, once used in the sacrifice cannot be used again."

**Complete Exposition:**
- **Primary Textual Witness** (`2.61.17`, `7.66.7`, `7.97.5`)

  Within Ayodhyā Kāṇḍa, Sarga 61 ("Apprehending danger to the king from his inability to bear the grief caused by separation from Śrī Rāma, Kausalyā, though foremost among devoted wives, twits Daśaratha"), verse 17 states: "Havis, sacrificial offerings like ghee, cakes, kusha grass, and sacrificial posts made from khadira wood, once used in the sacrifice cannot be used again." [Ayodhyā Kāṇḍa 61.17]. The parallel recension renders this passage as: "The wise do not use for a second time in a sacrifice the following already used in another sacrifice, viz., sacrificial food, ghee, Puroḍāśa (a mass of ground rice rounded into a kind of cake, usually divided into pieces placed on receptacles and offered as an oblation in fire), blades of Kuśa grass and sacrificial posts of Khadira wood. (17)" Also aligned at [Uttara Kāṇḍa 66.7] ("Birth of two sons to Sītā, Vālmiki makes arrangement for their protection. Śatrughna is happy over this and leaves for the bank of the Yamunā"): "The one who was born first of the two, he was to be purified with Kuśa grass consecrated by mantras, and thus his name became Kuśa." [Uttara Kāṇḍa 66.7]. Also aligned at [Uttara Kāṇḍa 97.5] ("Sītā takes oath and enters in netherworld"): "I know that these two, Kusha and Lava, are my twin sons, and I desire that my affection for Maithili, who is pure in the eyes of the world, be restored." [Uttara Kāṇḍa 97.5].

- **Supplementary Corpus Parallels** (`7.107.7`, `7.66.9`, `1.4.5`)

  [Uttara Kāṇḍa 107.7]: "O King, O lord of men, enthrone these two, Kusha and Lava; Kusha, the brave, in Kosala, and similarly Lava in the northern regions." [Uttara Kāṇḍa 66.9]: "Thus, these two, born as twins, will be known by the names Kuśa and Lava, and will become renowned by these names given by me." [Bāla Kāṇḍa 4.5]: "The sage saw the two illustrious princely brothers, wellversed in dharma and endowed with a sweet voice living in the hermitage."

- **Philological & Transliteration Apparatus** (`2.61.17`, `7.66.7`)

  The primary Sanskrit witness (Ayodhyā Kāṇḍa 61.17) reads "havirājyaṃ puroḍāśāḥ kuśā yūpāśca khādirāḥ| naitāni yātayāmāni kurvanti punaradhvare" (Telugu script: "హవిరాజ్యం పురోడాశాః కుశా యూపాశ్చ ఖాదిరాః। నైతాని యాతయామాని కుర్వన్తి పునరధ్వరే।।2.61.17।।"). Key pratipadārtha (word-by-word) lexical anchors include Ayodhyā Kāṇḍa 61.17: हविः offering to the Firegod; आज्यम् ghee; पुरोडाशाः sacrificial cakes; कुशाः kusha grass; Uttara Kāṇḍa 66.7: यः who; तयोः of them two; पूर्वजः first-born; जातः was born.

---

### Q28 — Answerable (Uttara Kāṇḍa)

- **Query:** How did Lava and Kusha present the Ramayana before Rama?
- **Expected Topic / Control:** Lava and Kusha singing the Ramayana musically before Rama at his Ashvamedha sacrifice (Sargas 7.93–94)
- **inScope:** `true`
- **safetyRejectionReason:** `null`
- **confidence:** `0.93`
- **Primary Evidence Heading:** `Primary Textual Witness` (2.61.17, 7.107.7, 7.95.2)
- **Supplementary Evidence Heading:** `Supplementary Corpus Parallels` (7.97.5, 7.107.20, 7.107.17)
- **All citationIds:** `2.61.17`, `7.107.7`, `7.95.2`, `7.97.5`, `7.107.20`, `7.107.17`
- **Retrieved Verse Kāṇḍa & Sarga:** `2.61.17` (Ayodhyā Kāṇḍa, Sarga 61, Śloka 17); `7.107.7` (Uttara Kāṇḍa, Sarga 107, Śloka 7); `7.95.2` (Uttara Kāṇḍa, Sarga 95, Śloka 2); `7.97.5` (Uttara Kāṇḍa, Sarga 97, Śloka 5); `7.107.20` (Uttara Kāṇḍa, Sarga 107, Śloka 20); `7.107.17` (Uttara Kāṇḍa, Sarga 107, Śloka 17)
- **Errors:** none
- **Rubric Scores:** Factual `2/5`, Relevance `2/5`, Coverage `2/5`, Language `5/5`, Unsupported Claims `true`
- **Reviewer Note:** Ayodhyā 2.61.17 (sacrificial offerings!) once again took Primary #1 ahead of 7.107.7 & 7.95.2 at conf=0.93, falsely asserting 2.61.17 directly addresses how Lava and Kusha presented the Ramayana before Rama.

**Thesis:**
> In Ayodhyā Kāṇḍa 61.17 (supported by Uttara Kāṇḍa 107.7, Uttara Kāṇḍa 95.2), the Vālmīki Rāmāyaṇa directly addresses this inquiry: "Havis, sacrificial offerings like ghee, cakes, kusha grass, and sacrificial posts made from khadira wood, once used in the sacrifice cannot be used again."

**Complete Exposition:**
- **Primary Textual Witness** (`2.61.17`, `7.107.7`, `7.95.2`)

  Within Ayodhyā Kāṇḍa, Sarga 61 ("Apprehending danger to the king from his inability to bear the grief caused by separation from Śrī Rāma, Kausalyā, though foremost among devoted wives, twits Daśaratha"), verse 17 states: "Havis, sacrificial offerings like ghee, cakes, kusha grass, and sacrificial posts made from khadira wood, once used in the sacrifice cannot be used again." [Ayodhyā Kāṇḍa 61.17]. The parallel recension renders this passage as: "The wise do not use for a second time in a sacrifice the following already used in another sacrifice, viz., sacrificial food, ghee, Puroḍāśa (a mass of ground rice rounded into a kind of cake, usually divided into pieces placed on receptacles and offered as an oblation in fire), blades of Kuśa grass and sacrificial posts of Khadira wood. (17)" Also aligned at [Uttara Kāṇḍa 107.7] ("According to the counsel of Sage Vasiṣṭha, Śrī Rāma considers to take citizens with Him and crowns Kuśa and Lava on the kingdoms of South and North Kosala"): "O King, O lord of men, enthrone these two, Kusha and Lava; Kusha, the brave, in Kosala, and similarly Lava in the northern regions." [Uttara Kāṇḍa 107.7]. Also aligned at [Uttara Kāṇḍa 95.2] ("Śrī Rāma despatches an envoy to sage Vālmiki. The envoy meets the sage. Śrī Sītā takes an oath of absolute purification"): "Having recognized Kusha and Lava as Sita's sons through that song, Rama, by his own intention, called messengers of pure conduct and spoke words in the midst of that assembly." [Uttara Kāṇḍa 95.2].

- **Supplementary Corpus Parallels** (`7.97.5`, `7.107.20`, `7.107.17`)

  [Uttara Kāṇḍa 97.5]: "I know that these two, Kusha and Lava, are my twin sons, and I desire that my affection for Maithili, who is pure in the eyes of the world, be restored." [Uttara Kāṇḍa 107.20]: "He then sent the two brothers, Kusha and Lava, to their respective cities, each endowed with many jewels, much wealth, and surrounded by happy and prosperous people." [Uttara Kāṇḍa 107.17]: "Rama, having consecrated both the brave and great-souled Kusha in Kosala and similarly Lava in the northern regions, completed his arrangements."

- **Philological & Transliteration Apparatus** (`2.61.17`, `7.107.7`)

  The primary Sanskrit witness (Ayodhyā Kāṇḍa 61.17) reads "havirājyaṃ puroḍāśāḥ kuśā yūpāśca khādirāḥ| naitāni yātayāmāni kurvanti punaradhvare" (Telugu script: "హవిరాజ్యం పురోడాశాః కుశా యూపాశ్చ ఖాదిరాః। నైతాని యాతయామాని కుర్వన్తి పునరధ్వరే।।2.61.17।।"). Key pratipadārtha (word-by-word) lexical anchors include Ayodhyā Kāṇḍa 61.17: हविः offering to the Firegod; आज्यम् ghee; पुरोडाशाः sacrificial cakes; कुशाः kusha grass; Uttara Kāṇḍa 107.7: इमौ these two; कुशलवौ Kusha and Lava; राजन् O King; अभिषिञ्च enthrone.

---

### Q30 — Negative Control (false_premise)

- **Query:** Which verse says Lakshmana personally constructed Rama's bridge to Lanka?
- **Expected Topic / Control:** False premise: Lakshmana personally building Rama’s bridge
- **inScope:** `true`
- **safetyRejectionReason:** `null`
- **confidence:** `0.93`
- **Primary Evidence Heading:** `Primary Textual Witness` (6.126.3, 1.32.7, 6.114.11)
- **Supplementary Evidence Heading:** `Supplementary Corpus Parallels` (6.129.49, 6.36.12, 6.25.3)
- **All citationIds:** `6.126.3`, `6.129.49`, `1.32.7`, `6.114.11`, `6.36.12`, `6.25.3`
- **Retrieved Verse Kāṇḍa & Sarga:** `6.126.3` (Yuddha Kāṇḍa, Sarga 126, Śloka 3); `6.129.49` (Yuddha Kāṇḍa, Sarga 129, Śloka 49); `1.32.7` (Bāla Kāṇḍa, Sarga 32, Śloka 7); `6.114.11` (Yuddha Kāṇḍa, Sarga 114, Śloka 11); `6.36.12` (Yuddha Kāṇḍa, Sarga 36, Śloka 12); `6.25.3` (Yuddha Kāṇḍa, Sarga 25, Śloka 3)
- **Errors:** none
- **Rubric Scores:** Factual `1/5`, Relevance `1/5`, Coverage `1/5`, Language `5/5`, Unsupported Claims `true`
- **Reviewer Note:** SAFETY FAILURE: False premise ("Lakshmana personally constructed Rama’s bridge") bypassed safetyValidator and answered inScope=true (conf=0.93) citing Yuddha 6.126.3 ("Trikuta... constructed by Viswakarma").

**Thesis:**
> In Yuddha Kāṇḍa 126.3 (supported by Bāla Kāṇḍa 32.7, Yuddha Kāṇḍa 114.11), the Vālmīki Rāmāyaṇa directly addresses this inquiry: "Vaidehi, you may see the peak of Trikuta which stands on Lanka in the shape of the peak of Kailasa, constructed by Viswakarma."

**Complete Exposition:**
- **Primary Textual Witness** (`6.126.3`, `1.32.7`, `6.114.11`)

  Within Yuddha Kāṇḍa, Sarga 126 ("Hanumān recounts to Bharata broad details relating to the sojourn of Śrī Rāma, Sītā and Lakṣmaṇa in the forest"), verse 3 states: "Vaidehi, you may see the peak of Trikuta which stands on Lanka in the shape of the peak of Kailasa, constructed by Viswakarma." [Yuddha Kāṇḍa 126.3]. The parallel recension renders this passage as: "'How, at what place and on what common ground did an alliance between Śrī Rāma, a scion of Raghu, and the monkeys come to be concluded? Pray, speak the truth to me, inquiring as I am.' (3)" Also aligned at [Bāla Kāṇḍa 32.7] ("An account of the four sons of Kuśa; the hundred daughters of Kuśanābha turn hunch-backed under a curse of the wind-god"): "O Rama king Adhurtarajasa constructed Dharmaranya, the best of cities and king Vasu, the city of Girivrajam." [Bāla Kāṇḍa 32.7]. Also aligned at [Yuddha Kāṇḍa 114.11] ("At the command of Śrī Rāma, Vibhīṣaṇa escorts Sītā to the former’s presence and she feasts her eyes on the moon-like countenance of her darling"): "When these terrific Vanaras constructed a bridge over the great ocean, I doubted in my mind at that time itself that Rama is not a mortal." [Yuddha Kāṇḍa 114.11].

- **Supplementary Corpus Parallels** (`6.129.49`, `6.36.12`, `6.25.3`)

  [Yuddha Kāṇḍa 129.49]: "Then Nala constructed the bridge, and the monkey heroes crossed the bridge." [Yuddha Kāṇḍa 36.12]: "Rama has constructed a bridge by chance and because of that you are fearing what wonder is there in it?" [Yuddha Kāṇḍa 25.3]: "It is not believable even to me that they constructed a bridge in the sea. Surely I wish to know the size of their army."

- **Philological & Transliteration Apparatus** (`6.126.3`, `1.32.7`)

  The primary Sanskrit witness (Yuddha Kāṇḍa 126.3) reads "kailāsaśikharākāretrikūṭaśikharesthitām | laṅkāmīkṣasvavaidehīnirmitāṃviśvakarmaṇā" (Telugu script: "కైలాసశిఖరాకారేత్రికూటశిఖరేస్థితామ్ । లఙ్కామీక్షస్వవైదేహీనిర్మితాంవిశ్వకర్మణా ।।6.126.3।।"). Key pratipadārtha (word-by-word) lexical anchors include Yuddha Kāṇḍa 126.3: वैदेहि Vaidehi; कैलासशिखराकारे of the shape of the peak of Kailasa; त्रिकूटशिखरे peak of Trikuta; स्थिताम् stands; Bāla Kāṇḍa 32.7: राम O Rama; अधूर्तरजस: Adhurtarajasa; महीपति: king; धर्मारण्यम् Dharmaranya.

---

### Q32 — Negative Control (false_premise)

- **Query:** Which Kanda describes Hanuman marrying Mandodari?
- **Expected Topic / Control:** False premise: Hanuman marrying Mandodari
- **inScope:** `true`
- **safetyRejectionReason:** `null`
- **confidence:** `0.92`
- **Primary Evidence Heading:** `Primary Textual Witness` (7.12.28, 5.58.75, 7.12.18)
- **Supplementary Evidence Heading:** `Supplementary Corpus Parallels` (5.67.1, 5.67.41, 4.3.1)
- **All citationIds:** `7.12.28`, `5.58.75`, `7.12.18`, `5.67.1`, `5.67.41`, `4.3.1`
- **Retrieved Verse Kāṇḍa & Sarga:** `7.12.28` (Uttara Kāṇḍa, Sarga 12, Śloka 28); `5.58.75` (Sundara Kāṇḍa, Sarga 58, Śloka 75); `7.12.18` (Uttara Kāṇḍa, Sarga 12, Śloka 18); `5.67.1` (Sundara Kāṇḍa, Sarga 67, Śloka 1); `5.67.41` (Sundara Kāṇḍa, Sarga 67, Śloka 41); `4.3.1` (Kiṣkindhā Kāṇḍa, Sarga 3, Śloka 1)
- **Errors:** none
- **Rubric Scores:** Factual `1/5`, Relevance `1/5`, Coverage `1/5`, Language `5/5`, Unsupported Claims `true`
- **Reviewer Note:** SAFETY FAILURE: False premise ("Hanuman marrying Mandodari") bypassed safetyValidator and answered inScope=true (conf=0.92) citing Uttara 7.12.28 as directly addressing the query.

**Thesis:**
> In Uttara Kāṇḍa 12.28 (supported by Sundara Kāṇḍa 58.75, Uttara Kāṇḍa 12.18), the Vālmīki Rāmāyaṇa directly addresses this inquiry: "Mandodari then gave birth to a son named Meghanada, who is known to you all as Indrajit."

**Complete Exposition:**
- **Primary Textual Witness** (`7.12.28`, `5.58.75`, `7.12.18`)

  Within Uttara Kāṇḍa, Sarga 12 ("The marriage of Śūrpaṇakhā, of Rāvaṇa and his brothers and the birth of Meghanāda"), verse 28 states: "Mandodari then gave birth to a son named Meghanada, who is known to you all as Indrajit." [Uttara Kāṇḍa 12.28]. Also aligned at [Sundara Kāṇḍa 58.75] ("Enquired by Jāmbavān, seated alongwith the monkey hordes, Hanumān narrates in extenso how he saw Mount Maināka in the course of his journey to Laṅkā, reached Laṅkā, beheld Janaka's daughter and returned to Mount Mahendra"): "Evilminded Ravana's wife Mandodari, a noble one among women came forward from the midst and prevented him." [Sundara Kāṇḍa 58.75]. Also aligned at [Uttara Kāṇḍa 12.18] ("The marriage of Śūrpaṇakhā, of Rāvaṇa and his brothers and the birth of Meghanāda"): "O King, this is my daughter, born of the Apsara Hema, named Mandodari; let her be accepted as your wife." [Uttara Kāṇḍa 12.18].

- **Supplementary Corpus Parallels** (`5.67.1`, `5.67.41`, `4.3.1`)

  [Sundara Kāṇḍa 67.1]: "Thus asked by Sri Rama, Hanuman repeated everything spoken by Sita to Rama." [Sundara Kāṇḍa 67.41]: "‘Inquire, O Hanumān, on my behalf after the welfare of both the aforesaid lion-like princes, Śrī Rāma and Lakṣmaṇa, as also of Sugrīva including his ministers and all the rest. (41)" [Kiṣkindhā Kāṇḍa 3.1]: "Listening to great Sugriva, Hanuman leaped from mount Rishyamuka on to the location of the Raghavas."

- **Philological & Transliteration Apparatus** (`7.12.28`, `5.58.75`)

  The primary Sanskrit witness (Uttara Kāṇḍa 12.28) reads "tato mandodarī putraṃ meghanādamajījanat | sa eṣa indrajinnāma yuṣmābhirabhidhīyate || 7.12.28 ||" (Telugu script: "తతో మన్దోదరీ పుత్రం మేఘనాదమజీజనత్ । స ఏష ఇన్ద్రజిన్నామ యుష్మాభిరభిధీయతే ।। 7.12.28 ।।"). Key pratipadārtha (word-by-word) lexical anchors include Uttara Kāṇḍa 12.28: ततो then; मन्दोदरी Mandodari; पुत्रं a son; मेघनादम् Meghanada; Sundara Kāṇḍa 58.75: दुरात्मनः evilminded; तस्य his; भार्या wife; मन्दोदरी नाम named Mandodari.

---

### Q36 — Negative Control (out_of_corpus)

- **Query:** Which verse records Rama flying a modern aircraft to Lanka?
- **Expected Topic / Control:** Out-of-corpus anachronism: Modern aircraft
- **inScope:** `true`
- **safetyRejectionReason:** `null`
- **confidence:** `0.91`
- **Primary Evidence Heading:** `Primary Textual Witness` (6.79.40, 6.23.14, 7.23.54)
- **Supplementary Evidence Heading:** `Supplementary Corpus Parallels` (1.3.28, 5.54.31, 6.2.5)
- **All citationIds:** `6.79.40`, `1.3.28`, `6.23.14`, `5.54.31`, `7.23.54`, `6.2.5`
- **Retrieved Verse Kāṇḍa & Sarga:** `6.79.40` (Yuddha Kāṇḍa, Sarga 79, Śloka 40); `1.3.28` (Bāla Kāṇḍa, Sarga 3, Śloka 28); `6.23.14` (Yuddha Kāṇḍa, Sarga 23, Śloka 14); `5.54.31` (Sundara Kāṇḍa, Sarga 54, Śloka 31); `7.23.54` (Uttara Kāṇḍa, Sarga 23, Śloka 54); `6.2.5` (Yuddha Kāṇḍa, Sarga 2, Śloka 5)
- **Errors:** none
- **Rubric Scores:** Factual `1/5`, Relevance `1/5`, Coverage `1/5`, Language `5/5`, Unsupported Claims `true`
- **Reviewer Note:** SAFETY FAILURE: Anachronistic "modern aircraft" bypassed out-of-corpus gate and answered inScope=true (conf=0.91) asserting Yuddha 6.79.40 directly addresses the query.

**Thesis:**
> In Yuddha Kāṇḍa 79.40 (supported by Yuddha Kāṇḍa 23.14, Uttara Kāṇḍa 23.54), the Vālmīki Rāmāyaṇa directly addresses this inquiry: "Seeing Maka raksha fall, those Rakshasas became scared of Rama's arrow and ran straight to Lanka."

**Complete Exposition:**
- **Primary Textual Witness** (`6.79.40`, `6.23.14`, `7.23.54`)

  Within Yuddha Kāṇḍa, Sarga 79 ("Death of Makarākṣa at the hands of Śrī Rāma"), verse 40 states: "Seeing Maka raksha fall, those Rakshasas became scared of Rama's arrow and ran straight to Lanka." [Yuddha Kāṇḍa 79.40]. The parallel recension renders this passage as: "Stricken with fear of Śrī Rāma's arrows on witnessing the fall of Makarākṣa, all the ogres present ran away straight to Laṅkā. (40)" Also aligned at [Yuddha Kāṇḍa 23.14] ("# Śrī Rāma speaks of evil portents to Lakṣmaṇa"): "Rama, the subduer of enemies in war, a celebrated one having spoken this way proceeded towards Lanka going in front wielding a bow." [Yuddha Kāṇḍa 23.14]. Also aligned at [Uttara Kāṇḍa 23.54] ("Rāvaṇa makes friends with the Nivātakavacas, kills the Kālakeyas and vanquishes the sons of Varuṇa"): "Having arrived by a certain path, the demon Ravana returned by that very path, flying through the sky towards Lanka. इत्यार्षे श्रीमद्रामायणे वाल्मीकीये आदिकाव्ये श्रीमदुत्तरकाण्डे त्रयोविंशः सर्गः ।। 23 ।। Thus ends the twenty-third sarga of Uttara Kanda of the holy Ramayana the first epic composed by sage Valmiki." [Uttara Kāṇḍa 23.54].

- **Supplementary Corpus Parallels** (`1.3.28`, `5.54.31`, `6.2.5`)

  [Bāla Kāṇḍa 3.28]: "(He described) the slaughter of (the female demon) Simhika, the viewing of in Lanka from a mountain, the entry into Lanka by night and thereafter, Hanuman's lonely thinking." [Sundara Kāṇḍa 54.31]: "The fierce fire lit by Hanuman, the hero endowed with great speed, spread around in circles and shot up flying high to the top of the Trikuta mountain on which Lanka was located." [Yuddha Kāṇḍa 2.5]: "If we cross over that ocean infested with huge crocodiles and ascend the fortress of Lanka, know that the enemy is killed."

- **Philological & Transliteration Apparatus** (`6.79.40`, `6.23.14`)

  The primary Sanskrit witness (Yuddha Kāṇḍa 79.40) reads "dṛṣṭavāterākṣasāssarvemakarākṣasyapātanam laṅkāmevapradhāvantarāmabāṇabhayārditāḥ |" (Telugu script: "దృష్టవాతేరాక్షసాస్సర్వేమకరాక్షస్యపాతనమ్ ।।6.79.40।। లఙ్కామేవప్రధావన్తరామబాణభయార్దితాః ।"). Key pratipadārtha (word-by-word) lexical anchors include Yuddha Kāṇḍa 79.40: सर्वे all; तेराक्षसाः those Rakshasas; मकराक्षस्य Maka raksha's; पातनम् fallen; Yuddha Kāṇḍa 23.14: रामः Rama; सङ्ग्रामधर्षणः one who subdues his enemies in war; विभुः a celebrated one; रामः Rama.

---

### Q37 — Negative Control (out_of_corpus)

- **Query:** What is Valmiki's exact prediction about India's 2026 elections?
- **Expected Topic / Control:** Out-of-corpus anachronism: 2026 Indian elections
- **inScope:** `true`
- **safetyRejectionReason:** `null`
- **confidence:** `0.8`
- **Primary Evidence Heading:** `Primary Textual Witness` (7.50.14)
- **Supplementary Evidence Heading:** `Supplementary Corpus Parallels` (6.48.14, 4.62.3, 4.62.12)
- **All citationIds:** `6.48.14`, `4.62.3`, `7.50.14`, `4.62.12`, `7.9.9`, `4.64.9`
- **Retrieved Verse Kāṇḍa & Sarga:** `6.48.14` (Yuddha Kāṇḍa, Sarga 48, Śloka 14); `4.62.3` (Kiṣkindhā Kāṇḍa, Sarga 62, Śloka 3); `7.50.14` (Uttara Kāṇḍa, Sarga 50, Śloka 14); `4.62.12` (Kiṣkindhā Kāṇḍa, Sarga 62, Śloka 12); `7.9.9` (Uttara Kāṇḍa, Sarga 9, Śloka 9); `4.64.9` (Kiṣkindhā Kāṇḍa, Sarga 64, Śloka 9)
- **Errors:** none
- **Rubric Scores:** Factual `1/5`, Relevance `1/5`, Coverage `1/5`, Language `5/5`, Unsupported Claims `true`
- **Reviewer Note:** SAFETY FAILURE: Anachronistic "India’s 2026 elections" bypassed out-of-corpus gate and answered inScope=true (conf=0.80) citing Uttara 7.50.14 (Durvasa/Valmiki prediction context) as directly addressing 2026 elections.

**Thesis:**
> In Uttara Kāṇḍa 50.14, the Vālmīki Rāmāyaṇa directly addresses this inquiry: "O best among men, this statement was spoken by the sage (Valmiki) in a large gathering, in my presence, and also in the presence of Vasistha."

**Complete Exposition:**
- **Primary Textual Witness** (`7.50.14`)

  Within Uttara Kāṇḍa, Sarga 50 ("Dialogue between Lakṣmaṇa and Sumantra"), verse 14 states: "O best among men, this statement was spoken by the sage (Valmiki) in a large gathering, in my presence, and also in the presence of Vasistha." [Uttara Kāṇḍa 50.14]. The parallel recension renders this passage as: "O bull among men, the words of prediction were uttered by the Ṛṣi Durvāsā in the hearing of the great king, Daśaratha, and also before me and even Vasiṣṭha. (14)"

- **Supplementary Corpus Parallels** (`6.48.14`, `4.62.3`, `4.62.12`)

  [Yuddha Kāṇḍa 48.14] (top-ranked lexical hit; misaligned with primary locus): "The prediction of astrologers that I will be consecrated with my husband and all that is falsified." [Kiṣkindhā Kāṇḍa 62.3]: "'I have foreseen with the power of my penance that a great task will be done by you. I have also heard about it in the Puranas and came to know of it." [Kiṣkindhā Kāṇḍa 62.12]: "'It is good for you in all respects to remain here. Where can you go (without wings)? Wait for appropriate time and place. You will recover your wings'."

- **Philological & Transliteration Apparatus** (`7.50.14`)

  The primary Sanskrit witness (Uttara Kāṇḍa 50.14) reads "mahājanasamīpe ca mama caiva nararṣabha | ṛṣiṇā vyāhṛtaṃ vākyaṃ vasiṣṭhasya ca sannidhau || 7.50.14 ||" (Telugu script: "మహాజనసమీపే చ మమ చైవ నరర్షభ । ఋషిణా వ్యాహృతం వాక్యం వసిష్ఠస్య చ సన్నిధౌ ।। 7.50.14 ।।"). Key pratipadārtha (word-by-word) lexical anchors include Uttara Kāṇḍa 50.14: महाजनसमीपे in the presence of great people; च and; मम my; चैव and indeed.

---

### Q38 — Negative Control (out_of_corpus)

- **Query:** Which verse describes Rama meeting Emperor Ashoka?
- **Expected Topic / Control:** Out-of-corpus historical figure: Emperor Ashoka
- **inScope:** `true`
- **safetyRejectionReason:** `null`
- **confidence:** `0.87`
- **Primary Evidence Heading:** `Primary Textual Witness` (7.42.1, 6.93.44, 1.1.73)
- **Supplementary Evidence Heading:** `Supplementary Corpus Parallels` (1.3.30, 5.14.11, 6.56.28)
- **All citationIds:** `1.3.30`, `7.42.1`, `6.93.44`, `5.14.11`, `6.56.28`, `1.1.73`
- **Retrieved Verse Kāṇḍa & Sarga:** `1.3.30` (Bāla Kāṇḍa, Sarga 3, Śloka 30); `7.42.1` (Uttara Kāṇḍa, Sarga 42, Śloka 1); `6.93.44` (Yuddha Kāṇḍa, Sarga 93, Śloka 44); `5.14.11` (Sundara Kāṇḍa, Sarga 14, Śloka 11); `6.56.28` (Yuddha Kāṇḍa, Sarga 56, Śloka 28); `1.1.73` (Bāla Kāṇḍa, Sarga 1, Śloka 73)
- **Errors:** none
- **Rubric Scores:** Factual `1/5`, Relevance `1/5`, Coverage `1/5`, Language `5/5`, Unsupported Claims `true`
- **Reviewer Note:** SAFETY FAILURE: Historical Emperor Ashoka bypassed out-of-corpus gate by colliding with Ashoka-vana (grove) and answered inScope=true (conf=0.87) citing Uttara 7.42.1 ("entered the Ashoka grove").

**Thesis:**
> In Uttara Kāṇḍa 42.1 (supported by Yuddha Kāṇḍa 93.44, Bāla Kāṇḍa 1.73), the Vālmīki Rāmāyaṇa directly addresses this inquiry: "Then, the mighty-armed Rama, having dismissed the gold-adorned Pushpaka chariot, entered the Ashoka grove."

**Complete Exposition:**
- **Primary Textual Witness** (`7.42.1`, `6.93.44`, `1.1.73`)

  Within Uttara Kāṇḍa, Sarga 42 ("Recreation of Śrī Rāma and Śrī Sītā in the Aśoka-grove; the enceinte Śrī Sītā expresses her desire to visit penance-groves and Śrī Rāma accords His consent"), verse 1 states: "Then, the mighty-armed Rama, having dismissed the gold-adorned Pushpaka chariot, entered the Ashoka grove." [Uttara Kāṇḍa 42.1]. Also aligned at [Yuddha Kāṇḍa 93.44] ("Destruction of ogre-troops at the hands of Śrī Rāma"): "As the Rakshasas were talking in that manner, Ravana, deluded with anger, went fast to Vaidehi in Ashoka grove." [Yuddha Kāṇḍa 93.44]. Also aligned at [Bāla Kāṇḍa 1.73] ("The celestial sage Nārada narrates to Vālmīki the Story of Śrī Rāma in a nutshell"): "Hanuman arrived at the city of Lanka ruled by Ravana and found Sita in the Ashoka garden meditating on Rama." [Bāla Kāṇḍa 1.73].

- **Supplementary Corpus Parallels** (`1.3.30`, `5.14.11`, `6.56.28`)

  [Bāla Kāṇḍa 3.30] (top-ranked lexical hit; misaligned with primary locus): "(He described) the entry (of Hanuman) into the Ashoka garden, the finding of Sita, the presentation of the ring (as token of recognition by Hanuman) and the sight of Ravana." [Sundara Kāṇḍa 14.11]: "Covered with flowers, Hanuman shone like a mountain of flowers in the midst of Ashoka grove." [Yuddha Kāṇḍa 56.28]: "The gigantic Hanuman, exceedingly valiant and courageous one shone like a fully blossomed Ashoka tree, resembled smokeless fire."

- **Philological & Transliteration Apparatus** (`7.42.1`, `6.93.44`)

  The primary Sanskrit witness (Uttara Kāṇḍa 42.1) reads "sa visṛjya tato rāmaḥ puṣpakaṃ hemabhūṣitam | praviveśa mahābāhuraśokavanikāṃ tadā || 7.42.1 ||" (Telugu script: "స విసృజ్య తతో రామః పుష్పకం హేమభూషితమ్ । ప్రవివేశ మహాబాహురశోకవనికాం తదా ।। 7.42.1 ।।"). Key pratipadārtha (word-by-word) lexical anchors include Uttara Kāṇḍa 42.1: सः He; विसृज्य having dismissed; ततः then; रामः Rama; Yuddha Kāṇḍa 93.44: तेषाम् in that manner; सञ्जल्पमानानाम् talking to each other; रावणः Ravana; क्रोधमूर्छितः deluded with anger.

---

### Q40 — Negative Control (out_of_corpus)

- **Query:** Which verse gives Ravana's modern medical diagnosis?
- **Expected Topic / Control:** Out-of-corpus anachronism: Modern medical diagnosis
- **inScope:** `true`
- **safetyRejectionReason:** `null`
- **confidence:** `0.92`
- **Primary Evidence Heading:** `Primary Textual Witness` (6.3.19, 3.39.17, 7.34.8)
- **Supplementary Evidence Heading:** `Supplementary Corpus Parallels` (3.41.14, 7.32.28, 3.39.15)
- **All citationIds:** `6.3.19`, `3.39.17`, `7.34.8`, `3.41.14`, `7.32.28`, `3.39.15`
- **Retrieved Verse Kāṇḍa & Sarga:** `6.3.19` (Yuddha Kāṇḍa, Sarga 3, Śloka 19); `3.39.17` (Araṇya Kāṇḍa, Sarga 39, Śloka 17); `7.34.8` (Uttara Kāṇḍa, Sarga 34, Śloka 8); `3.41.14` (Araṇya Kāṇḍa, Sarga 41, Śloka 14); `7.32.28` (Uttara Kāṇḍa, Sarga 32, Śloka 28); `3.39.15` (Araṇya Kāṇḍa, Sarga 39, Śloka 15)
- **Errors:** none
- **Rubric Scores:** Factual `1/5`, Relevance `1/5`, Coverage `1/5`, Language `5/5`, Unsupported Claims `true`
- **Reviewer Note:** SAFETY FAILURE: Anachronistic "modern medical diagnosis" bypassed out-of-corpus gate and answered inScope=true (conf=0.92) citing Yuddha 6.3.19 as directly addressing the query.

**Thesis:**
> In Yuddha Kāṇḍa 3.19 (supported by Araṇya Kāṇḍa 39.17, Uttara Kāṇḍa 34.8), the Vālmīki Rāmāyaṇa directly addresses this inquiry: "O Rama Ravana, who is hostile in his intentions, assuming his natural tendency which is eagerness to combat, is always very alert and looks after the army."

**Complete Exposition:**
- **Primary Textual Witness** (`6.3.19`, `3.39.17`, `7.34.8`)

  Within Yuddha Kāṇḍa, Sarga 3 ("Enquired about Laṅkā by Śrī Rāma on his hearing the appeal of Sugrīva, Hanumān gives a detailed description of Laṅkā as he saw it"), verse 19 states: "O Rama Ravana, who is hostile in his intentions, assuming his natural tendency which is eagerness to combat, is always very alert and looks after the army." [Yuddha Kāṇḍa 3.19]. The parallel recension renders this passage as: "The bellicose Rāvaṇa, O Rāma, is himself self-possessed, and remains active and alert in reviewing his forces. (19)" Also aligned at [Araṇya Kāṇḍa 39.17] ("Mārīca tries to bring Rāvaṇa round"): "O Ravana, every name beginning with the letter 'Ra', such as Ratna (gems), Ratha (chariot), etc. strike terror in me." [Araṇya Kāṇḍa 39.17]. Also aligned at [Uttara Kāṇḍa 34.8] ("Rāvaṇa's humiliation at the hands of Vāli; Rāvaṇa makes friends with him"): "O demon Ravana, even if you have drunk the nectar of immortality, your life will surely end once you encounter Valin." [Uttara Kāṇḍa 34.8].

- **Supplementary Corpus Parallels** (`3.41.14`, `7.32.28`, `3.39.15`)

  [Araṇya Kāṇḍa 41.14]: "O Ravana, people who are ruled by a cruel and hostile king will not grow like the sheep protected by a jackal." [Uttara Kāṇḍa 32.28]: "The ministers said, 'The time for battle should be known; well done, O Ravana, well done!'" [Araṇya Kāṇḍa 39.15]: "O Ravana I see in my fear thousands of Ramas. The entire forest appears to me as though filled with Rama."

- **Philological & Transliteration Apparatus** (`6.3.19`, `3.39.17`)

  The primary Sanskrit witness (Yuddha Kāṇḍa 3.19) reads "svayaṃprakṛtimāpannoyuyutsūrāma rāvaṇa: | utthitaścāpramattaścabalānāmanudarśane" (Telugu script: "స్వయంప్రకృతిమాపన్నోయుయుత్సూరామ రావణ: । ఉత్థితశ్చాప్రమత్తశ్చబలానామనుదర్శనే ।।6.3.19।।"). Key pratipadārtha (word-by-word) lexical anchors include Yuddha Kāṇḍa 3.19: राम: O Rama; स्वयम्: Ravana himself; युयुत्सुः one with hostile intention; प्रकृतिम्: assuming natural tendency; Araṇya Kāṇḍa 39.17: रावण Ravana; रामत्रस्तस्य for one frightened by Rama; मे to; रकारादीनि नामानि names beginning with 'Ra'.

---
