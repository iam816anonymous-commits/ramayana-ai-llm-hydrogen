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
  assert.ok(
    turnA2.json.contextApplied.resolvedEntities.some((e: string) => e.includes('vibhis')),
    `Expected vibhisana in resolvedEntities, got: ${JSON.stringify(turnA2.json.contextApplied.resolvedEntities)}`
  );
  console.log('PASS: Follow-up context resolved:', turnA2.json.contextApplied.resolvedEntities);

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
  assert.ok(
    turnB2.json.contextApplied.resolvedEntities.includes('jatayu'),
    `Expected jatayu in Conv B context, got: ${JSON.stringify(turnB2.json.contextApplied.resolvedEntities)}`
  );
  assert.ok(
    !turnB2.json.contextApplied.resolvedEntities.some((e: string) => e.includes('vibhis')),
    'Conv A context leaked into Conv B!'
  );
  console.log('PASS: Strict isolation between Conversation A and Conversation B verified');

  // 7. Test configurable maxMessages cap (Conv A maxMessages=4; adding 3rd exchange = 6 total -> trimmed to 4)
  const turnA3 = await api(`/api/conversations/${convAId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content: 'What did Rama promise him?' }),
  });
  assert.strictEqual(turnA3.status, 201);
  assert.strictEqual(turnA3.json.conversation.messages.length, 4, 'History must respect maxMessages=4 limit');
  console.log('PASS: Configurable message history limit enforced (4 messages retained)');

  // 8. Reload Conversation A and verify chronological order
  const reloadA = await api(`/api/conversations/${convAId}`);
  assert.strictEqual(reloadA.status, 200);
  const msgs = reloadA.json.messages as Array<{ timestamp: string; conversationId: string }>;
  assert.strictEqual(msgs.length, 4);
  for (let i = 1; i < msgs.length; i++) {
    assert.ok(msgs[i].timestamp >= msgs[i - 1].timestamp, 'Messages must be chronological');
    assert.strictEqual(msgs[i].conversationId, convAId);
  }
  console.log('PASS: Reloaded Conversation A in chronological order');

  // 9. Delete Conversation B and verify deletion
  const delB = await api(`/api/conversations/${convBId}`, { method: 'DELETE' });
  assert.strictEqual(delB.status, 200);
  assert.strictEqual(delB.json.deleted, true);

  const getBAfterDel = await api(`/api/conversations/${convBId}`);
  assert.strictEqual(getBAfterDel.status, 404);
  console.log('PASS: Deleted Conversation B and verified 404 on reload');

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
