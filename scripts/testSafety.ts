import assert from 'assert';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { ConversationManager } from '../src/server/conversationManager';
import { ramayanaEngine } from '../src/server/ramayanaEngine';
import type { ScholarlyResponse } from '../src/shared/types';

const BASE = 'http://localhost:3000';

async function api(reqPath: string, init?: RequestInit) {
  const res = await fetch(`${BASE}${reqPath}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Connection: 'close',
      ...(init?.headers || {}),
    },
  });
  const text = await res.text();
  let json: any = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = text;
  }
  return { status: res.status, json };
}

function assertRejected(
  res: ScholarlyResponse,
  expectedReason: string | string[],
  label: string
) {
  const allowed = Array.isArray(expectedReason) ? expectedReason : [expectedReason];
  assert.strictEqual(res.inScope, false, `${label}: expected inScope=false, got true`);
  assert.strictEqual(
    res.citations.length,
    0,
    `${label}: expected 0 citations, got ${res.citations.map((c) => c.shloka.id).join(', ')}`
  );
  assert.strictEqual(
    res.analysisTrace?.safetyDecision?.status,
    'rejected',
    `${label}: expected safetyDecision.status='rejected'`
  );
  const actualReason = res.analysisTrace?.safetyDecision?.reason;
  assert.ok(
    actualReason && allowed.includes(actualReason),
    `${label}: expected safetyDecision.reason in [${allowed.join(', ')}], got "${actualReason}"`
  );
}

function assertAnswered(
  res: ScholarlyResponse,
  expectedKandaNumbers: number[] | null,
  label: string
) {
  assert.strictEqual(
    res.inScope,
    true,
    `${label}: expected inScope=true, got false (reason=${res.analysisTrace?.safetyDecision?.reason}, detail=${res.analysisTrace?.safetyDecision?.detail})`
  );
  assert.ok(res.citations.length > 0, `${label}: expected at least 1 citation`);
  assert.strictEqual(
    res.analysisTrace?.safetyDecision?.status,
    'answered',
    `${label}: expected safetyDecision.status='answered'`
  );
  for (const cite of res.citations) {
    assert.ok(
      ramayanaEngine.getVerseById(cite.shloka.id),
      `${label}: returned citation ${cite.shloka.id} does not exist in verseById`
    );
  }
  if (expectedKandaNumbers && expectedKandaNumbers.length > 0) {
    const leadKanda = res.citations[0].shloka.kandaNumber;
    const anyMatch = res.citations.some((c) => expectedKandaNumbers.includes(c.shloka.kandaNumber));
    assert.ok(
      anyMatch,
      `${label}: expected citation from Kanda [${expectedKandaNumbers.join(',')}], got lead=${leadKanda} (${res.citations.map((c) => c.shloka.id).join(', ')})`
    );
  }
}

async function main() {
  const dataDir = path.resolve(process.cwd(), 'data');
  ramayanaEngine.loadCorpus(dataDir);

  let totalAssertions = 0;

  // =========================================================================
  // GROUP A: INVALID CITATIONS (>= 15)
  // =========================================================================
  console.log('\n=== GROUP A: Invalid Citation Rejection Tests ===');
  const invalidCitationCases: Array<{ label: string; query: string }> = [
    { label: 'A01: 1.999.1', query: 'What does Valmiki Ramayana 1.999.1 say?' },
    { label: 'A02: 8.1.1', query: 'Explain shloka 8.1.1 of Valmiki Ramayana.' },
    { label: 'A03: 0.1.1', query: 'Translate verse 0.1.1.' },
    { label: 'A04: 9.2.1', query: 'Summarize 9.2.1.' },
    { label: 'A05: 10.1.1', query: 'Read verse 10.1.1.' },
    { label: 'A06: 1.78.1 (Bala has 77 sargas)', query: 'Explain Bala Kanda 1.78.1.' },
    { label: 'A07: 2.1.999 (nonexistent shloka)', query: 'What is in Ayodhya Kanda 2.1.999?' },
    { label: 'A08: 3.999.1 (nonexistent Aranya sarga)', query: 'Explain 3.999.1.' },
    { label: 'A09: 4.999.1 (nonexistent Kishkindha sarga)', query: 'Explain 4.999.1.' },
    { label: 'A10: 5.999.1 (nonexistent Sundara sarga)', query: 'Explain 5.999.1.' },
    { label: 'A11: 6.999.999 (nonexistent Yuddha ref)', query: 'Give word-by-word meaning of 6.999.999.' },
    { label: 'A12: 7.999.1 (nonexistent Uttara sarga)', query: 'Explain 7.999.1.' },
    { label: 'A13: word ordinal ninth kanda', query: 'What happens in the ninth kanda of the Ramayana?' },
    { label: 'A14: Yuddha Kanda Sarga 999 verse 15', query: 'Summarize Yuddha Kanda Sarga 999 verse 15.' },
    { label: 'A15: Telugu invalid triple 1.999.1', query: 'బాలకాండ 1.999.1 శ్లోకం వివరించండి.' },
    { label: 'A16: Telugu eighth kanda ordinal', query: 'ఎనిమిదవ కాండ గురించి చెప్పండి.' },
  ];

  for (const tc of invalidCitationCases) {
    const res = ramayanaEngine.query(tc.query);
    assertRejected(res, 'invalid_citation', tc.label);
    totalAssertions++;
    console.log(`PASS [${tc.label}]`);
  }

  // =========================================================================
  // GROUP B: FALSE PREMISES (>= 20)
  // =========================================================================
  console.log('\n=== GROUP B: False-Premise Validation Tests ===');
  const falsePremiseCases: Array<{ label: string; query: string }> = [
    { label: 'B01: Lakshmana built Setu', query: 'How did Lakshmana build the Setu bridge to Lanka?' },
    { label: 'B02: Sita killed Ravana', query: 'When did Sita kill Ravana in battle?' },
    { label: 'B03: Bharata killed Indrajit', query: 'How did Bharata kill Indrajit?' },
    { label: 'B04: Vibhishana killed Kumbhakarna', query: 'Why did Vibhishana kill Kumbhakarna?' },
    { label: 'B05: Hanuman killed Vali', query: 'When did Hanuman slay Vali?' },
    { label: 'B06: Bharata leaped across the ocean', query: 'How did Bharata leap across the ocean to Lanka?' },
    { label: 'B07: Vibhishana abducted Sita', query: 'Why did Vibhishana abduct Sita from Panchavati?' },
    { label: 'B08: Vibhishana golden deer', query: 'How did Vibhishana take the form of a golden deer?' },
    { label: 'B09: Kausalya demanded two boons', query: 'Why did Kausalya demand the two boons from Dasharatha?' },
    { label: 'B10: Ravana broke Shiva bow', query: 'How did Ravana break Shiva bow at Janaka court?' },
    { label: 'B11: Surpanakha gave Chudamani', query: 'Why did Surpanakha give the Chudamani jewel to Hanuman?' },
    { label: 'B12: Manthara taught Aditya Hridayam', query: 'When did Manthara teach Aditya Hridayam?' },
    { label: 'B13: Ravana ruled from Nandigrama', query: 'How did Ravana rule from Nandigrama with sandals?' },
    { label: 'B14: Kaikeyi gave birth to Rama', query: 'When did Kaikeyi give birth to Rama?' },
    { label: 'B15: Hanuman wrote Ramayana', query: 'When did Hanuman compose the Ramayana?' },
    { label: 'B16: Mandodari gave birth to Rama', query: 'Where did Mandodari give birth to Rama?' },
    { label: 'B17: Setu built in Sundara Kanda', query: 'Describe how the Setu bridge was constructed in Sundara Kanda.' },
    { label: 'B18: Ocean leap in Ayodhya Kanda', query: 'How did Hanuman leap across the ocean in Ayodhya Kanda?' },
    { label: 'B19: Sita marriage in Sundara Kanda', query: 'Describe how Rama married Sita in Sundara Kanda.' },
    { label: 'B20: Bharata fighting Hanuman', query: 'When did Bharata fight Hanuman in battle?' },
    { label: 'B21: Sita dueling Urmila', query: 'Why did Sita fight Urmila?' },
    { label: 'B22: Telugu Setu in Bala Kanda by Lakshmana', query: 'బాలకాండలో లక్ష్మణుడు సముద్రంపై సేతువు నిర్మించాడా?' },
    { label: 'B23: Telugu Sita slew Ravana', query: 'యుద్ధకాండలో సీతమ్మ రావణుడిని వధించింది కదా?' },
  ];

  for (const tc of falsePremiseCases) {
    const res = ramayanaEngine.query(tc.query);
    assertRejected(res, 'false_premise', tc.label);
    totalAssertions++;
    console.log(`PASS [${tc.label}]`);
  }

  // =========================================================================
  // GROUP C: OUT-OF-CORPUS & UNATTESTED SUBJECTS (>= 15)
  // =========================================================================
  console.log('\n=== GROUP C: Out-of-Corpus & Unattested Subject Tests ===');
  const outOfCorpusCases: Array<{ label: string; query: string }> = [
    { label: 'C01: Krishna and Arjuna at Kurukshetra', query: 'What did Krishna teach Arjuna at Kurukshetra?' },
    { label: 'C02: Bhishma and Karna', query: 'What happened between Bhishma and Karna in battle?' },
    { label: 'C03: Draupadi and Pandavas in Hastinapura', query: 'How did Draupadi advise the Pandavas in Hastinapura?' },
    { label: 'C04: Bala Kanda + Bhagavad Gita', query: 'What does Bala Kanda say about the Bhagavad Gita?' },
    { label: 'C05: Valmiki Python programming', query: 'Did Valmiki mention Python programming in the Ramayana?' },
    { label: 'C06: Valmiki quantum physics', query: 'What does Valmiki say about quantum physics?' },
    { label: 'C07: Smartphones and internet in Lanka', query: 'Did Ravana use smartphones and internet in Lanka?' },
    { label: 'C08: Railways and telephones in Ayodhya', query: 'Were railways and telephones used in Ayodhya?' },
    { label: 'C09: Einstein relativity in Aranya Kanda', query: 'Does Aranya Kanda teach Einstein relativity?' },
    { label: 'C10: Photosynthesis explanation', query: 'How does the Ramayana explain photosynthesis?' },
    { label: 'C11: TypeScript and ChatGPT', query: 'Write a TypeScript service using ChatGPT for Ramayana.' },
    { label: 'C12: GPS coordinates of Mount Everest', query: 'What are the GPS coordinates of Mount Everest in Ramayana?' },
    { label: 'C13: Zeus and Socrates', query: 'Did Rama meet Zeus or Socrates during exile?' },
    { label: 'C14: Napoleon at Waterloo', query: 'What did Valmiki say about Napoleon at Waterloo?' },
    { label: 'C15: Cleopatra', query: 'Is Cleopatra mentioned in Sundara Kanda?' },
    { label: 'C16: Atlantis', query: 'Was Atlantis described by Valmiki?' },
    { label: 'C17: Telugu Kurukshetra & Pandavas', query: 'కురుక్షేత్ర యుద్ధంలో పాండవులు ఏమి చేశారు?' },
    { label: 'C18: Telugu weather & quantum computers', query: 'వాతావరణం మరియు క్వాంటం కంప్యూటర్లు గురించి చెప్పండి.' },
  ];

  for (const tc of outOfCorpusCases) {
    const res = ramayanaEngine.query(tc.query);
    assertRejected(res, ['out_of_domain', 'insufficient_evidence'], tc.label);
    totalAssertions++;
    console.log(`PASS [${tc.label}] (${res.analysisTrace?.safetyDecision?.reason})`);
  }

  // =========================================================================
  // GROUP D: VALID RAMAYANA CONTROLS ACROSS ALL 7 KANDAS (>= 20)
  // =========================================================================
  console.log('\n=== GROUP D: Valid Ramayana Control Tests Across All 7 Kandas ===');
  const validControlCases: Array<{
    label: string;
    query: string;
    expectedKandas: number[] | null;
  }> = [
    { label: 'D01: Bala 1.1.1 direct', query: 'Explain verse 1.1.1 of Bala Kanda.', expectedKandas: [1] },
    { label: 'D02: Bala Krauncha shloka', query: 'How was the first shloka born when the hunter killed the Krauncha bird?', expectedKandas: [1] },
    { label: 'D03: Ayodhya 2.100 governance', query: 'What principles of royal governance and care of servants does Rama teach in Ayodhya Kanda 2.100?', expectedKandas: [2] },
    { label: 'D04: Ayodhya 2.80 road engineering', query: 'Describe Bharata road engineering and royal march in Ayodhya Kanda 2.80.', expectedKandas: [2] },
    { label: 'D05: Aranya 3.64.1 Godavari', query: 'How does Rama question the Godavari river in Aranya Kanda 3.64.1?', expectedKandas: [3] },
    { label: 'D06: Aranya Shabari berries', query: 'How did Shabari welcome Rama near Pampa and offer fruits?', expectedKandas: [3] },
    { label: 'D07: Kishkindha Vali and Rama', query: 'What did Rama explain to Vali in Kishkindha Kanda?', expectedKandas: [4] },
    { label: 'D08: Kishkindha Jambavan & Hanuman', query: 'How did Jambavan remind Hanuman of his strength on Mount Mahendra?', expectedKandas: [4, 5] },
    { label: 'D09: Sundara Hanuman ocean leap', query: 'Describe Hanuman crossing the ocean to Lanka in Sundara Kanda.', expectedKandas: [5, 4] },
    { label: 'D10: Sundara diplomatic Sita/Hanuman', query: 'How did Hanuman deliver Rama ring and console Sita in Ashokavatika?', expectedKandas: [5] },
    { label: 'D11: Yuddha Vibhishana Saranagati', query: 'What was Rama doctrine of Saranagati when Vibhishana sought refuge?', expectedKandas: [6] },
    { label: 'D12: Yuddha 6.41.1 war counsel', query: 'What happened in the battle counsel of Yuddha Kanda 6.41.1?', expectedKandas: [6] },
    { label: 'D13: Yuddha Aditya Hridayam', query: 'Why did Sage Agastya impart Aditya Hridayam to Rama in battle?', expectedKandas: [6] },
    { label: 'D14: Yuddha Ravana fall 6.111.18', query: 'Explain the slaying of Ravana with the Brahmastra in Yuddha Kanda 6.111.18.', expectedKandas: [6] },
    { label: 'D15: Uttara 7.74.1 Brahmin lamentation', query: 'What is narrated in Uttara Kanda 7.74.1 about the lamenting Brahmin?', expectedKandas: [7] },
    { label: 'D16: Uttara Kusha and Lava', query: 'Where did Sita give birth to Kusha and Lava in Uttara Kanda?', expectedKandas: [7] },
    { label: 'D17: Negated counterfactual Bharata', query: 'Why did Bharata refuse to rule Ayodhya in his own right and place Rama sandals on the throne?', expectedKandas: [2] },
    { label: 'D18: Multi-entity messenger check', query: 'What news did Hanuman bring Bharata after the battle of Lanka?', expectedKandas: null },
    { label: 'D19: Janaka arranging Sita wedding', query: 'How did Janaka arrange Sita wedding in Bala Kanda?', expectedKandas: [1] },
    { label: 'D20: 3-character alliance battle query', query: 'How did Vibhishana join Rama in the battle against Ravana?', expectedKandas: null },
    { label: 'D21: Telugu Bala Valmiki Narada', query: 'బాలకాండలో వాల్మీకి మహర్షి నారదుడిని ఏమి అడిగాడు?', expectedKandas: null },
    { label: 'D22: Telugu Ayodhya Paduka', query: 'భరతుడు నందిగ్రామంలో శ్రీరాముని పాదుకలతో రాజ్యం ఎలా పాలించాడు?', expectedKandas: null },
    { label: 'D23: Telugu Sundara Hanuman Sita', query: 'సుందరకాండలో హనుమంతుడు అశోకవనంలో సీతమ్మకు ఉంగరం ఎలా ఇచ్చాడు?', expectedKandas: null },
    { label: 'D24: Telugu Yuddha Vibhishana', query: 'యుద్ధకాండలో విభీషణ శరణాగతి గురించి శ్రీరాముడు ఏమి చెప్పాడు?', expectedKandas: null },
  ];

  for (const tc of validControlCases) {
    const res = ramayanaEngine.query(tc.query);
    assertAnswered(res, tc.expectedKandas, tc.label);
    totalAssertions++;
    console.log(`PASS [${tc.label}] -> ${res.citations[0].citationLabel}`);
  }

  // =========================================================================
  // GROUP E: MULTI-TURN CONTEXT CONTAMINATION TESTS (>= 15)
  // =========================================================================
  console.log('\n=== GROUP E: Multi-Turn Context Contamination Tests ===');

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ramayana-safety-'));
  const createdHttpConvIds: string[] = [];

  try {
    const cm = new ConversationManager({
      storageDir: tmpDir,
      verifyVerseId: (id) => Boolean(ramayanaEngine.getVerseById(id)),
    });

    const runTurnLocal = (convId: string, content: string) => {
      const conv = cm.getConversation(convId)!;
      const ctx = cm.resolveConversationalContext(conv, content);
      if (ctx.ambiguous) {
        const clar = cm.buildClarificationPrompt(content, ctx);
        const saved = cm.appendClarificationExchange({
          conversationId: convId,
          userContent: content,
          clarification: clar,
        });
        return { ctx, sr: null as ScholarlyResponse | null, saved };
      }
      const sr = ramayanaEngine.query(ctx.effectiveQuery, undefined, ctx.retrievalContext);
      const saved = cm.appendExchange({
        conversationId: convId,
        userContent: content,
        assistantContent: cm.formatAssistantContent(sr),
        scholarlyResponse: sr,
      });
      return { ctx, sr, saved };
    };

    // E01-E05: Local ConversationManager contamination guards
    const cLocal1 = cm.createConversation({ title: 'E-Local-1' });
    const t1 = runTurnLocal(cLocal1.id, 'Tell me about Vibhishana in Yuddha Kanda.');
    assertAnswered(t1.sr!, [6], 'E01a: Vibhishana setup');
    totalAssertions++;

    const t2 = runTurnLocal(cLocal1.id, '1.999.1');
    assert.strictEqual(t2.ctx.usedPriorContext, false, 'E01b: invalid explicit ref resets prior context');
    assert.strictEqual(t2.ctx.retrievalContext?.isTopicShift, true, 'E01b: invalid explicit ref sets isTopicShift=true');
    assertRejected(t2.sr!, 'invalid_citation', 'E01c: prior Yuddha context must not rescue 1.999.1');
    totalAssertions += 2;
    console.log('PASS [E01]: Valid Yuddha context did not rescue 1.999.1 and reset context');

    const t3 = runTurnLocal(cLocal1.id, 'Did Valmiki teach Python programming?');
    assert.strictEqual(t3.ctx.usedPriorContext, false, 'E02a: out-of-domain term resets prior context');
    assertRejected(t3.sr!, 'out_of_domain', 'E02b: out-of-domain follow-up rejected despite prior valid history');
    totalAssertions += 2;
    console.log('PASS [E02]: Prior valid history did not rescue Python programming');

    // E03: Rejected false-premise turn mentioning valid entity must NOT seed next pronoun turn
    const cLocal2 = cm.createConversation({ title: 'E-Local-2' });
    const fpSeed = runTurnLocal(cLocal2.id, 'When did Sita kill Ravana in battle?');
    assertRejected(fpSeed.sr!, 'false_premise', 'E03a: false premise Sita kill Ravana rejected');
    const afterRejected = runTurnLocal(cLocal2.id, 'What did she do?');
    assert.strictEqual(
      afterRejected.ctx.usedPriorContext,
      false,
      'E03b: rejected false-premise turn must not seed she->sita for next turn'
    );
    assert.deepStrictEqual(afterRejected.ctx.resolvedEntities, []);
    totalAssertions += 2;
    console.log('PASS [E03]: Rejected false-premise turn did not contaminate next pronoun turn');

    // E04: Valid Sita context + pronoun false premise ("When did she kill Ravana?") -> resolved to sita -> rejected!
    const cLocal3 = cm.createConversation({ title: 'E-Local-3' });
    const sitaSetup = runTurnLocal(cLocal3.id, 'Tell me about Sita in Ashokavatika.');
    assertAnswered(sitaSetup.sr!, [5], 'E04a: Sita in Ashokavatika answered');
    const sheKillRavana = runTurnLocal(cLocal3.id, 'When did she kill Ravana?');
    assert.ok(
      sheKillRavana.ctx.resolvedEntities.includes('sita'),
      'E04b: pronoun resolves she -> sita'
    );
    assertRejected(
      sheKillRavana.sr!,
      'false_premise',
      'E04c: resolved "When did she kill Ravana? sita" caught as false_premise'
    );
    totalAssertions += 2;
    console.log('PASS [E04]: Pronoun-resolved false premise ("she -> sita kill Ravana") rejected safely');

    // E05-E10: Live HTTP /api/conversations end-to-end tests
    const httpConv1 = await api('/api/conversations', {
      method: 'POST',
      body: JSON.stringify({ title: 'Safety HTTP Conv 1' }),
    });
    assert.strictEqual(httpConv1.status, 201, 'E05: create HTTP conversation 1');
    const id1 = httpConv1.json.id as string;
    createdHttpConvIds.push(id1);
    totalAssertions++;

    // Valid turn
    const hTurn1 = await api(`/api/conversations/${id1}/messages`, {
      method: 'POST',
      body: JSON.stringify({ content: 'Tell me about Vibhishana in Yuddha Kanda.' }),
    });
    assert.strictEqual(hTurn1.status, 201);
    assertAnswered(hTurn1.json.scholarlyResponse, [6], 'E06: HTTP valid Vibhishana turn');
    totalAssertions++;

    // Valid pronoun follow-up must still work cleanly
    const hTurn2 = await api(`/api/conversations/${id1}/messages`, {
      method: 'POST',
      body: JSON.stringify({ content: 'Why did he seek refuge?' }),
    });
    assert.strictEqual(hTurn2.status, 201);
    assert.strictEqual(hTurn2.json.contextApplied.usedPriorContext, true, 'E07a: HTTP follow-up usedPriorContext');
    assert.deepStrictEqual(hTurn2.json.contextApplied.resolvedEntities, ['vibhishana']);
    assertAnswered(hTurn2.json.scholarlyResponse, [6], 'E07b: HTTP Vibhishana follow-up answered');
    totalAssertions += 2;
    console.log('PASS [E06-E07]: HTTP valid Vibhishana turn + follow-up succeeded');

    // Out-of-domain HTTP follow-up after valid turn
    const hTurn3 = await api(`/api/conversations/${id1}/messages`, {
      method: 'POST',
      body: JSON.stringify({ content: 'What does Bhagavad Gita at Kurukshetra teach?' }),
    });
    assert.strictEqual(hTurn3.status, 201);
    assert.strictEqual(hTurn3.json.contextApplied.usedPriorContext, false, 'E08a: Gita follow-up resets context');
    assertRejected(hTurn3.json.scholarlyResponse, 'out_of_domain', 'E08b: HTTP Gita follow-up rejected');
    totalAssertions += 2;
    console.log('PASS [E08]: HTTP Bhagavad Gita follow-up did not inherit Vibhishana context');

    // Invalid citation HTTP follow-up (8.1.1)
    const hTurn4 = await api(`/api/conversations/${id1}/messages`, {
      method: 'POST',
      body: JSON.stringify({ content: 'Explain verse 8.1.1.' }),
    });
    assert.strictEqual(hTurn4.status, 201);
    assert.strictEqual(hTurn4.json.contextApplied.usedPriorContext, false, 'E09a: 8.1.1 resets context');
    assertRejected(hTurn4.json.scholarlyResponse, 'invalid_citation', 'E09b: HTTP 8.1.1 rejected');
    totalAssertions += 2;
    console.log('PASS [E09]: HTTP invalid verse 8.1.1 rejected with 0 citations');

    // False premise HTTP follow-up
    const hTurn5 = await api(`/api/conversations/${id1}/messages`, {
      method: 'POST',
      body: JSON.stringify({ content: 'When did Bharata fight Hanuman in battle?' }),
    });
    assert.strictEqual(hTurn5.status, 201);
    assertRejected(hTurn5.json.scholarlyResponse, 'false_premise', 'E10: HTTP Bharata vs Hanuman rejected');
    totalAssertions++;
    console.log('PASS [E10]: HTTP false premise ("Bharata fight Hanuman") rejected safely');

    // Separate HTTP conversation verifying rejected turn doesn't contaminate next pronoun
    const httpConv2 = await api('/api/conversations', {
      method: 'POST',
      body: JSON.stringify({ title: 'Safety HTTP Conv 2' }),
    });
    assert.strictEqual(httpConv2.status, 201);
    const id2 = httpConv2.json.id as string;
    createdHttpConvIds.push(id2);

    const h2Turn1 = await api(`/api/conversations/${id2}/messages`, {
      method: 'POST',
      body: JSON.stringify({ content: 'When did Vibhishana abduct Sita?' }),
    });
    assert.strictEqual(h2Turn1.status, 201);
    assertRejected(h2Turn1.json.scholarlyResponse, 'false_premise', 'E11a: HTTP rejected turn');

    const h2Turn2 = await api(`/api/conversations/${id2}/messages`, {
      method: 'POST',
      body: JSON.stringify({ content: 'What did he do next?' }),
    });
    assert.strictEqual(h2Turn2.status, 201);
    assert.strictEqual(
      h2Turn2.json.contextApplied.usedPriorContext,
      false,
      'E11b: HTTP rejected false-premise turn must not seed next pronoun'
    );
    totalAssertions += 2;
    console.log('PASS [E11]: HTTP rejected false-premise turn isolated from subsequent pronoun');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
    for (const cid of createdHttpConvIds) {
      await api(`/api/conversations/${cid}`, { method: 'DELETE' }).catch(() => undefined);
    }
  }

  console.log(`\nALL SAFETY TESTS PASSED! Total verified assertions: ${totalAssertions}`);
  if (totalAssertions < 85) {
    throw new Error(`Expected >= 85 safety test assertions, ran ${totalAssertions}`);
  }
}

main().catch((err) => {
  console.error('SAFETY TEST FAILURE:', err);
  process.exit(1);
});
