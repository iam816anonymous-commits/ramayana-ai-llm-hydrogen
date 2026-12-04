import assert from 'assert';
import fs from 'fs';
import path from 'path';
import { ramayanaEngine } from '../src/server/ramayanaEngine';
import type { ScholarlyResponse } from '../src/shared/types';

function assertNoDoubledQuotes(res: ScholarlyResponse, label: string) {
  assert.ok(!res.thesis.includes('""'), `${label}: thesis contains doubled quotes ("")`);
  assert.ok(!res.thesis.includes('““') && !res.thesis.includes('””'), `${label}: thesis contains doubled curly quotes`);
  for (const sec of res.exposition) {
    assert.ok(!sec.body.includes('""'), `${label} [${sec.heading}]: body contains doubled quotes ("")`);
    assert.ok(
      !sec.body.includes('““') && !sec.body.includes('””'),
      `${label} [${sec.heading}]: body contains doubled curly quotes`
    );
  }
}

function assertExpositionCitationsSubset(res: ScholarlyResponse, label: string) {
  const validIds = new Set(res.citations.map((c) => c.shloka.id));
  for (const sec of res.exposition) {
    for (const id of sec.citationIds) {
      assert.ok(validIds.has(id), `${label}: exposition references ${id} absent from citations`);
    }
  }
}

