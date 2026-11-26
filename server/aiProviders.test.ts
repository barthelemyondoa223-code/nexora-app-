import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  AiProviderError, callDeepSeek, routeAgentMessages,
  type AiProviderMessage, type AiProviderResult,
} from './aiProviders.js';

const messages: AiProviderMessage[] = [
  { role: 'system', content: 'Réponds en français.' },
  { role: 'user', content: 'Explique ce problème de code.' },
];

function result(provider: 'DeepSeek' | 'Gemini'): AiProviderResult {
  return {
    reply: `Réponse ${provider}`,
    model: provider === 'DeepSeek' ? 'deepseek-flash' : 'gemini-3.5-flash-lite',
    provider,
    usage: { promptTokens: 12, completionTokens: 8, totalTokens: 20 },
  };
}

test('callDeepSeek uses the OpenAI-compatible endpoint and the requested flash model', async () => {
  const priorKey = process.env.DEEPSEEK_API_KEY;
  const priorFetch = globalThis.fetch;
  let requestUrl = '';
  let requestBody: { model?: string } | undefined;
  let authorization = '';
  process.env.DEEPSEEK_API_KEY = 'test-only-secret';
  globalThis.fetch = async (input, init) => {
    requestUrl = String(input);
    requestBody = JSON.parse(String(init?.body)) as { model?: string };
    authorization = new Headers(init?.headers).get('authorization') ?? '';
    return new Response(JSON.stringify({
      choices: [{ message: { role: 'assistant', content: 'Analyse DeepSeek' } }],
      usage: { prompt_tokens: 3, completion_tokens: 4, total_tokens: 7 },
    }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };
  try {
    const response = await callDeepSeek(messages);
    assert.equal(requestUrl, 'https://api.deepseek.com/chat/completions');
    assert.equal(requestBody?.model, 'deepseek-flash');
    assert.match(authorization, /^Bearer /);
    assert.equal(response.reply, 'Analyse DeepSeek');
    assert.deepEqual(response.usage, { promptTokens: 3, completionTokens: 4, totalTokens: 7 });
    for (const status of [402, 429]) {
      globalThis.fetch = async () => new Response(JSON.stringify({ error: { message: 'provider-private-details' } }), {
        status, headers: { 'Content-Type': 'application/json' },
      });
      await assert.rejects(
        () => callDeepSeek(messages),
        error => error instanceof AiProviderError && error.status === status && !error.message.includes('provider-private-details'),
      );
    }
  } finally {
    globalThis.fetch = priorFetch;
    if (priorKey === undefined) delete process.env.DEEPSEEK_API_KEY;
    else process.env.DEEPSEEK_API_KEY = priorKey;
  }
});

for (const status of [402, 429]) {
  test(`reasoning tasks fall back to Gemini on DeepSeek ${status}`, async () => {
    let deepSeekCalls = 0;
    let geminiCalls = 0;
    const routed = await routeAgentMessages(messages, 'tech', {
      deepSeekConfigured: true,
      callDeepSeek: async () => { deepSeekCalls++; throw new AiProviderError('safe error', status, 'quota'); },
      callGemini: async () => { geminiCalls++; return result('Gemini'); },
    });
    assert.equal(deepSeekCalls, 1);
    assert.equal(geminiCalls, 1);
    assert.equal(routed.provider, 'Gemini');
    assert.equal(routed.fallbackFrom, status === 402 ? 'quota DeepSeek (402)' : 'limite DeepSeek (429)');
  });
}

test('writing agents use Gemini directly and a missing DeepSeek key routes reasoning to Gemini', async () => {
  let deepSeekCalls = 0;
  let geminiCalls = 0;
  const callDeepSeekStub = async () => { deepSeekCalls++; return result('DeepSeek'); };
  const callGeminiStub = async () => { geminiCalls++; return result('Gemini'); };
  const writing = await routeAgentMessages(messages, 'creator', {
    deepSeekConfigured: true, callDeepSeek: callDeepSeekStub, callGemini: callGeminiStub,
  });
  const noKey = await routeAgentMessages(messages, 'executive', {
    deepSeekConfigured: false, callDeepSeek: callDeepSeekStub, callGemini: callGeminiStub,
  });
  assert.equal(writing.provider, 'Gemini');
  assert.equal(noKey.fallbackFrom, 'DeepSeek non configuré');
  assert.equal(deepSeekCalls, 0);
  assert.equal(geminiCalls, 2);
});

test('DeepSeek authentication or server failures do not trigger unrequested fallback', async () => {
  let geminiCalls = 0;
  await assert.rejects(
    () => routeAgentMessages(messages, 'tech', {
      deepSeekConfigured: true,
      callDeepSeek: async () => { throw new AiProviderError('auth error', 503, 'deepseek_auth'); },
      callGemini: async () => { geminiCalls++; return result('Gemini'); },
    }),
    /auth error/,
  );
  assert.equal(geminiCalls, 0);
});
