import assert from 'assert';

const BASE = 'http://localhost:3000';

async function api(path: string, init?: RequestInit) {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
    ...init,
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

  // Clean up Task 02 temporary test conversations
  await api(`/api/conversations/${convSitaId}`, { method: 'DELETE' });
  await api(`/api/conversations/${convLocId}`, { method: 'DELETE' });
  await api(`/api/conversations/${convAmbId}`, { method: 'DELETE' });
  await api(`/api/conversations/${convCleanId}`, { method: 'DELETE' });
  await api(`/api/conversations/${convKaikeyiId}`, { method: 'DELETE' });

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
