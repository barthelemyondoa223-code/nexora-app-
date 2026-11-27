import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ApiError } from '@google/genai';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { createGenerateImageRouter } from './generateImage.js';

const imageBase64 = Buffer.from('deterministic Gemini image bytes').toString('base64');

async function startServer(router: express.Router) {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => { req.authUserId = req.header('x-test-user') || undefined; next(); });
  app.use('/api/generate-image', router);
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>(resolve => server.once('listening', resolve));
  return {
    server,
    base: `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/generate-image`,
  };
}

test('returns Google Gemini image bytes as a data URL and keeps auth, validation, and rate limits', async () => {
  let clock = 1_000_000;
  const prompts: string[] = [];
  const { server, base } = await startServer(createGenerateImageRouter({
    now: () => clock,
    getApiKey: () => 'test-key',
    generateImage: async prompt => {
      prompts.push(prompt);
      return { imageBase64, mimeType: 'image/png' };
    },
  }));
  const post = (prompt: unknown = 'Un paysage futuriste', user: string | null = 'owner') => fetch(base, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(user ? { 'x-test-user': user } : {}) },
    body: JSON.stringify({ prompt }),
  });
  try {
    assert.equal((await post(undefined, null)).status, 401);
    for (const prompt of ['', 'ab', 'a'.repeat(1001), 7, null]) {
      assert.equal((await post(prompt)).status, 400);
    }
    const response = await post('  Un paysage futuriste  ');
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('cache-control'), 'private, no-store');
    const payload = await response.json() as { imageDataUrl: string; mimeType: string; provider: string };
    assert.equal(payload.imageDataUrl, `data:image/png;base64,${imageBase64}`);
    assert.equal(payload.mimeType, 'image/png');
    assert.equal(payload.provider, 'gemini-image');
    assert.deepEqual(prompts, ['Un paysage futuriste']);
    assert.doesNotMatch(JSON.stringify(payload), /pollinations|apiKey|GEMINI_API_KEY/i);

    await post();
    await post();
    const limited = await post();
    assert.equal(limited.status, 429);
    assert.equal(limited.headers.get('retry-after'), '60');
    assert.equal((await post(undefined, 'other')).status, 200);
    clock += 60_001;
    assert.equal((await post()).status, 200, 'rate limits expire');
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
});

test('explains exactly which Secret is required when neither Google image key exists', async () => {
  const { server, base } = await startServer(createGenerateImageRouter({
    getApiKey: () => undefined,
    generateImage: async () => { throw new Error('must not call provider'); },
  }));
  try {
    const response = await fetch(base, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-user': 'owner' },
      body: JSON.stringify({ prompt: 'Une image précise' }),
    });
    assert.equal(response.status, 503);
    assert.match((await response.json() as { error: string }).error, /GEMINI_API_KEY/);
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
});

test('maps Google AI quota and overload errors to clear, sanitized messages', async () => {
  for (const [providerError, expectedStatus, expectedMessage] of [
    [new ApiError({ status: 429, message: 'quota internal details' }), 429, /limite de requêtes/i],
    [new ApiError({ status: 503, message: 'backend internal details' }), 503, /très demandé/i],
  ] as const) {
    const { server, base } = await startServer(createGenerateImageRouter({
      getApiKey: () => 'test-key',
      generateImage: async () => { throw providerError; },
    }));
    try {
      const response = await fetch(base, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-test-user': 'owner' },
        body: JSON.stringify({ prompt: 'Une image précise' }),
      });
      assert.equal(response.status, expectedStatus);
      const message = (await response.json() as { error: string }).error;
      assert.match(message, expectedMessage);
      assert.doesNotMatch(message, /internal details/i);
    } finally {
      server.closeAllConnections();
      await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    }
  }
});
