import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AiReplyApiError, generateReplySuggestions } from '../src/lib/aiReplyApi.js';

const conversationId = '12345678-1234-1234-1234-123456789abc';
const suggestions = [
  { tone: 'professional', label: 'Professionnelle', text: 'Je vous remercie pour votre retour.' },
  { tone: 'friendly', label: 'Amicale', text: 'Super, merci beaucoup !' },
  { tone: 'short', label: 'Courte', text: 'Bien reçu !' },
];

test('reply helper sends only the conversation ID, validates scope and supports cancellation', async () => {
  const previous = globalThis.fetch;
  const controller = new AbortController();
  const calls: string[] = [];
  globalThis.fetch = async (url, options) => {
    calls.push(String(url));
    assert.equal(options?.credentials, 'same-origin');
    assert.equal(options?.signal, controller.signal);
    assert.deepEqual(JSON.parse(options?.body as string), { conversationId });
    return Response.json({ conversationId, suggestions });
  };
  try {
    assert.deepEqual(await generateReplySuggestions(conversationId, controller.signal), suggestions);
    assert.deepEqual(calls, ['/api/generate-reply'], 'requesting suggestions never sends a message');
    for (const body of [
      { conversationId: 'different', suggestions },
      { conversationId, suggestions: suggestions.slice(0, 2) },
      { conversationId, suggestions: [suggestions[0], suggestions[0], suggestions[2]] },
      { conversationId, suggestions: suggestions.map(item => ({ ...item, text: 'duplicate' })) },
      { conversationId, suggestions: suggestions.map(item => ({ ...item, text: 'x'.repeat(801) })) },
      null,
    ]) {
      globalThis.fetch = async () => Response.json(body);
      await assert.rejects(generateReplySuggestions(conversationId), error => error instanceof AiReplyApiError && error.status === 502);
    }
    for (const status of [401, 404, 429, 503]) {
      globalThis.fetch = async () => Response.json({ error: 'Message explicite du serveur' }, { status });
      await assert.rejects(generateReplySuggestions(conversationId), error =>
        error instanceof AiReplyApiError && error.status === status && error.message === 'Message explicite du serveur');
    }
    globalThis.fetch = async (_url, options) => {
      assert.ok(options?.signal?.aborted);
      throw new DOMException('Aborted', 'AbortError');
    };
    controller.abort();
    await assert.rejects(generateReplySuggestions(conversationId, controller.signal), { name: 'AbortError' });
  } finally {
    globalThis.fetch = previous;
  }
});
