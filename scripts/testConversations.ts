import assert from 'assert';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { ConversationManager } from '../src/server/conversationManager';
import { ramayanaEngine } from '../src/server/ramayanaEngine';
import type { ConversationRecord } from '../src/shared/types';

const BASE = 'http://localhost:3000';

async function api(path: string, init?: RequestInit) {
  const res = await fetch(`${BASE}${path}`, {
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

async function runPhase1() {
  console.log('=== PHASE 1: Conversation Memory & Isolation Tests ===');

  // 1. Existing contracts check (/api/query and /api/v1/ask)
  const legacyQ = await api('/api/query', {
    method: 'POST',
    body: JSON.stringify({ query: '1.1.1' }),
  });
  assert.strictEqual(legacyQ.status, 200, 'Legacy /api/query must return 200');
  assert.strictEqual(legacyQ.json.inScope, true);
  assert.strictEqual(legacyQ.json.citations[0].shloka.id, '1.1.1');
  console.log('PASS: /api/query contract preserved');

  const v1Ask = await api('/api/v1/ask', {
    method: 'POST',
    body: JSON.stringify({ query: 'rāmo vigrahavān dharmaḥ' }),
  });
  assert.strictEqual(v1Ask.status, 200, 'Public /api/v1/ask must return 200');
  assert.strictEqual(v1Ask.json.inScope, true);
  console.log('PASS: /api/v1/ask contract preserved');

  // 2. Invalid conversation ID handling
  const invalidIdGet = await api('/api/conversations/bad!id');
  assert.strictEqual(invalidIdGet.status, 400, 'Invalid ID must return 400');

  const missingIdGet = await api('/api/conversations/00000000-0000-4000-8000-000000000000');
  assert.strictEqual(missingIdGet.status, 404, 'Non-existent valid UUID must return 404');

  const invalidPostMsg = await api('/api/conversations/00000000-0000-4000-8000-000000000000/messages', {
    method: 'POST',
    body: JSON.stringify({ content: 'hello' }),
  });
  assert.strictEqual(invalidPostMsg.status, 404);

  const invalidDel = await api('/api/conversations/not$valid', { method: 'DELETE' });
  assert.strictEqual(invalidDel.status, 400);
  console.log('PASS: Invalid & non-existent conversation IDs handled safely');

  // 3. Create Conversation A and Conversation B
  const convARes = await api('/api/conversations', {
    method: 'POST',
    body: JSON.stringify({ title: 'Vibhishana Study', maxMessages: 4 }),
  });
  assert.strictEqual(convARes.status, 201);
  const convAId = convARes.json.id as string;
  assert.ok(convAId && convAId.length >= 8);

  const convBRes = await api('/api/conversations', {
    method: 'POST',
    body: JSON.stringify({ title: 'Jatayu Study' }),
  });
  assert.strictEqual(convBRes.status, 201);
  const convBId = convBRes.json.id as string;
  assert.notStrictEqual(convAId, convBId);
  console.log(`PASS: Created isolated conversations A (${convAId}) and B (${convBId})`);

  // 4. Empty message validation
  const emptyMsg = await api(`/api/conversations/${convAId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content: '   ' }),
  });
  assert.strictEqual(emptyMsg.status, 400);
  console.log('PASS: Empty message rejected with 400');

  // 5. Save user + assistant messages in Conv A and verify follow-up context
  const turnA1 = await api(`/api/conversations/${convAId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content: 'Tell me about Vibhishana in Yuddha Kanda' }),
  });
  assert.strictEqual(turnA1.status, 201);
  assert.strictEqual(turnA1.json.userMessage.role, 'user');
  assert.strictEqual(turnA1.json.assistantMessage.role, 'assistant');
  assert.strictEqual(turnA1.json.userMessage.conversationId, convAId);
  assert.strictEqual(turnA1.json.assistantMessage.conversationId, convAId);
  assert.strictEqual(turnA1.json.contextApplied.usedPriorContext, false);

  const turnA2 = await api(`/api/conversations/${convAId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content: 'Why did he seek refuge?' }),
  });
  assert.strictEqual(turnA2.status, 201);
  assert.strictEqual(turnA2.json.contextApplied.usedPriorContext, true, 'Follow-up pronoun must trigger prior context');
  assert.strictEqual(turnA2.json.contextApplied.ambiguous, false);
  assert.deepStrictEqual(turnA2.json.contextApplied.resolvedEntities, ['vibhishana']);
  assert.strictEqual(turnA2.json.contextApplied.effectiveQuery, 'Why did he seek refuge? vibhishana');
  assert.strictEqual(turnA2.json.userMessage.content, 'Why did he seek refuge?', 'Original user query must be stored unchanged');
  console.log('PASS [Task02]: Resolved "he" -> vibhishana; effectiveQuery:', turnA2.json.contextApplied.effectiveQuery);

  // 6. Test isolation in Conv B (different topic, must not see Vibhishana)
  const turnB1 = await api(`/api/conversations/${convBId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content: 'Who is Jatayu?' }),
  });
  assert.strictEqual(turnB1.status, 201);
  assert.strictEqual(turnB1.json.contextApplied.usedPriorContext, false);

  const turnB2 = await api(`/api/conversations/${convBId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content: 'What happened to him?' }),
  });
  assert.strictEqual(turnB2.status, 201);
  assert.strictEqual(turnB2.json.contextApplied.usedPriorContext, true);
  assert.strictEqual(turnB2.json.contextApplied.ambiguous, false);
  assert.deepStrictEqual(turnB2.json.contextApplied.resolvedEntities, ['jatayu']);
  assert.ok(
    !turnB2.json.contextApplied.resolvedEntities.some((e: string) => e.includes('vibhish')),
    'Conv A context leaked into Conv B!'
  );
  console.log('PASS: Strict isolation between Conversation A and Conversation B verified');

  // 7. Test configurable maxMessages cap (Conv A maxMessages=4; adding 3rd exchange = 6 total -> trimmed to 4)
  const turnA3 = await api(`/api/conversations/${convAId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content: 'What did Rama promise him?' }),
  });
  assert.strictEqual(turnA3.status, 201);
  assert.strictEqual(turnA3.json.contextApplied.usedPriorContext, true);
  assert.ok(
    turnA3.json.contextApplied.resolvedEntities.includes('vibhishana'),
    `Expected "him" to resolve to vibhishana even with Rama in query, got: ${JSON.stringify(turnA3.json.contextApplied)}`
  );
  assert.strictEqual(turnA3.json.conversation.messages.length, 4, 'History must respect maxMessages=4 limit');
  console.log('PASS: Configurable message history limit enforced (4 messages retained)');

  // 8. Reload Conversation A and verify chronological order + verbatim user message storage
  const reloadA = await api(`/api/conversations/${convAId}`);
  assert.strictEqual(reloadA.status, 200);
  const msgs = reloadA.json.messages as Array<{ role: string; content: string; timestamp: string; conversationId: string }>;
  assert.strictEqual(msgs.length, 4);
  assert.strictEqual(msgs[0].role, 'user');
  assert.strictEqual(msgs[0].content, 'Why did he seek refuge?');
  for (let i = 1; i < msgs.length; i++) {
    assert.ok(msgs[i].timestamp >= msgs[i - 1].timestamp, 'Messages must be chronological');
    assert.strictEqual(msgs[i].conversationId, convAId);
  }
  console.log('PASS: Reloaded Conversation A in chronological order with original user message preserved unchanged');

  // 9. Delete Conversation B and verify deletion
  const delB = await api(`/api/conversations/${convBId}`, { method: 'DELETE' });
  assert.strictEqual(delB.status, 200);
  assert.strictEqual(delB.json.deleted, true);

  const getBAfterDel = await api(`/api/conversations/${convBId}`);
  assert.strictEqual(getBAfterDel.status, 404);
  console.log('PASS: Deleted Conversation B and verified 404 on reload');

  // ============================================================================
  // TASK 02 FOCUSED FOLLOW-UP UNDERSTANDING TESTS
  // ============================================================================
  console.log('\n=== TASK 02: Follow-up Question Understanding Tests ===');

  // T2-1: Resolve "she" after a conversation about Sita
  const convSita = await api('/api/conversations', {
    method: 'POST',
    body: JSON.stringify({ title: 'Task02 Sita Check' }),
  });
  assert.strictEqual(convSita.status, 201);
  const convSitaId = convSita.json.id as string;

  await api(`/api/conversations/${convSitaId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content: 'Tell me about Sita in Ashokavatika.' }),
  });
  const sitaFollowUp = await api(`/api/conversations/${convSitaId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content: 'Where was she kept?' }),
  });
  assert.strictEqual(sitaFollowUp.status, 201);
  assert.strictEqual(sitaFollowUp.json.contextApplied.usedPriorContext, true);
  assert.strictEqual(sitaFollowUp.json.contextApplied.ambiguous, false);
  assert.deepStrictEqual(sitaFollowUp.json.contextApplied.resolvedEntities, ['sita']);
  assert.strictEqual(sitaFollowUp.json.contextApplied.effectiveQuery, 'Where was she kept? sita');
  assert.strictEqual(sitaFollowUp.json.userMessage.content, 'Where was she kept?');
  console.log('PASS [Task02-1]: "she" resolved to sita ->', sitaFollowUp.json.contextApplied.effectiveQuery);

  // T2-2: Resolve a follow-up involving a previously discussed location
  const convLoc = await api('/api/conversations', {
    method: 'POST',
    body: JSON.stringify({ title: 'Task02 Location Check' }),
  });
  assert.strictEqual(convLoc.status, 201);
  const convLocId = convLoc.json.id as string;

  await api(`/api/conversations/${convLocId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content: 'Describe Panchavati.' }),
  });
  const locFollowUp = await api(`/api/conversations/${convLocId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content: 'What happened there?' }),
  });
  assert.strictEqual(locFollowUp.status, 201);
  assert.strictEqual(locFollowUp.json.contextApplied.usedPriorContext, true);
  assert.strictEqual(locFollowUp.json.contextApplied.ambiguous, false);
  assert.deepStrictEqual(locFollowUp.json.contextApplied.resolvedEntities, ['panchavati']);
  assert.strictEqual(locFollowUp.json.contextApplied.effectiveQuery, 'What happened there? panchavati');
  console.log('PASS [Task02-2]: "there" resolved to panchavati ->', locFollowUp.json.contextApplied.effectiveQuery);

  // T2-3: Detect ambiguity when multiple characters are equally plausible
  const convAmb = await api('/api/conversations', {
    method: 'POST',
    body: JSON.stringify({ title: 'Task02 Ambiguity Check' }),
  });
  assert.strictEqual(convAmb.status, 201);
  const convAmbId = convAmb.json.id as string;

  await api(`/api/conversations/${convAmbId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content: "Explain Rama and Lakshmana's journey." }),
  });
  const ambFollowUp = await api(`/api/conversations/${convAmbId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content: 'What did he say?' }),
  });
  assert.strictEqual(ambFollowUp.status, 201);
  assert.strictEqual(ambFollowUp.json.needsClarification, true, 'Ambiguous turn must require clarification');
  assert.strictEqual(ambFollowUp.json.scholarlyResponse, null, 'Clarification must not fabricate a scholarly response');
  assert.strictEqual(ambFollowUp.json.assistantMessage.kind, 'clarification');
  assert.strictEqual(ambFollowUp.json.assistantMessage.scholarlyResponse, undefined);
  assert.strictEqual(ambFollowUp.json.contextApplied.usedPriorContext, false, 'Ambiguous referent must not guess');
  assert.strictEqual(ambFollowUp.json.contextApplied.ambiguous, true, 'Ambiguity status must be true');
  assert.ok(
    ambFollowUp.json.contextApplied.candidateReferents?.includes('rama') &&
      ambFollowUp.json.contextApplied.candidateReferents?.includes('lakshmana'),
    `Expected rama and lakshmana in candidateReferents, got: ${JSON.stringify(ambFollowUp.json.contextApplied)}`
  );
  assert.strictEqual(ambFollowUp.json.contextApplied.effectiveQuery, 'What did he say?');
  assert.strictEqual(ambFollowUp.json.userMessage.content, 'What did he say?');
  console.log('PASS [Task02-3]: Ambiguity detected cleanly for "What did he say?" ->', ambFollowUp.json.contextApplied.candidateReferents);

  // T2-4: Avoid adding irrelevant ordinary words to a query
  const convClean = await api('/api/conversations', {
    method: 'POST',
    body: JSON.stringify({ title: 'Task02 Ordinary Words Check' }),
  });
  assert.strictEqual(convClean.status, 201);
  const convCleanId = convClean.json.id as string;

  await api(`/api/conversations/${convCleanId}/messages`, {
    method: 'POST',
    body: JSON.stringify({
      content: 'Please share wonderful detailed scholarly commentary on courageous Hanuman.',
    }),
  });
  const cleanFollowUp = await api(`/api/conversations/${convCleanId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content: 'Why did he leap across the ocean?' }),
  });
  assert.strictEqual(cleanFollowUp.status, 201);
  assert.strictEqual(cleanFollowUp.json.contextApplied.usedPriorContext, true);
  assert.deepStrictEqual(cleanFollowUp.json.contextApplied.resolvedEntities, ['hanuman']);
  assert.strictEqual(
    cleanFollowUp.json.contextApplied.effectiveQuery,
    'Why did he leap across the ocean? hanuman'
  );
  for (const ordinaryWord of ['please', 'share', 'wonderful', 'detailed', 'scholarly', 'commentary', 'courageous']) {
    assert.ok(
      !cleanFollowUp.json.contextApplied.effectiveQuery.toLowerCase().includes(ordinaryWord),
      `Ordinary word "${ordinaryWord}" leaked into effectiveQuery`
    );
  }
  console.log('PASS [Task02-4]: No ordinary words appended ->', cleanFollowUp.json.contextApplied.effectiveQuery);

  // T2-5: Avoid carrying context into a clearly unrelated topic (both out-of-domain & standalone non-anaphoric)
  const unrelatedOutDomain = await api(`/api/conversations/${convCleanId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content: 'What is the weather forecast today?' }),
  });
  assert.strictEqual(unrelatedOutDomain.status, 201);
  assert.strictEqual(unrelatedOutDomain.json.contextApplied.usedPriorContext, false);
  assert.strictEqual(unrelatedOutDomain.json.contextApplied.ambiguous, false);
  assert.strictEqual(
    unrelatedOutDomain.json.contextApplied.effectiveQuery,
    'What is the weather forecast today?'
  );
  assert.strictEqual(unrelatedOutDomain.json.scholarlyResponse.inScope, false);

  const unrelatedStandalone = await api(`/api/conversations/${convCleanId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content: 'What is the capital of France?' }),
  });
  assert.strictEqual(unrelatedStandalone.status, 201);
  assert.strictEqual(unrelatedStandalone.json.contextApplied.usedPriorContext, false);
  assert.strictEqual(
    unrelatedStandalone.json.contextApplied.effectiveQuery,
    'What is the capital of France?'
  );
  console.log('PASS [Task02-5]: Unrelated topics did not inherit prior Ramayana context');

  // T2-6: Confirm conversations remain isolated (e.g., Sita conv vs Kaikeyi conv) and original user messages stored unchanged
  const convKaikeyi = await api('/api/conversations', {
    method: 'POST',
    body: JSON.stringify({ title: 'Task02 Isolation Kaikeyi' }),
  });
  assert.strictEqual(convKaikeyi.status, 201);
  const convKaikeyiId = convKaikeyi.json.id as string;

  await api(`/api/conversations/${convKaikeyiId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content: 'Tell me about Kaikeyi.' }),
  });
  const kaikeyiFollowUp = await api(`/api/conversations/${convKaikeyiId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content: 'Why did she ask for two boons?' }),
  });
  assert.strictEqual(kaikeyiFollowUp.status, 201);
  assert.strictEqual(kaikeyiFollowUp.json.contextApplied.usedPriorContext, true);
  assert.deepStrictEqual(kaikeyiFollowUp.json.contextApplied.resolvedEntities, ['kaikeyi']);
  assert.ok(!kaikeyiFollowUp.json.contextApplied.resolvedEntities.includes('sita'));

  // Re-ask "she" inside convSita — must still resolve only to sita, never kaikeyi
  const sitaSecondFollowUp = await api(`/api/conversations/${convSitaId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content: 'Why was she sorrowful?' }),
  });
  assert.strictEqual(sitaSecondFollowUp.status, 201);
  assert.strictEqual(sitaSecondFollowUp.json.contextApplied.usedPriorContext, true);
  assert.deepStrictEqual(sitaSecondFollowUp.json.contextApplied.resolvedEntities, ['sita']);
  assert.ok(!sitaSecondFollowUp.json.contextApplied.resolvedEntities.includes('kaikeyi'));

  const sitaReload = await api(`/api/conversations/${convSitaId}`);
  const ambReload = await api(`/api/conversations/${convAmbId}`);
  assert.strictEqual(sitaReload.status, 200);
  assert.strictEqual(ambReload.status, 200);
  const sitaUserMsgs = sitaReload.json.messages
    .filter((m: { role: string }) => m.role === 'user')
    .map((m: { content: string }) => m.content);
  assert.deepStrictEqual(sitaUserMsgs, [
    'Tell me about Sita in Ashokavatika.',
    'Where was she kept?',
    'Why was she sorrowful?',
  ]);
  const ambUserLast = ambReload.json.messages.filter((m: { role: string }) => m.role === 'user').pop();
  assert.strictEqual(ambUserLast.content, 'What did he say?');
  console.log('PASS [Task02-6]: Conversations isolated (Sita vs Kaikeyi) and original user messages stored unchanged');

  // ============================================================================
  // TASK 03: CLARIFICATION FLOW & SAFE METADATA TESTS
  // ============================================================================
  console.log('\n=== TASK 03: Clarification Handling Tests ===');

  // T3-1: Verify ambiguous turn stored explicitly without fabricated scholarly response & survives reload
  const ambReloadCheck = await api(`/api/conversations/${convAmbId}`);
  assert.strictEqual(ambReloadCheck.status, 200);
  const ambMsgs = ambReloadCheck.json.messages as Array<{
    role: string;
    kind?: string;
    content: string;
    scholarlyResponse?: unknown;
    clarification?: {
      originalQuery: string;
      clarificationQuestion: string;
      candidateReferents: string[];
      candidateDisplayNames: string[];
    };
  }>;
  assert.strictEqual(ambMsgs.length, 4);
  const clarifTurn = ambMsgs[3];
  assert.strictEqual(clarifTurn.role, 'assistant');
  assert.strictEqual(clarifTurn.kind, 'clarification');
  assert.strictEqual(clarifTurn.scholarlyResponse, undefined, 'Clarification turn must not store scholarlyResponse');
  assert.ok(clarifTurn.clarification, 'Clarification metadata must survive reload');
  assert.strictEqual(clarifTurn.clarification!.originalQuery, 'What did he say?');
  assert.ok(clarifTurn.clarification!.candidateDisplayNames.includes('Rama'));
  assert.ok(clarifTurn.clarification!.candidateDisplayNames.includes('Lakshmana'));
  console.log('PASS [Task03-1]: Clarification turn stored explicitly without scholarlyResponse & survives reload');

  // T3-2: Verify submitting a brief clarified reply ("Rama") produces a normal scholarly response
  const clarifiedReply = await api(`/api/conversations/${convAmbId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content: 'Rama' }),
  });
  assert.strictEqual(clarifiedReply.status, 201);
  assert.strictEqual(clarifiedReply.json.needsClarification, false);
  assert.ok(clarifiedReply.json.scholarlyResponse, 'Clarified reply must produce scholarlyResponse');
  assert.strictEqual(clarifiedReply.json.scholarlyResponse.inScope, true);
  assert.strictEqual(clarifiedReply.json.assistantMessage.kind, 'scholarly');
  assert.ok(
    clarifiedReply.json.contextApplied.effectiveQuery.includes('rama'),
    `Expected clarified query to include rama, got: ${clarifiedReply.json.contextApplied.effectiveQuery}`
  );
  console.log('PASS [Task03-2]: Clarified reply "Rama" produced a normal scholarly response');

  // T3-3: Verify missing/malformed clarification metadata is handled safely
  const tmpSafeDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ramayana-safe-clarif-'));
  try {
    const mgr = new ConversationManager({ storageDir: tmpSafeDir });
    const fallbackClarif = mgr.buildClarificationPrompt('What did he say?', {
      ambiguous: true,
      candidateReferents: [undefined as unknown as string, '', '  RAMA  ', 'rama'],
      clarificationNote: '',
    });
    assert.deepStrictEqual(fallbackClarif.candidateReferents, ['rama']);
    assert.deepStrictEqual(fallbackClarif.candidateDisplayNames, ['Rama']);
    assert.ok(fallbackClarif.clarificationQuestion.length > 10);

    const nullClarif = mgr.buildClarificationPrompt('Who went there?', null);
    assert.deepStrictEqual(nullClarif.candidateReferents, []);
    assert.ok(nullClarif.clarificationQuestion.includes('Who went there?'));
    console.log('PASS [Task03-3]: Missing/malformed clarification metadata handled safely');
  } finally {
    fs.rmSync(tmpSafeDir, { recursive: true, force: true });
  }

  // Clean up Task 02/03 temporary test conversations
  await api(`/api/conversations/${convSitaId}`, { method: 'DELETE' });
  await api(`/api/conversations/${convLocId}`, { method: 'DELETE' });
  await api(`/api/conversations/${convAmbId}`, { method: 'DELETE' });
  await api(`/api/conversations/${convCleanId}`, { method: 'DELETE' });
  await api(`/api/conversations/${convKaikeyiId}`, { method: 'DELETE' });

  // ============================================================================
  // TASK 04: PER-CONVERSATION WRITE SERIALIZATION & CONCURRENCY TESTS
  // ============================================================================
  console.log('\n=== TASK 04: Per-Conversation Write Serialization Tests ===');

  // T4-1: Two simultaneous requests to the same conversation
  const convTwo = await api('/api/conversations', {
    method: 'POST',
    body: JSON.stringify({ title: 'Task04 Two Concurrent' }),
  });
  assert.strictEqual(convTwo.status, 201);
  const convTwoId = convTwo.json.id as string;

  const twoResults = await Promise.all([
    api(`/api/conversations/${convTwoId}/messages`, {
      method: 'POST',
      body: JSON.stringify({ content: 'Who is Bharata?' }),
    }),
    api(`/api/conversations/${convTwoId}/messages`, {
      method: 'POST',
      body: JSON.stringify({ content: 'Who is Shatrughna?' }),
    }),
  ]);
  assert.strictEqual(twoResults[0].status, 201);
  assert.strictEqual(twoResults[1].status, 201);

  const reloadTwo = await api(`/api/conversations/${convTwoId}`);
  assert.strictEqual(reloadTwo.status, 200);
  assert.strictEqual(reloadTwo.json.messages.length, 4, 'Both simultaneous exchanges (4 messages) must be retained');
  console.log('PASS [Task04-1]: 2 simultaneous requests to same conversation preserved all 4 messages');

  // T4-2: At least 10 concurrent requests (12) to the same conversation
  const convTwelve = await api('/api/conversations', {
    method: 'POST',
    body: JSON.stringify({ maxMessages: 40 }),
  });
  assert.strictEqual(convTwelve.status, 201);
  const convTwelveId = convTwelve.json.id as string;

  const concurrentCount = 12;
  const prompts = Array.from({ length: concurrentCount }, (_, idx) =>
    `Tell me verse 1.1.${idx + 1} about Rama`
  );
  const twelveResults = await Promise.all(
    prompts.map((content) =>
      api(`/api/conversations/${convTwelveId}/messages`, {
        method: 'POST',
        body: JSON.stringify({ content }),
      })
    )
  );
  for (const r of twelveResults) {
    assert.strictEqual(r.status, 201);
  }

  const reloadTwelve = await api(`/api/conversations/${convTwelveId}`);
  assert.strictEqual(reloadTwelve.status, 200);
  const twelveMsgs = reloadTwelve.json.messages as Array<{
    id: string;
    role: string;
    content: string;
    timestamp: string;
  }>;
  assert.strictEqual(
    twelveMsgs.length,
    concurrentCount * 2,
    `Expected ${concurrentCount * 2} messages, got ${twelveMsgs.length}`
  );

  // Verify no duplicate message IDs and every user prompt is present
  const idSet = new Set(twelveMsgs.map((m) => m.id));
  assert.strictEqual(idSet.size, twelveMsgs.length, 'Duplicate message IDs found');
  const savedUserContents = new Set(
    twelveMsgs.filter((m) => m.role === 'user').map((m) => m.content)
  );
  for (const p of prompts) {
    assert.ok(savedUserContents.has(p), `Missing concurrent user message: ${p}`);
  }
  for (let i = 1; i < twelveMsgs.length; i++) {
    assert.ok(twelveMsgs[i].timestamp > twelveMsgs[i - 1].timestamp, 'Messages must have strictly increasing timestamps');
  }
  assert.notStrictEqual(reloadTwelve.json.title, 'New Scholarly Inquiry', 'Title must be updated');
  console.log(`PASS [Task04-2]: ${concurrentCount} concurrent requests preserved all ${twelveMsgs.length} messages with unique IDs & strict chronology`);

  // T4-3: History limits under concurrent writes (maxMessages=6 with 10 concurrent writes)
  const convCapped = await api('/api/conversations', {
    method: 'POST',
    body: JSON.stringify({ title: 'Task04 Capped Concurrent', maxMessages: 6 }),
  });
  assert.strictEqual(convCapped.status, 201);
  const convCappedId = convCapped.json.id as string;

  const cappedResults = await Promise.all(
    Array.from({ length: 10 }, (_, idx) =>
      api(`/api/conversations/${convCappedId}/messages`, {
        method: 'POST',
        body: JSON.stringify({ content: `Cite verse 1.2.${idx + 1}` }),
      })
    )
  );
  for (const r of cappedResults) assert.strictEqual(r.status, 201);

  const reloadCapped = await api(`/api/conversations/${convCappedId}`);
  assert.strictEqual(reloadCapped.status, 200);
  assert.strictEqual(reloadCapped.json.messages.length, 6, 'History limit of 6 must hold under concurrent writes');
  console.log('PASS [Task04-3]: History limit (6 messages) enforced cleanly under 10 concurrent writes');

  // T4-4: Simultaneous requests to different conversations remain independent
  const [convXRes, convYRes] = await Promise.all([
    api('/api/conversations', { method: 'POST', body: JSON.stringify({ title: 'Task04 Conv X' }) }),
    api('/api/conversations', { method: 'POST', body: JSON.stringify({ title: 'Task04 Conv Y' }) }),
  ]);
  const convXId = convXRes.json.id as string;
  const convYId = convYRes.json.id as string;

  const crossResults = await Promise.all([
    ...Array.from({ length: 5 }, (_, i) =>
      api(`/api/conversations/${convXId}/messages`, {
        method: 'POST',
        body: JSON.stringify({ content: `ConvX query ${i + 1} about Ayodhya` }),
      })
    ),
    ...Array.from({ length: 5 }, (_, i) =>
      api(`/api/conversations/${convYId}/messages`, {
        method: 'POST',
        body: JSON.stringify({ content: `ConvY query ${i + 1} about Lanka` }),
      })
    ),
  ]);
  for (const r of crossResults) assert.strictEqual(r.status, 201);

  const [reloadX, reloadY] = await Promise.all([
    api(`/api/conversations/${convXId}`),
    api(`/api/conversations/${convYId}`),
  ]);
  assert.strictEqual(reloadX.json.messages.length, 10);
  assert.strictEqual(reloadY.json.messages.length, 10);
  assert.ok(
    reloadX.json.messages
      .filter((m: { role: string }) => m.role === 'user')
      .every((m: { content: string }) => m.content.startsWith('ConvX'))
  );
  assert.ok(
    reloadY.json.messages
      .filter((m: { role: string }) => m.role === 'user')
      .every((m: { content: string }) => m.content.startsWith('ConvY'))
  );
  console.log('PASS [Task04-4]: Simultaneous writes across different conversations stayed isolated');

  // T4-5: Failed write followed by successful write (temp file cleanup + queue unblocked)
  const tmpQueueDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ramayana-queue-recover-'));
  const origRenameSync = fs.renameSync;
  try {
    const qMgr = new ConversationManager({ storageDir: tmpQueueDir });
    const rec = qMgr.createConversation({ title: 'Queue Recovery Check' });

    // Force renameSync to fail once right after writeFileSync writes the .tmp file
    fs.renameSync = (() => {
      throw new Error('Simulated disk I/O error during atomic rename');
    }) as typeof fs.renameSync;

    let failedCaught = false;
    try {
      await qMgr.runSerialized(rec.id, () => {
        qMgr.appendExchange({
          conversationId: rec.id,
          userContent: 'Should fail on atomic rename',
          assistantContent: 'N/A',
          scholarlyResponse: twoResults[0].json.scholarlyResponse,
        });
      });
    } catch {
      failedCaught = true;
    } finally {
      fs.renameSync = origRenameSync;
    }
    assert.strictEqual(failedCaught, true, 'Simulated atomic rename failure must throw');

    // Verify no leftover .tmp files exist
    const leftoverTmp = fs.readdirSync(tmpQueueDir).filter((f) => f.endsWith('.tmp'));
    assert.strictEqual(leftoverTmp.length, 0, 'Temporary files must be cleaned up on failure');

    // Next serialized write to the exact same conversation must succeed (not blocked)
    const recovered = await qMgr.runSerialized(rec.id, () =>
      qMgr.appendExchange({
        conversationId: rec.id,
        userContent: 'Recovery query after failure',
        assistantContent: 'Recovered assistant text',
        scholarlyResponse: twoResults[0].json.scholarlyResponse,
      })
    );
    assert.strictEqual(recovered.conversation.messages.length, 2);
    assert.strictEqual(recovered.userMessage.content, 'Recovery query after failure');
    console.log('PASS [Task04-5]: Failed write cleaned temp files and subsequent write succeeded without queue deadlock');
  } finally {
    fs.renameSync = origRenameSync;
    fs.rmSync(tmpQueueDir, { recursive: true, force: true });
  }

  // Clean up Task 04 temporary test conversations
  await api(`/api/conversations/${convTwoId}`, { method: 'DELETE' });
  await api(`/api/conversations/${convTwelveId}`, { method: 'DELETE' });
  await api(`/api/conversations/${convCappedId}`, { method: 'DELETE' });
  await api(`/api/conversations/${convXId}`, { method: 'DELETE' });
  await api(`/api/conversations/${convYId}`, { method: 'DELETE' });

  // ============================================================================
  // TASK 05: CONTEXT-AWARE RETRIEVAL & CITATION INTEGRITY TESTS
  // ============================================================================
  console.log('\n=== TASK 05: Context-Aware Retrieval Improvement Tests ===');

  const verifyAllCitationsExist = async (citations: Array<{ shloka: { id: string } }>, label: string) => {
    assert.ok(Array.isArray(citations) && citations.length > 0, `${label}: expected non-empty citations`);
    for (const c of citations) {
      const vRes = await api(`/api/verse/${encodeURIComponent(c.shloka.id)}`);
      assert.strictEqual(vRes.status, 200, `${label}: citation ${c.shloka.id} must exist in corpus`);
      assert.strictEqual(vRes.json.id, c.shloka.id);
    }
  };

  // T5-1: Example A — Follow-up requiring an earlier event ("How did Ravana abduct Sita?" -> "What happened immediately after that?")
  const convEvent = await api('/api/conversations', {
    method: 'POST',
    body: JSON.stringify({ title: 'Task05 Event Continuity' }),
  });
  assert.strictEqual(convEvent.status, 201);
  const convEventId = convEvent.json.id as string;

  const eventTurn1 = await api(`/api/conversations/${convEventId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content: 'How did Ravana abduct Sita?' }),
  });
  assert.strictEqual(eventTurn1.status, 201);
  assert.strictEqual(eventTurn1.json.scholarlyResponse.inScope, true);
  await verifyAllCitationsExist(eventTurn1.json.scholarlyResponse.citations, 'T5-1 Turn1');

  const eventTurn2 = await api(`/api/conversations/${convEventId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content: 'What happened immediately after that?' }),
  });
  assert.strictEqual(eventTurn2.status, 201);
  assert.strictEqual(eventTurn2.json.needsClarification, false);
  assert.strictEqual(eventTurn2.json.contextApplied.usedPriorContext, true);
  assert.strictEqual(eventTurn2.json.contextApplied.retrievalContext?.isFollowUp, true);
  assert.strictEqual(eventTurn2.json.contextApplied.retrievalContext?.isTopicShift, false);
  assert.strictEqual(eventTurn2.json.contextApplied.retrievalContext?.sequenceHint, 'subsequent_narrative');
  assert.strictEqual(eventTurn2.json.scholarlyResponse.inScope, true);
  await verifyAllCitationsExist(eventTurn2.json.scholarlyResponse.citations, 'T5-1 Turn2');
  const eventTurn2Lead = eventTurn2.json.scholarlyResponse.citations[0].shloka;
  assert.strictEqual(
    eventTurn2Lead.kandaNumber,
    3,
    `Expected Aranya Kanda (3) sequel after Sita abduction, got ${eventTurn2Lead.id}`
  );
  assert.notStrictEqual(
    eventTurn2Lead.id,
    eventTurn1.json.scholarlyResponse.citations[0].shloka.id,
    'Subsequent-narrative follow-up must progress beyond the identical prior anchor verse'
  );
  console.log('PASS [Task05-1]: Follow-up event continuity retrieved verified sequel:', eventTurn2Lead.id);

  // T5-2: Example B — Pronoun + another named character ("Tell me about Bharata." -> "What did he do after Rama refused to return?")
  const convBharata = await api('/api/conversations', {
    method: 'POST',
    body: JSON.stringify({ title: 'Task05 Bharata Pronoun' }),
  });
  assert.strictEqual(convBharata.status, 201);
  const convBharataId = convBharata.json.id as string;

  await api(`/api/conversations/${convBharataId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content: 'Tell me about Bharata.' }),
  });
  const bharataTurn2 = await api(`/api/conversations/${convBharataId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content: 'What did he do after Rama refused to return?' }),
  });
  assert.strictEqual(bharataTurn2.status, 201);
  assert.strictEqual(bharataTurn2.json.needsClarification, false);
  assert.strictEqual(bharataTurn2.json.contextApplied.usedPriorContext, true);
  assert.deepStrictEqual(bharataTurn2.json.contextApplied.resolvedEntities, ['bharata']);
  assert.strictEqual(bharataTurn2.json.scholarlyResponse.inScope, true);
  await verifyAllCitationsExist(bharataTurn2.json.scholarlyResponse.citations, 'T5-2 Turn2');
  const bharataKandas = bharataTurn2.json.scholarlyResponse.citations.map(
    (c: { shloka: { kandaNumber: number } }) => c.shloka.kandaNumber
  );
  assert.ok(bharataKandas.includes(2), `Expected Ayodhya Kanda (2) Bharata evidence, got kandas ${bharataKandas}`);
  console.log('PASS [Task05-2]: Resolved "he" -> bharata despite Rama in sentence ->', bharataTurn2.json.scholarlyResponse.citations[0].shloka.id);

  // T5-3: Example C — Follow-up involving a previously cited verse including Sarga boundary (1.1.100 -> 1.2.1, never 1.1.101)
  const convVerse = await api('/api/conversations', {
    method: 'POST',
    body: JSON.stringify({ title: 'Task05 Verse Continuity' }),
  });
  assert.strictEqual(convVerse.status, 201);
  const convVerseId = convVerse.json.id as string;

  const verseTurn1 = await api(`/api/conversations/${convVerseId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content: 'Explain 1.1.100' }),
  });
  assert.strictEqual(verseTurn1.status, 201);
  assert.strictEqual(verseTurn1.json.scholarlyResponse.citations[0].shloka.id, '1.1.100');

  const verseTurn2 = await api(`/api/conversations/${convVerseId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content: 'What is the significance of the next verse?' }),
  });
  assert.strictEqual(verseTurn2.status, 201);
  assert.strictEqual(verseTurn2.json.contextApplied.usedPriorContext, true);
  assert.strictEqual(verseTurn2.json.contextApplied.retrievalContext?.sequenceHint, 'next_verse');
  assert.strictEqual(verseTurn2.json.scholarlyResponse.inScope, true);
  assert.strictEqual(
    verseTurn2.json.scholarlyResponse.citations[0].shloka.id,
    '1.2.1',
    'Next verse after 1.1.100 must cross Sarga boundary to 1.2.1 and never invent 1.1.101'
  );
  await verifyAllCitationsExist(verseTurn2.json.scholarlyResponse.citations, 'T5-3 Sarga boundary');

  // Also test mid-sarga next verse (1.2.15 -> 1.2.16)
  await api(`/api/conversations/${convVerseId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content: 'Explain 1.2.15' }),
  });
  const verseTurn4 = await api(`/api/conversations/${convVerseId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content: 'What is the significance of the next verse?' }),
  });
  assert.strictEqual(verseTurn4.status, 201);
  assert.strictEqual(verseTurn4.json.scholarlyResponse.citations[0].shloka.id, '1.2.16');
  await verifyAllCitationsExist(verseTurn4.json.scholarlyResponse.citations, 'T5-3 Mid-sarga');
  console.log('PASS [Task05-3]: Verified next-verse continuity (1.1.100 -> 1.2.1 and 1.2.15 -> 1.2.16)');

  // T5-4: Example D — Topic shift ignoring earlier entities
  const convShift = await api('/api/conversations', {
    method: 'POST',
    body: JSON.stringify({ title: 'Task05 Topic Shift' }),
  });
  assert.strictEqual(convShift.status, 201);
  const convShiftId = convShift.json.id as string;

  await api(`/api/conversations/${convShiftId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content: "Explain Hanuman's journey to Lanka." }),
  });
  const shiftTurn2 = await api(`/api/conversations/${convShiftId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content: "What is the significance of Bharata's sandals?" }),
  });
  assert.strictEqual(shiftTurn2.status, 201);
  assert.strictEqual(shiftTurn2.json.contextApplied.usedPriorContext, false);
  assert.strictEqual(shiftTurn2.json.contextApplied.retrievalContext?.isFollowUp, false);
  assert.strictEqual(shiftTurn2.json.contextApplied.retrievalContext?.isTopicShift, true);
  assert.deepStrictEqual(shiftTurn2.json.contextApplied.retrievalContext?.resolvedEntities, []);
  assert.deepStrictEqual(shiftTurn2.json.contextApplied.retrievalContext?.citedVerseIds, []);
  assert.strictEqual(shiftTurn2.json.scholarlyResponse.inScope, true);
  await verifyAllCitationsExist(shiftTurn2.json.scholarlyResponse.citations, 'T5-4 Topic Shift');
  assert.strictEqual(
    shiftTurn2.json.scholarlyResponse.citations[0].shloka.kandaNumber,
    2,
    'Topic shift to Bharata sandals must retrieve Ayodhya Kanda without Hanuman/Sundara leakage'
  );
  console.log('PASS [Task05-4]: Topic shift cleared prior Hanuman/Lanka context ->', shiftTurn2.json.scholarlyResponse.citations[0].shloka.id);

  // T5-5: New standalone question with no conversation history
  const convStandalone = await api('/api/conversations', {
    method: 'POST',
    body: JSON.stringify({ title: 'Task05 Standalone' }),
  });
  assert.strictEqual(convStandalone.status, 201);
  const convStandaloneId = convStandalone.json.id as string;

  const standaloneTurn = await api(`/api/conversations/${convStandaloneId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content: 'Describe Shabari offering berries to Rama.' }),
  });
  assert.strictEqual(standaloneTurn.status, 201);
  assert.strictEqual(standaloneTurn.json.contextApplied.usedPriorContext, false);
  assert.strictEqual(standaloneTurn.json.contextApplied.retrievalContext?.isFollowUp, false);
  assert.strictEqual(standaloneTurn.json.contextApplied.retrievalContext?.isTopicShift, false);
  assert.strictEqual(standaloneTurn.json.scholarlyResponse.inScope, true);
  await verifyAllCitationsExist(standaloneTurn.json.scholarlyResponse.citations, 'T5-5 Standalone');
  console.log('PASS [Task05-5]: Standalone first turn answered cleanly with verified citations');

  // T5-6: Explicitly named entity overriding an unrelated previous topic
  const overrideTurn = await api(`/api/conversations/${convStandaloneId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content: 'Explain Vibhishana saranagati.' }),
  });
  assert.strictEqual(overrideTurn.status, 201);
  assert.strictEqual(overrideTurn.json.contextApplied.usedPriorContext, false);
  assert.strictEqual(overrideTurn.json.contextApplied.retrievalContext?.isTopicShift, true);
  assert.strictEqual(overrideTurn.json.scholarlyResponse.inScope, true);
  await verifyAllCitationsExist(overrideTurn.json.scholarlyResponse.citations, 'T5-6 Entity Override');
  assert.ok(
    overrideTurn.json.scholarlyResponse.citations.some(
      (c: { shloka: { kandaNumber: number } }) => c.shloka.kandaNumber === 6
    ),
    'Explicit Vibhishana saranagati query must include Yuddha Kanda (6) evidence'
  );
  assert.ok(
    overrideTurn.json.scholarlyResponse.citations[0].matchedTerms.some((t: string) =>
      t.includes('vib')
    ),
    'Lead citation must explicitly match Vibhishana rather than prior Shabari context'
  );
  assert.ok(
    !overrideTurn.json.scholarlyResponse.citations.some(
      (c: { shloka: { kandaNumber: number } }) => c.shloka.kandaNumber === 3
    ),
    'Prior Shabari (Aranya Kanda) topic must not leak into explicit Vibhishana saranagati query'
  );
  console.log('PASS [Task05-6]: Explicitly named entity overrode prior Shabari topic ->', overrideTurn.json.scholarlyResponse.citations[0].shloka.id);

  // T5-9: Conversation history remains unchanged after contextual query interpretation
  const [reloadEvent, reloadBharata, reloadVerse, reloadShift] = await Promise.all([
    api(`/api/conversations/${convEventId}`),
    api(`/api/conversations/${convBharataId}`),
    api(`/api/conversations/${convVerseId}`),
    api(`/api/conversations/${convShiftId}`),
  ]);
  const extractUserTexts = (r: { json: { messages: Array<{ role: string; content: string }> } }) =>
    r.json.messages.filter((m) => m.role === 'user').map((m) => m.content);

  assert.deepStrictEqual(extractUserTexts(reloadEvent), [
    'How did Ravana abduct Sita?',
    'What happened immediately after that?',
  ]);
  assert.deepStrictEqual(extractUserTexts(reloadBharata), [
    'Tell me about Bharata.',
    'What did he do after Rama refused to return?',
  ]);
  assert.deepStrictEqual(extractUserTexts(reloadVerse), [
    'Explain 1.1.100',
    'What is the significance of the next verse?',
    'Explain 1.2.15',
    'What is the significance of the next verse?',
  ]);
  assert.deepStrictEqual(extractUserTexts(reloadShift), [
    "Explain Hanuman's journey to Lanka.",
    "What is the significance of Bharata's sandals?",
  ]);
  console.log('PASS [Task05-9]: Original user questions preserved verbatim across all contextual conversations');

  // Clean up Task 05 temporary test conversations
  await Promise.all([
    api(`/api/conversations/${convEventId}`, { method: 'DELETE' }),
    api(`/api/conversations/${convBharataId}`, { method: 'DELETE' }),
    api(`/api/conversations/${convVerseId}`, { method: 'DELETE' }),
    api(`/api/conversations/${convShiftId}`, { method: 'DELETE' }),
    api(`/api/conversations/${convStandaloneId}`, { method: 'DELETE' }),
  ]);

  // ============================================================================
  // TASK 05.1: TOPIC-BOUNDARY CITATION SCOPING & NON-LEAKAGE TESTS
  // ============================================================================
  console.log('\n=== TASK 05.1: Topic Boundary Citation Isolation Tests ===');

  // T5.1-1: Hanuman/Lanka -> Bharata's sandals -> "Why did he do that?" (no Hanuman citations/entities)
  const convT51A = await api('/api/conversations', {
    method: 'POST',
    body: JSON.stringify({ title: 'Task05.1 Topic Boundary He' }),
  });
  assert.strictEqual(convT51A.status, 201);
  const convT51AId = convT51A.json.id as string;

  const t51aTurn1 = await api(`/api/conversations/${convT51AId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content: "Explain Hanuman's journey to Lanka." }),
  });
  assert.strictEqual(t51aTurn1.status, 201);
  const hanumanVerseIds = new Set<string>(
    (t51aTurn1.json.scholarlyResponse.citations || []).map(
      (c: { shloka: { id: string } }) => c.shloka.id
    )
  );

  const t51aTurn2 = await api(`/api/conversations/${convT51AId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content: "What is the significance of Bharata's sandals?" }),
  });
  assert.strictEqual(t51aTurn2.status, 201);
  assert.strictEqual(t51aTurn2.json.contextApplied.retrievalContext?.isTopicShift, true);

  const t51aTurn3 = await api(`/api/conversations/${convT51AId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content: 'Why did he do that?' }),
  });
  assert.strictEqual(t51aTurn3.status, 201);
  assert.strictEqual(t51aTurn3.json.needsClarification, false);
  assert.strictEqual(t51aTurn3.json.contextApplied.usedPriorContext, true);
  assert.deepStrictEqual(t51aTurn3.json.contextApplied.resolvedEntities, ['bharata']);
  const ctxA3 = t51aTurn3.json.contextApplied.retrievalContext;
  assert.strictEqual(ctxA3?.isFollowUp, true);
  assert.strictEqual(ctxA3?.isTopicShift, false);
  assert.ok(
    !ctxA3?.kandaNumbers?.includes(5),
    `Expected no Sundara Kanda (5) in kandaNumbers after topic shift, got ${JSON.stringify(ctxA3?.kandaNumbers)}`
  );
  assert.ok(
    !ctxA3?.sargaRefs?.some((s: { kandaNumber: number }) => s.kandaNumber === 5),
    `Expected no Sundara sargaRefs after topic shift, got ${JSON.stringify(ctxA3?.sargaRefs)}`
  );
  assert.ok(
    !ctxA3?.citedVerseIds?.some((id: string) => hanumanVerseIds.has(id) || id.startsWith('5.')),
    `Hanuman citations leaked into Bharata follow-up: ${JSON.stringify(ctxA3?.citedVerseIds)}`
  );
  assert.ok(
    !ctxA3?.recentUserQuestions?.some((q: string) => q.toLowerCase().includes('hanuman')),
    'Older topic user question leaked into active topic recentUserQuestions'
  );
  await verifyAllCitationsExist(t51aTurn3.json.scholarlyResponse.citations, 'T5.1-1 Turn3');
  assert.ok(
    !t51aTurn3.json.scholarlyResponse.citations.some(
      (c: { shloka: { kandaNumber: number; id: string } }) =>
        c.shloka.kandaNumber === 5 || hanumanVerseIds.has(c.shloka.id)
    ),
    'Sundara/Hanuman citations leaked into scholarly response for "Why did he do that?"'
  );
  console.log('PASS [Task05.1-1]: "Why did he do that?" after topic shift used Bharata scope with zero Hanuman leakage');

  // T5.1-2: Hanuman/Lanka -> Bharata's sandals -> "What happened next?" uses Bharata's current topic evidence
  const convT51B = await api('/api/conversations', {
    method: 'POST',
    body: JSON.stringify({ title: 'Task05.1 Topic Boundary Next' }),
  });
  assert.strictEqual(convT51B.status, 201);
  const convT51BId = convT51B.json.id as string;

  await api(`/api/conversations/${convT51BId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content: "Explain Hanuman's journey to Lanka." }),
  });
  await api(`/api/conversations/${convT51BId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content: "What is the significance of Bharata's sandals?" }),
  });
  const t51bTurn3 = await api(`/api/conversations/${convT51BId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content: 'What happened next?' }),
  });
  assert.strictEqual(t51bTurn3.status, 201);
  assert.strictEqual(t51bTurn3.json.contextApplied.usedPriorContext, true);
  assert.ok(
    t51bTurn3.json.contextApplied.resolvedEntities.includes('bharata'),
    `Expected bharata in resolvedEntities, got ${JSON.stringify(t51bTurn3.json.contextApplied.resolvedEntities)}`
  );
  const ctxB3 = t51bTurn3.json.contextApplied.retrievalContext;
  assert.strictEqual(ctxB3?.sequenceHint, 'subsequent_narrative');
  assert.deepStrictEqual(ctxB3?.kandaNumbers, [2], 'Expected only Ayodhya Kanda (2) in context');
  assert.ok(
    ctxB3?.citedVerseIds?.every((id: string) => id.startsWith('2.')),
    `Expected only Ayodhya citations in retrievalContext, got ${JSON.stringify(ctxB3?.citedVerseIds)}`
  );
  await verifyAllCitationsExist(t51bTurn3.json.scholarlyResponse.citations, 'T5.1-2 Turn3');
  assert.strictEqual(
    t51bTurn3.json.scholarlyResponse.citations[0].shloka.kandaNumber,
    2,
    'Expected Ayodhya Kanda (2) sequel for Bharata topic'
  );
  console.log('PASS [Task05.1-2]: "What happened next?" used Bharata Ayodhya evidence with zero Hanuman leakage');

  // T5.1-3: Sparse new topic (only 2 citations from "Explain 2.112.21") after Hanuman/Lanka must NOT pad from Hanuman citations
  const convT51Sparse = await api('/api/conversations', {
    method: 'POST',
    body: JSON.stringify({ title: 'Task05.1 Sparse New Topic' }),
  });
  assert.strictEqual(convT51Sparse.status, 201);
  const convT51SparseId = convT51Sparse.json.id as string;

  await api(`/api/conversations/${convT51SparseId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content: "Explain Hanuman's journey to Lanka." }),
  });
  const sparseShift = await api(`/api/conversations/${convT51SparseId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content: 'Explain 2.112.21' }),
  });
  assert.strictEqual(sparseShift.status, 201);
  assert.strictEqual(sparseShift.json.scholarlyResponse.citations.length, 2);

  const sparseFollowUp = await api(`/api/conversations/${convT51SparseId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content: 'What happened immediately after that?' }),
  });
  assert.strictEqual(sparseFollowUp.status, 201);
  const ctxSparse = sparseFollowUp.json.contextApplied.retrievalContext;
  assert.deepStrictEqual(
    ctxSparse?.citedVerseIds,
    ['2.112.21', '2.112.22'],
    'Must not backfill <4 citedVerseIds across prior topic boundary'
  );
  assert.deepStrictEqual(ctxSparse?.kandaNumbers, [2]);
  await verifyAllCitationsExist(sparseFollowUp.json.scholarlyResponse.citations, 'T5.1-3');
  console.log('PASS [Task05.1-3]: Sparse new topic (2 citations) did not pad with pre-shift Hanuman citations');

  // T5.1-4: Multiple follow-ups within one topic retain multiple same-topic citations & preserve original records
  const convT51Multi = await api('/api/conversations', {
    method: 'POST',
    body: JSON.stringify({ title: 'Task05.1 Multi Followup Same Topic' }),
  });
  assert.strictEqual(convT51Multi.status, 201);
  const convT51MultiId = convT51Multi.json.id as string;

  await api(`/api/conversations/${convT51MultiId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content: 'Tell me about Bharata.' }),
  });
  const multi2 = await api(`/api/conversations/${convT51MultiId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content: 'Why did he go to Chitrakuta?' }),
  });
  assert.strictEqual(multi2.status, 201);
  assert.deepStrictEqual(multi2.json.contextApplied.resolvedEntities, ['bharata']);

  const multi3 = await api(`/api/conversations/${convT51MultiId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content: 'What did he do at Nandigrama?' }),
  });
  assert.strictEqual(multi3.status, 201);
  assert.deepStrictEqual(multi3.json.contextApplied.resolvedEntities, ['bharata']);

  const multi4 = await api(`/api/conversations/${convT51MultiId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content: 'Why did he rule from there?' }),
  });
  assert.strictEqual(multi4.status, 201);
  const ctxMulti4 = multi4.json.contextApplied.retrievalContext;
  assert.ok(
    (ctxMulti4?.citedVerseIds?.length ?? 0) >= 2,
    `Expected multiple same-topic citations retained, got ${JSON.stringify(ctxMulti4?.citedVerseIds)}`
  );
  assert.ok(ctxMulti4?.citedVerseIds?.every((id: string) => id.startsWith('2.')));
  await verifyAllCitationsExist(multi4.json.scholarlyResponse.citations, 'T5.1-4');

  // Verify original user messages and full historical turns (including pre-shift Hanuman turn) remain unchanged
  const reloadT51A = await api(`/api/conversations/${convT51AId}`);
  assert.strictEqual(reloadT51A.status, 200);
  assert.strictEqual(reloadT51A.json.messages.length, 6, 'All historical messages must remain retained for display & persistence');
  assert.deepStrictEqual(extractUserTexts(reloadT51A), [
    "Explain Hanuman's journey to Lanka.",
    "What is the significance of Bharata's sandals?",
    'Why did he do that?',
  ]);
  const reloadT51B = await api(`/api/conversations/${convT51BId}`);
  assert.deepStrictEqual(extractUserTexts(reloadT51B), [
    "Explain Hanuman's journey to Lanka.",
    "What is the significance of Bharata's sandals?",
    'What happened next?',
  ]);
  console.log('PASS [Task05.1-4]: Multi-turn same-topic citations retained & historical records preserved verbatim');

  await Promise.all([
    api(`/api/conversations/${convT51AId}`, { method: 'DELETE' }),
    api(`/api/conversations/${convT51BId}`, { method: 'DELETE' }),
    api(`/api/conversations/${convT51SparseId}`, { method: 'DELETE' }),
    api(`/api/conversations/${convT51MultiId}`, { method: 'DELETE' }),
  ]);

  // T5-7: Missing or invalid previous citation metadata never crashes or fabricates citations
  const tmpBadCiteDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ramayana-bad-cite-'));
  try {
    const badMgr = new ConversationManager({ storageDir: tmpBadCiteDir });
    const fakeConv: ConversationRecord = {
      id: 'testbadcite1',
      title: 'Corrupted Citation Metadata',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      maxMessages: 20,
      messages: [
        {
          id: 'u1',
          conversationId: 'testbadcite1',
          role: 'user',
          content: 'Explain verse',
          timestamp: '2026-01-01T00:00:00.000Z',
        },
        {
          id: 'a1',
          conversationId: 'testbadcite1',
          role: 'assistant',
          kind: 'scholarly',
          content: 'Corrupted metadata',
          timestamp: '2026-01-01T00:00:01.000Z',
          scholarlyResponse: {
            query: 'Explain verse',
            detectedLanguage: 'en',
            detectedScript: 'latin',
            inScope: true,
            confidence: 0.9,
            thesis: 'Corrupted citation test',
            exposition: [],
            citations: [
              {
                shloka: {
                  id: '9.999.999',
                  kandaId: 'invalid_kanda' as unknown as ConversationRecord['messages'][0]['scholarlyResponse'] extends never ? never : any,
                  kandaNumber: 99,
                  kandaName: 'Invalid Kanda',
                  sarga: -5,
                  shloka: -1,
                  sanskritDevanagari: '',
                  sanskritIAST: '',
                  sanskritTeluguScript: '',
                  wordByWord: '',
                  englishTranslation: '',
                  sources: ['venkatreddy'],
                },
                citationLabel: 'Invalid 99',
                score: 100,
                matchedTerms: [],
                matchReason: 'Corrupted',
              },
              null as unknown as any,
            ],
            analysisTrace: {
              canonicalTokens: [],
              directCitationMatch: null,
              corpusCoverageCount: 0,
              processingMs: 1,
            },
          },
        },
      ],
    };

    const badCtxRes = badMgr.resolveConversationalContext(
      fakeConv,
      'What is the significance of the next verse?'
    );
    assert.strictEqual(badCtxRes.ambiguous, false);
    assert.strictEqual(badCtxRes.retrievalContext?.sequenceHint, 'next_verse');
    assert.deepStrictEqual(badCtxRes.retrievalContext?.sargaRefs, [], 'Invalid kanda/sarga must be filtered out');
    assert.deepStrictEqual(badCtxRes.retrievalContext?.kandaNumbers, [], 'Invalid kandaNumber must be filtered out');
    assert.ok(
      !badCtxRes.effectiveQuery.includes('9.999.1000'),
      'ConversationManager must never fabricate incremented verse IDs'
    );

    if (!ramayanaEngine.isReady()) {
      ramayanaEngine.loadCorpus(path.resolve(process.cwd(), 'data'));
    }
    const verifiedBadMgr = new ConversationManager({
      storageDir: tmpBadCiteDir,
      verifyVerseId: (id) => Boolean(ramayanaEngine.getVerseById(id)),
    });
    const verifiedBadCtxRes = verifiedBadMgr.resolveConversationalContext(
      fakeConv,
      'What is the significance of the next verse?'
    );
    assert.deepStrictEqual(
      verifiedBadCtxRes.retrievalContext?.citedVerseIds,
      [],
      'verifyVerseId must strip unverified verse IDs before building retrievalContext'
    );

    const engineBadRes = ramayanaEngine.query(
      badCtxRes.effectiveQuery,
      'en',
      badCtxRes.retrievalContext
    );
    assert.strictEqual(
      engineBadRes.inScope,
      false,
      'Engine must reject unverified next-verse request when citation metadata does not exist in corpus'
    );
    assert.strictEqual(engineBadRes.citations.length, 0);
    console.log('PASS [Task05-7]: Missing/invalid citation metadata handled safely without inventing verse IDs');
  } finally {
    fs.rmSync(tmpBadCiteDir, { recursive: true, force: true });
  }

  // ============================================================================
  // TASK 06: CONVERSATION RELIABILITY REGRESSIONS
  // ============================================================================
  console.log('\n=== TASK 06: Conversation Reliability Regressions ===');

  // T6-1: Competing female characters -> clarification -> user reply -> continued pronoun continuity
  const convT6Fem = await api('/api/conversations', {
    method: 'POST',
    body: JSON.stringify({ title: 'Task06 Female Competing & Continuity' }),
  });
  assert.strictEqual(convT6Fem.status, 201);
  const convT6FemId = convT6Fem.json.id as string;

  await api(`/api/conversations/${convT6FemId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content: 'Discuss Kausalya and Kaikeyi during Rama exile.' }),
  });
  const femAmb = await api(`/api/conversations/${convT6FemId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content: 'Why did she demand two boons?' }),
  });
  assert.strictEqual(femAmb.status, 201);
  assert.strictEqual(femAmb.json.needsClarification, true, 'Competing female characters must trigger clarification');
  assert.ok(
    femAmb.json.contextApplied.candidateReferents?.includes('kaikeyi') &&
      femAmb.json.contextApplied.candidateReferents?.includes('kausalya'),
    `Expected kaikeyi and kausalya candidates, got ${JSON.stringify(femAmb.json.contextApplied)}`
  );

  const femClarified = await api(`/api/conversations/${convT6FemId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content: 'Kaikeyi' }),
  });
  assert.strictEqual(femClarified.status, 201);
  assert.strictEqual(femClarified.json.needsClarification, false);
  assert.strictEqual(femClarified.json.scholarlyResponse.inScope, true);
  assert.deepStrictEqual(femClarified.json.contextApplied.resolvedEntities, ['kaikeyi']);
  await verifyAllCitationsExist(femClarified.json.scholarlyResponse.citations, 'T6-1 Clarified Kaikeyi');
  console.log('PASS [Task06-1]: Competing female characters triggered clarification and user reply resolved cleanly');

  // T6-2: Multi-Kanda topic transitions (Bala 1 -> Sundara 5 -> Uttara 7) with zero cross-Kanda leakage
  const convT6Kanda = await api('/api/conversations', {
    method: 'POST',
    body: JSON.stringify({ title: 'Task06 Cross-Kanda Transitions' }),
  });
  assert.strictEqual(convT6Kanda.status, 201);
  const convT6KandaId = convT6Kanda.json.id as string;

  const k1Turn = await api(`/api/conversations/${convT6KandaId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content: 'How did Vishvamitra guide Rama against Tataka in Bala Kanda?' }),
  });
  assert.strictEqual(k1Turn.status, 201);
  const k1VerseIds = new Set<string>(
    (k1Turn.json.scholarlyResponse.citations || []).map((c: { shloka: { id: string } }) => c.shloka.id)
  );

  const k5Turn = await api(`/api/conversations/${convT6KandaId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content: 'How did Hanuman find Sita in Ashokavatika?' }),
  });
  assert.strictEqual(k5Turn.status, 201);
  assert.strictEqual(k5Turn.json.contextApplied.retrievalContext?.isTopicShift, true);

  const k7Turn = await api(`/api/conversations/${convT6KandaId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content: 'Describe Valmiki sheltering Sita and naming Kusha and Lava in Uttara Kanda.' }),
  });
  assert.strictEqual(k7Turn.status, 201);
  assert.strictEqual(k7Turn.json.contextApplied.retrievalContext?.isTopicShift, true);

  const k7FollowUp = await api(`/api/conversations/${convT6KandaId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content: 'What happened next?' }),
  });
  assert.strictEqual(k7FollowUp.status, 201);
  const k7Ctx = k7FollowUp.json.contextApplied.retrievalContext;
  assert.strictEqual(k7Ctx?.isFollowUp, true);
  assert.ok(
    !k7Ctx?.kandaNumbers?.includes(1) && !k7Ctx?.kandaNumbers?.includes(5),
    `Expected no Bala(1)/Sundara(5) Kanda leakage into Uttara follow-up, got ${JSON.stringify(k7Ctx?.kandaNumbers)}`
  );
  assert.ok(
    !k7Ctx?.citedVerseIds?.some((id: string) => k1VerseIds.has(id) || id.startsWith('1.') || id.startsWith('5.')),
    `Stale Bala/Sundara verse leaked into Uttara follow-up: ${JSON.stringify(k7Ctx?.citedVerseIds)}`
  );
  await verifyAllCitationsExist(k7FollowUp.json.scholarlyResponse.citations, 'T6-2 Uttara FollowUp');
  console.log('PASS [Task06-2]: Cross-Kanda transitions (1 -> 5 -> 7) stayed strictly scoped to Uttara Kanda');

  // T6-3: Explicit verse citation after unrelated multi-turn history + next_verse continuity
  const convT6Cite = await api('/api/conversations', {
    method: 'POST',
    body: JSON.stringify({ title: 'Task06 Explicit Verse After Unrelated' }),
  });
  assert.strictEqual(convT6Cite.status, 201);
  const convT6CiteId = convT6Cite.json.id as string;

  await api(`/api/conversations/${convT6CiteId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content: 'Tell me about Shabari offering forest fruits.' }),
  });
  await api(`/api/conversations/${convT6CiteId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content: 'Where did she meet Rama?' }),
  });
  const explicitAfterUnrelated = await api(`/api/conversations/${convT6CiteId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content: 'Explain 6.18.33' }),
  });
  assert.strictEqual(explicitAfterUnrelated.status, 201);
  assert.strictEqual(explicitAfterUnrelated.json.contextApplied.usedPriorContext, false);
  assert.strictEqual(explicitAfterUnrelated.json.scholarlyResponse.citations[0].shloka.id, '6.18.33');

  const nextAfterExplicit = await api(`/api/conversations/${convT6CiteId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content: 'What is the significance of the next verse?' }),
  });
  assert.strictEqual(nextAfterExplicit.status, 201);
  assert.strictEqual(nextAfterExplicit.json.contextApplied.usedPriorContext, true);
  assert.strictEqual(nextAfterExplicit.json.contextApplied.retrievalContext?.sequenceHint, 'next_verse');
  assert.strictEqual(nextAfterExplicit.json.scholarlyResponse.citations[0].shloka.id, '6.18.34');
  await verifyAllCitationsExist(nextAfterExplicit.json.scholarlyResponse.citations, 'T6-3 Next Verse 6.18.34');
  console.log('PASS [Task06-3]: Explicit citation 6.18.33 after unrelated topic + next_verse resolved to 6.18.34');

  await Promise.all([
    api(`/api/conversations/${convT6FemId}`, { method: 'DELETE' }),
    api(`/api/conversations/${convT6KandaId}`, { method: 'DELETE' }),
    api(`/api/conversations/${convT6CiteId}`, { method: 'DELETE' }),
  ]);

  // T6-4: Same-topic follow-ups where latest in-scope assistant response has NO citations
  const tmpNoCiteDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ramayana-no-cite-followup-'));
  try {
    if (!ramayanaEngine.isReady()) {
      ramayanaEngine.loadCorpus(path.resolve(process.cwd(), 'data'));
    }
    const mgr = new ConversationManager({
      storageDir: tmpNoCiteDir,
      verifyVerseId: (id) => Boolean(ramayanaEngine.getVerseById(id)),
    });

    const mkEmptyInScopeResponse = (query: string) => ({
      query,
      detectedLanguage: 'en' as const,
      detectedScript: 'latin' as const,
      inScope: true,
      confidence: 0.5,
      thesis: 'Empty-citations synthetic in-scope turn for regression testing.',
      exposition: [],
      citations: [],
      analysisTrace: {
        canonicalTokens: [],
        directCitationMatch: null,
        corpusCoverageCount: 24483,
        processingMs: 1,
      },
    });

    const hanumanSample = ramayanaEngine.query('Explain 5.1.1', 'en');
    const bharataSample = ramayanaEngine.query('Explain 2.1.1', 'en');

    // Case A: Prior Sundara topic had citations; new topic (Bharata) latest in-scope assistant has NO citations
    const convOnlyEmpty: ConversationRecord = {
      id: 'testnocitea1',
      title: 'Empty Citations Active Topic',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:04.000Z',
      maxMessages: 20,
      messages: [
        {
          id: 'u1',
          conversationId: 'testnocitea1',
          role: 'user',
          content: "Explain Hanuman's leap to Lanka.",
          timestamp: '2026-01-01T00:00:01.000Z',
        },
        {
          id: 'a1',
          conversationId: 'testnocitea1',
          role: 'assistant',
          kind: 'scholarly',
          content: 'Hanuman leaped from Mahendra.',
          timestamp: '2026-01-01T00:00:02.000Z',
          scholarlyResponse: hanumanSample,
        },
        {
          id: 'u2',
          conversationId: 'testnocitea1',
          role: 'user',
          content: 'Tell me about Bharata.',
          timestamp: '2026-01-01T00:00:03.000Z',
        },
        {
          id: 'a2',
          conversationId: 'testnocitea1',
          role: 'assistant',
          kind: 'scholarly',
          content: 'Bharata is Rama brother.',
          timestamp: '2026-01-01T00:00:04.000Z',
          scholarlyResponse: mkEmptyInScopeResponse('Tell me about Bharata.'),
        },
      ],
    };

    const resCaseA = mgr.resolveConversationalContext(convOnlyEmpty, 'Why did he go to Chitrakuta?');
    assert.strictEqual(resCaseA.ambiguous, false);
    assert.strictEqual(resCaseA.usedPriorContext, true);
    assert.deepStrictEqual(resCaseA.resolvedEntities, ['bharata']);
    assert.deepStrictEqual(resCaseA.retrievalContext?.citedVerseIds, []);
    assert.deepStrictEqual(resCaseA.retrievalContext?.kandaNumbers, []);
    assert.deepStrictEqual(resCaseA.retrievalContext?.sargaRefs, []);
    const engCaseA = ramayanaEngine.query(resCaseA.effectiveQuery, 'en', resCaseA.retrievalContext);
    assert.strictEqual(engCaseA.inScope, true);
    assert.ok(
      !engCaseA.citations.some((c) => c.shloka.kandaNumber === 5),
      'Sundara citations from older topic must not leak when latest topic assistant has no citations'
    );

    const resNextNoCite = mgr.resolveConversationalContext(convOnlyEmpty, 'What is the significance of the next verse?');
    assert.strictEqual(resNextNoCite.ambiguous, false);
    assert.deepStrictEqual(resNextNoCite.retrievalContext?.citedVerseIds, []);
    const engNextNoCite = ramayanaEngine.query(resNextNoCite.effectiveQuery, 'en', resNextNoCite.retrievalContext);
    assert.strictEqual(engNextNoCite.inScope, false, 'next_verse without any valid in-topic citation must reject safely');

    // Case B: Active topic has Turn 1 with Ayodhya citation (2.1.1) and Turn 2 same-topic with NO citations
    const convMixedSameTopic: ConversationRecord = {
      id: 'testnociteb1',
      title: 'Mixed Citations Same Topic',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:06.000Z',
      maxMessages: 20,
      messages: [
        ...convOnlyEmpty.messages.slice(0, 3).map((m) => ({ ...m, conversationId: 'testnociteb1' })),
        {
          id: 'a2_cited',
          conversationId: 'testnociteb1',
          role: 'assistant' as const,
          kind: 'scholarly' as const,
          content: 'Bharata Ayodhya citation',
          timestamp: '2026-01-01T00:00:04.000Z',
          scholarlyResponse: bharataSample,
        },
        {
          id: 'u3',
          conversationId: 'testnociteb1',
          role: 'user' as const,
          content: 'Why was he distressed?',
          timestamp: '2026-01-01T00:00:05.000Z',
        },
        {
          id: 'a3_empty',
          conversationId: 'testnociteb1',
          role: 'assistant' as const,
          kind: 'scholarly' as const,
          content: 'Summary without citations',
          timestamp: '2026-01-01T00:00:06.000Z',
          scholarlyResponse: mkEmptyInScopeResponse('Why was he distressed?'),
        },
      ],
    };

    const resCaseB = mgr.resolveConversationalContext(convMixedSameTopic, 'What did he do next?');
    assert.strictEqual(resCaseB.ambiguous, false);
    assert.strictEqual(resCaseB.usedPriorContext, true);
    assert.deepStrictEqual(resCaseB.resolvedEntities, ['bharata']);
    assert.ok(
      resCaseB.retrievalContext?.citedVerseIds.every((id) => id.startsWith('2.')),
      `Expected only Ayodhya citations or empty, never Sundara: ${JSON.stringify(resCaseB.retrievalContext?.citedVerseIds)}`
    );
    assert.ok(!resCaseB.retrievalContext?.kandaNumbers.includes(5));
    console.log('PASS [Task06-4]: Same-topic follow-ups when latest in-scope assistant has no citations handled safely with zero cross-topic leakage');
  } finally {
    fs.rmSync(tmpNoCiteDir, { recursive: true, force: true });
  }

  // Emit convAId so Phase 2 (after server restart) can verify persistence across restart!
  console.log(`PERSIST_CHECK_ID=${convAId}`);
}

async function runPhase2(convAId: string) {
  console.log(`=== PHASE 2: Post-Restart Persistence Check for ${convAId} ===`);
  const reload = await api(`/api/conversations/${convAId}`);
  assert.strictEqual(reload.status, 200, 'Persisted conversation must survive server restart');
  assert.strictEqual(reload.json.id, convAId);
  assert.strictEqual(reload.json.messages.length, 4);
  console.log('PASS: Conversation A survived server restart with all 4 messages intact');

  // Clean up test conversation
  const cleanup = await api(`/api/conversations/${convAId}`, { method: 'DELETE' });
  assert.strictEqual(cleanup.status, 200);
  console.log('PASS: Test cleanup complete');
}

const mode = process.argv[2];
if (mode === 'phase2') {
  const id = process.argv[3];
  if (!id) throw new Error('Missing convId for phase2');
  runPhase2(id).catch((e) => {
    console.error(e);
    process.exit(1);
  });
} else {
  runPhase1().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