function runSynthesisTests() {
  const rootDir = process.cwd();
  if (!ramayanaEngine.isReady()) {
    ramayanaEngine.loadCorpus(path.join(rootDir, 'data'));
  }

  // 1. B01: Valmiki asking Narada — no Kraunca-bird leakage, 1.1.2 Primary, 6.131.109 Supplementary
  const b01 = ramayanaEngine.query(
    'What qualities did Valmiki ask Narada about when seeking an exemplary person in the world?'
  );
  assert.strictEqual(b01.inScope, true, 'B01 should be inScope');
  assert.ok(b01.confidence >= 0.85 && b01.confidence <= 0.94, `B01 calibrated confidence expected 0.85..0.94, got ${b01.confidence}`);
  assert.ok(!/krau[ñn]ca|2\.15|genesis of the ādikāvya/i.test(b01.thesis), 'B01 thesis must not inject unrelated Kraunca episode');
  assert.ok(b01.exposition[0].citationIds.includes('1.1.2'), 'B01 primary witness must include 1.1.2');
  assert.ok(
    b01.exposition[1]?.citationIds.includes('6.131.109') &&
      !b01.exposition[0].citationIds.includes('6.131.109'),
    'B01 must separate 6.131.109 into supplementary parallels'
  );
  assertNoDoubledQuotes(b01, 'B01');
  assertExpositionCitationsSubset(b01, 'B01');

  // 2. A01: Kaikeyi's two boons — no Citrakuta/paduka leakage, flags misaligned 6.131.23, elevates 2.107.6/2.107.5
  const a01 = ramayanaEngine.query(
    'What were the two boons Kaikeyi demanded from King Dasharatha in Ayodhya Kanda?'
  );
  assert.strictEqual(a01.inScope, true, 'A01 should be inScope');
  assert.ok(a01.confidence < 0.7, `A01 partial retrieval confidence must be < 0.70, got ${a01.confidence}`);
  assert.strictEqual(a01.citations[0]?.shloka.id, '6.131.23', 'A01 citations[0] order preserved for retrieval parity');
  assert.ok(!/citrak[ūu][ṭt]a|p[āa]duk[āa]|nandigr[āa]ma/i.test(a01.thesis), 'A01 thesis must not leak unrelated Ayodhya summary themes');
  assert.ok(/Yuddha Kāṇḍa 131\.23/.test(a01.thesis) && /Ayodhyā Kāṇḍa 107\.6/.test(a01.thesis), 'A01 thesis must qualify misaligned 6.131.23 and highlight 2.107.6');
  assert.ok(a01.exposition[0].citationIds.includes('2.107.6'), 'A01 primary section should elevate Ayodhya 2.107.6');
  assertNoDoubledQuotes(a01, 'A01');
  assertExpositionCitationsSubset(a01, 'A01');

  // 3. B08 & K08: Weak cross-Kanda Telugu lexical hits must qualify honestly with low confidence & Telugu prose
  const b08 = ramayanaEngine.query(
    'వాల్మీకి మహర్షి నారదుడిని సకల సద్గుణసంపన్నుడైన పురుషుని గురించి ఏమని అడిగారు?'
  );
  assert.strictEqual(b08.inScope, true, 'B08 remains inScope');
  assert.ok(b08.confidence <= 0.45, `B08 weak match confidence expected <= 0.45, got ${b08.confidence}`);
  assert.ok(/[\u0C00-\u0C7F]/.test(b08.thesis) && !/[A-Za-z]{20,}/.test(b08.thesis), 'B08 thesis must be Telugu with no English thematic leakage');
  assert.ok(/కేవలం ప్రాథమిక పద-సరిపోలికలు మాత్రమే/.test(b08.thesis), 'B08 thesis must state lexical-only match caveat');
  assertExpositionCitationsSubset(b08, 'B08');

  const k08 = ramayanaEngine.query(
    'రాముడు మరియు సుగ్రీవుల మైత్రి అగ్నిసాక్షిగా కిష్కింధకాండలో ఎలా కుదిరింది?'
  );
  assert.strictEqual(k08.inScope, true, 'K08 remains inScope');
  assert.ok(k08.confidence <= 0.45, `K08 weak match confidence expected <= 0.45, got ${k08.confidence}`);
  assert.ok(/[\u0C00-\u0C7F]/.test(k08.thesis), 'K08 thesis must be in Telugu script');
  assertExpositionCitationsSubset(k08, 'K08');

  // 4. R08 & U08 & S08: Telugu prose purity + partial qualification (no English THEMATIC_ANCHORS leakage)
  const r08 = ramayanaEngine.query(
    'రామో విగ్రహవాన్ ధర్మః అని అరణ్యకాండలో మారీచుడు రాముడి గురించి ఏమి చెప్పాడు?'
  );
  assert.strictEqual(r08.inScope, true, 'R08 inScope');
  assert.ok(r08.confidence >= 0.85, `R08 exact semantic match expected >= 0.85, got ${r08.confidence}`);
  assert.ok(!/Vālmīki’s inquiry|Mārīca’s dictum/i.test(r08.thesis), 'R08 Telugu thesis must not append raw English thematicNote');
  assert.ok(r08.exposition[0].citationIds.includes('3.37.13'), 'R08 primary witness includes 3.37.13');

  const u08 = ramayanaEngine.query(
    'ఉత్తరకాండలో కుశ లవుల జననం మరియు వారి నామకరణం వాల్మీకి ఆశ్రమంలో ఎలా జరిగింది?'
  );
  assert.strictEqual(u08.inScope, true, 'U08 inScope');
  assert.ok(u08.confidence < 0.7, `U08 partial match confidence expected < 0.70, got ${u08.confidence}`);
  assert.ok(!/genesis of the Ādikāvya|Krauñca/i.test(u08.thesis), 'U08 Telugu thesis must not leak English Kraunca note');
  assert.ok(u08.exposition[0].citationIds.includes('7.66.7'), 'U08 must elevate Uttara 7.66.7 into primary witness');

  const s08 = ramayanaEngine.query(
    'అశోకవనంలో రాక్షస స్త్రీల మధ్య ఉన్న సీతమ్మను హనుమంతుడు ఏ స్థితిలో చూశాడు?'
  );
  assert.strictEqual(s08.inScope, true, 'S08 inScope');
  assert.ok(s08.confidence < 0.7, `S08 partial retrieval without 5.15.18 must stay < 0.70, got ${s08.confidence}`);
  assert.ok(!s08.exposition[0].citationIds.includes('1.3.30'), 'S08 must not treat Bala 1.3.30 summary index as primary');

  // 5. S01 & B07 & A04: Honest partial qualification in English
  const s01 = ramayanaEngine.query(
    'Whom did Hanuman salute at Mahendra before leaping across the ocean to Lanka, and what vow did he declare?'
  );
  assert.strictEqual(s01.inScope, true, 'S01 inScope');
  assert.ok(s01.confidence < 0.7, `S01 partial confidence expected < 0.70, got ${s01.confidence}`);
  assert.ok(s01.exposition[0].citationIds.includes('5.1.8'), 'S01 must elevate Sundara 5.1.8 into primary witness');
  assert.ok(/Yuddha Kāṇḍa 118\.7/.test(s01.thesis) && /Sundara Kāṇḍa 1\.8/.test(s01.thesis), 'S01 thesis qualifies 6.118.7 vs 5.1.8');
  assertNoDoubledQuotes(s01, 'S01');

  const b07 = ramayanaEngine.query(
    "How did Rama break Shiva's bow before Janaka and marry Sita in the presence of Agni?"
  );
  assert.ok(b07.confidence < 0.7, `B07 partial match expected < 0.70, got ${b07.confidence}`);
  assertNoDoubledQuotes(b07, 'B07');

  const a04 = ramayanaEngine.query(
    'Who accompanied Rama up to the boat before Rama crossed the river with the boatmen?'
  );
  assert.ok(a04.confidence < 0.7, `A04 partial match expected < 0.70, got ${a04.confidence}`);
  assertNoDoubledQuotes(a04, 'A04');

  // 6. Y01 & U01: Strong primary evidence cleanly separated from supplementary parallels
  const y01 = ramayanaEngine.query(
    "What is Rama's vow of Sharanagati protection when Vibhishana seeks refuge in Yuddha Kanda?"
  );
  assert.ok(y01.confidence >= 0.85, `Y01 strong alignment expected >= 0.85, got ${y01.confidence}`);
  assert.ok(y01.exposition[0].citationIds.includes('6.18.32'), 'Y01 primary includes 6.18.32');
  assert.ok(y01.exposition[1]?.citationIds.includes('4.4.19'), 'Y01 separates 4.4.19 into supplementary parallels');
  assertNoDoubledQuotes(y01, 'Y01');

  const u01 = ramayanaEngine.query(
    'Who came to congratulate Rama after his coronation, and whom did Rama ask about the ancient origin of the Rakshasas?'
  );
  assert.ok(u01.confidence >= 0.85, `U01 strong alignment expected >= 0.85, got ${u01.confidence}`);
  assert.ok(u01.exposition[0].citationIds.includes('7.1.1'), 'U01 primary includes 7.1.1');
  assert.ok(u01.exposition[1]?.citationIds.includes('4.8.38'), 'U01 separates 4.8.38 into supplementary parallels');
  assertNoDoubledQuotes(u01, 'U01');

  // 7. Explicit direct citations preserve >= 0.95 confidence and exact primary match
  for (const [q, expectedId] of [
    ['What does Valmiki Ramayana 1.1.1 say?', '1.1.1'],
    ['Explain Yuddha Kanda 6.18.33', '6.18.33'],
    ['Explain verse 5.15.18 in Sundara Kanda.', '5.15.18'],
    ['సుందరకాండ 5.15.18 శ్లోకం వివరించండి.', '5.15.18'],
  ] as const) {
    const dir = ramayanaEngine.query(q);
    assert.strictEqual(dir.inScope, true, `Direct ${expectedId} inScope`);
    assert.ok(dir.confidence >= 0.95, `Direct ${expectedId} expected confidence >= 0.95, got ${dir.confidence}`);
    assert.strictEqual(dir.citations[0]?.shloka.id, expectedId, `Direct ${expectedId} lead citation mismatch`);
    assert.deepStrictEqual(dir.exposition[0]?.citationIds, [expectedId], `Direct ${expectedId} primary section must contain only exact verse`);
    assertNoDoubledQuotes(dir, `Direct ${expectedId}`);
    assertExpositionCitationsSubset(dir, `Direct ${expectedId}`);
  }

  // 8. Sequential next_verse continuity (EN and TE)
  const seqContext = {
    isFollowUp: true,
    isTopicShift: false,
    recentUserQuestions: ['Read Valmiki Ramayana 1.1.1'],
    resolvedEntities: ['valmiki', 'narada'],
    kandaNumbers: [1],
    sargaRefs: [{ kandaNumber: 1, kandaId: 'bala' as const, sarga: 1 }],
    citedVerseIds: ['1.1.1'],
    sequenceHint: 'next_verse' as const,
  };
  const seqEn = ramayanaEngine.query('What is the next verse?', undefined, seqContext);
  assert.strictEqual(seqEn.citations[0]?.shloka.id, '1.1.2', 'EN next_verse after 1.1.1 must return 1.1.2');
  assert.ok(seqEn.confidence >= 0.95, `EN next_verse expected confidence >= 0.95, got ${seqEn.confidence}`);
  assert.ok(/Bāla Kāṇḍa 1\.1/.test(seqEn.thesis), 'EN next_verse thesis should reference anchor');
  assertNoDoubledQuotes(seqEn, 'seqEn');

  const seqTe = ramayanaEngine.query('తరువాతి శ్లోకం ఏమిటి?', undefined, seqContext);
  assert.strictEqual(seqTe.citations[0]?.shloka.id, '1.1.2', 'TE next_verse after 1.1.1 must return 1.1.2');
  assert.ok(seqTe.confidence >= 0.95, `TE next_verse expected confidence >= 0.95, got ${seqTe.confidence}`);
  assert.ok(/[\u0C00-\u0C7F]/.test(seqTe.thesis), 'TE next_verse thesis must be in Telugu');

  // 9. Verify all 16 human_review.v2.json queries produce clean quotes & valid exposition citations
  const reviewPath = path.join(rootDir, 'evaluation', 'human_review.v2.json');
  const reviewData = JSON.parse(fs.readFileSync(reviewPath, 'utf8'));
  for (const sample of reviewData.samples) {
    const res = ramayanaEngine.query(sample.query);
    assert.strictEqual(res.inScope, true, `Sample ${sample.id} must remain inScope`);
    assertNoDoubledQuotes(res, `Sample ${sample.id}`);
    assertExpositionCitationsSubset(res, `Sample ${sample.id}`);
  }

  console.log('Task 08 synthesis quality & calibration tests passed (all assertions green).');
}

runSynthesisTests();
