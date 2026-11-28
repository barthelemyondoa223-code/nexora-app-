import assert from 'node:assert/strict';
import { test } from 'node:test';
import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { ApiError } from '@google/genai';
import { pool } from './db.js';
import { createGenerateReplyRouter, parseReplySuggestions, type ReplyContextMessage } from './generateReply.js';

const answer = {
  professional: 'Merci pour votre message, je reviens vers vous dès que possible.',
  friendly: 'Merci ! Je regarde ça et je te tiens au courant.',
  short: 'Bien reçu, merci !',
};

test('requires three distinct, bounded replies with trusted French tone labels', () => {
  const result = parseReplySuggestions(JSON.stringify(answer));
  assert.deepEqual(result.map(item => item.tone), ['professional', 'friendly', 'short']);
  assert.deepEqual(result.map(item => item.label), ['Professionnelle', 'Amicale', 'Courte']);
  for (const invalid of [
    '', 'not-json', '[]', 'null',
    JSON.stringify({ ...answer, friendly: null }),
    JSON.stringify({ ...answer, friendly: '  ' }),
    JSON.stringify({ ...answer, short: answer.friendly.toUpperCase() }),
    JSON.stringify({ ...answer, professional: 'a'.repeat(801) }),
  ]) assert.throws(() => parseReplySuggestions(invalid), /trois réponses valides/);
});

test('private reply suggestions use only latest stored member context and never send, mark read or log a message', async () => {
  const owner = `reply-owner-${randomUUID()}`, contact = `reply-contact-${randomUUID()}`, outsider = `reply-other-${randomUUID()}`;
  const conversationId = randomUUID(), emptyId = randomUUID();
  let configured = true, clock = 1_000_000;
  const contexts: ReplyContextMessage[][] = [];
  let failure: unknown;
  let invalidOutput = false;
  let started: (() => void) | undefined;
  let release: (() => void) | undefined;
  const app = express();
  app.use(express.json());
  // This isolated test fixture does not alter the real app's Clerk middleware.
  app.use((req, _res, next) => {
    const user = req.header('x-test-user');
    if ([owner, contact, outsider].includes(user ?? '')) req.authUserId = user;
    next();
  });
  app.use('/api/generate-reply', createGenerateReplyRouter({
    isConfigured: () => configured,
    now: () => clock,
    generate: async context => {
      contexts.push(context);
      if (failure) throw failure;
      if (invalidOutput) return parseReplySuggestions('invalid provider JSON');
      if (started) {
        started();
        await new Promise<void>(resolve => { release = resolve; });
      }
      return parseReplySuggestions(JSON.stringify(answer));
    },
  }));
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>(resolve => server.once('listening', resolve));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/generate-reply`;
  const post = (id: unknown = conversationId, user: string | null = owner, extra = {}) => fetch(base, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(user ? { 'x-test-user': user } : {}) },
    body: JSON.stringify({ conversationId: id, ...extra }),
  });
  try {
    await pool.query(`INSERT INTO user_profiles(clerk_user_id,display_name) VALUES($1,'Reply owner'),($2,'Contact'),($3,'Outsider')`, [owner, contact, outsider]);
    await pool.query(`INSERT INTO social_conversations(id,participant_a_id,participant_b_id) VALUES($1,$2,$3),($4,$2,$5)`, [conversationId, owner, contact, emptyId, outsider]);
    for (let index = 0; index < 15; index++) {
      await pool.query(`INSERT INTO social_messages(conversation_id,sender_id,content,created_at)
        VALUES($1,$2,$3,'2026-01-01'::timestamptz + $4 * interval '1 minute')`,
      [conversationId, index % 2 === 0 ? owner : contact, index === 14 ? 'Dernier message ' + 'x'.repeat(1400) : `Message ${index}`, index]);
    }
    assert.equal((await post(undefined, null)).status, 401);
    for (const invalid of ['not-a-uuid', '', 7, null]) assert.equal((await post(invalid)).status, 400);
    assert.equal((await post(randomUUID())).status, 404);
    assert.equal((await post(conversationId, outsider)).status, 404, 'another user cannot disclose this conversation to Google');
    configured = false;
    const unavailable = await post();
    assert.equal(unavailable.status, 503);
    assert.match(await unavailable.text(), /GOOGLE_API_KEY/);
    assert.equal(contexts.length, 0);
    configured = true;
    assert.equal((await post(emptyId)).status, 400);
    assert.equal(contexts.length, 0, 'empty conversations are not sent to Google');
    const success = await post(conversationId, owner, { messages: [{ text: 'Forged browser context' }], userId: outsider });
    assert.equal(success.status, 200);
    assert.equal(success.headers.get('cache-control'), 'private, no-store');
    assert.deepEqual(await success.json(), { conversationId, suggestions: parseReplySuggestions(JSON.stringify(answer)) });
    assert.equal(contexts[0].length, 12);
    assert.deepEqual(contexts[0][0], { speaker: 'contact', text: 'Message 3' }, 'last 12 messages, chronological order');
    assert.equal(contexts[0].at(-1)?.speaker, 'me');
    assert.equal(contexts[0].at(-1)?.text.length, 1000, 'message size is bounded before disclosure');
    assert.doesNotMatch(JSON.stringify(contexts[0]), /Forged|reply-owner-|reply-contact-|sender_id|conversationId/);
    assert.equal((await post(conversationId, contact)).status, 200);
    assert.equal(contexts[1][0].speaker, 'me', 'speaker perspective is relative to authenticated requester');
    const unchanged = await pool.query(`SELECT count(*)::int AS count,count(read_at)::int AS read FROM social_messages WHERE conversation_id=$1`, [conversationId]);
    assert.deepEqual(unchanged.rows[0], { count: 15, read: 0 }, 'suggestions never send or mark messages as read');
    for (let index = 0; index < 5; index++) assert.equal((await post()).status, 200);
    const limited = await post();
    assert.equal(limited.status, 429);
    assert.equal(limited.headers.get('retry-after'), '60');
    clock += 60_001;
    assert.equal((await post()).status, 200);
    for (const status of [429, 503]) {
      failure = new ApiError({ status, message: 'sensitive provider details' });
      const response = await post();
      assert.equal(response.status, status);
      assert.doesNotMatch(await response.text(), /sensitive provider/);
    }
    failure = undefined;
    invalidOutput = true;
    assert.equal((await post()).status, 502);
    invalidOutput = false;
    failure = new Error('sensitive network details');
    const networkError = await post();
    assert.equal(networkError.status, 503);
    assert.doesNotMatch(await networkError.text(), /sensitive network/);
    failure = undefined;
    const began = new Promise<void>(resolve => { started = resolve; });
    const pending = post();
    await began;
    const beforeDuplicate = contexts.length;
    assert.equal((await post()).status, 429);
    assert.equal(contexts.length, beforeDuplicate, 'duplicate generation does not reach provider');
    release!();
    assert.equal((await pending).status, 200);
    started = undefined;
    clock += 60_001;
    assert.equal((await post()).status, 200, 'busy lock is released after completion');
  } finally {
    release?.();
    server.closeAllConnections();
    await new Promise<void>((done, reject) => server.close(error => error ? reject(error) : done()));
    await pool.query('DELETE FROM user_profiles WHERE clerk_user_id=ANY($1::text[])', [[owner, contact, outsider]]);
    await pool.end();
  }
});
