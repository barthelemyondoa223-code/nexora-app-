import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ApiError } from '@google/genai';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { buildImageSearchQuery, createGenerateImageRouter, getGeminiImageApiKey } from './generateImage.js';

const imageBase64 = Buffer.from('deterministic Gemini image bytes').toString('base64');

test('prefers GEMINI_API_KEY and falls back to GOOGLE_API_KEY when needed', () => {
  assert.equal(getGeminiImageApiKey({ GEMINI_API_KEY: ' gemini-key ', GOOGLE_API_KEY: 'google-key' }), 'gemini-key');
  assert.equal(getGeminiImageApiKey({ GEMINI_API_KEY: '  ', GOOGLE_API_KEY: ' google-key ' }), 'google-key');
  assert.equal(getGeminiImageApiKey({}), undefined);
});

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
    assert.doesNotMatch(JSON.stringify(payload), /apiKey|GEMINI_API_KEY|PEXELS_API_KEY/i);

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

test('returns a local visual fallback when neither provider key exists', async () => {
  const { server, base } = await startServer(createGenerateImageRouter({
    getApiKey: () => undefined,
    getPexelsApiKey: () => undefined,
    generateImage: async () => { throw new Error('must not call provider'); },
  }));
  try {
    const response = await fetch(base, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-user': 'owner' },
      body: JSON.stringify({ prompt: 'Une image précise' }),
    });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      provider: 'css-gradient',
      fallbackLabel: 'Visuel de secours créé localement',
    });
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
});

test('uses Pexels image search after Gemini fails and labels the fallback', async () => {
  assert.equal(buildImageSearchQuery('Un paysage futuriste avec des lumières bleues et une ville'), 'paysage futuriste lumieres bleues ville');
  let receivedQuery = '';
  let receivedKey = '';
  const { server, base } = await startServer(createGenerateImageRouter({
    getApiKey: () => 'gemini-test-key',
    getPexelsApiKey: () => 'pexels-test-key',
    generateImage: async () => { throw new ApiError({ status: 503, message: 'provider internal details' }); },
    searchImage: async (query, key) => {
      receivedQuery = query;
      receivedKey = key;
      return { imageBase64, mimeType: 'image/jpeg' };
    },
  }));
  try {
    const response = await fetch(base, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-user': 'owner' },
      body: JSON.stringify({ prompt: 'Un paysage futuriste avec des lumières bleues et une ville' }),
    });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      imageDataUrl: `data:image/jpeg;base64,${imageBase64}`,
      mimeType: 'image/jpeg',
      provider: 'pexels-search',
      fallbackLabel: 'Image générée par recherche intelligente',
    });
    assert.equal(receivedQuery, 'paysage futuriste lumieres bleues ville');
    assert.equal(receivedKey, 'pexels-test-key');
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
});

test('Pexels fallback calls the official search endpoint with its key kept server-side', async () => {
  const originalFetch = globalThis.fetch;
  const imageBytes = Buffer.from('test-pixels');
  let searchUrl: URL | undefined;
  let authorization = '';
  const { server, base } = await startServer(createGenerateImageRouter({
    getApiKey: () => 'gemini-test-key',
    getPexelsApiKey: () => 'pexels-secret-test',
    generateImage: async () => { throw new Error('Gemini unavailable'); },
  }));
  globalThis.fetch = async (input, init) => {
    const url = new URL(String(input));
    if (url.origin === new URL(base).origin) return originalFetch(input, init);
    if (url.origin === 'https://api.pexels.com') {
      searchUrl = url;
      authorization = new Headers(init?.headers).get('Authorization') || '';
      return Response.json({ photos: [{ src: { medium: 'https://images.pexels.com/photos/123/photo.jpeg' } }] });
    }
    if (url.origin === 'https://images.pexels.com') {
      return new Response(imageBytes, { headers: { 'Content-Type': 'image/jpeg' } });
    }
    throw new Error(`Unexpected external request: ${url.origin}`);
  };
  try {
    const response = await originalFetch(base, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-user': 'owner' },
      body: JSON.stringify({ prompt: 'Des plantes tropicales' }),
    });
    assert.equal(response.status, 200);
    const payload = await response.json() as { provider: string; imageDataUrl: string };
    assert.equal(payload.provider, 'pexels-search');
    assert.equal(payload.imageDataUrl, `data:image/jpeg;base64,${imageBytes.toString('base64')}`);
    assert.equal(searchUrl?.pathname, '/v1/search');
    assert.equal(searchUrl?.searchParams.get('query'), 'plantes tropicales');
    assert.equal(searchUrl?.searchParams.get('orientation'), 'square');
    assert.equal(authorization, 'pexels-secret-test');
  } finally {
    globalThis.fetch = originalFetch;
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
});

test('uses the local visual fallback if Gemini and Pexels both fail', async () => {
  const { server, base } = await startServer(createGenerateImageRouter({
    getApiKey: () => 'gemini-test-key',
    getPexelsApiKey: () => 'pexels-test-key',
    generateImage: async () => { throw new ApiError({ status: 429, message: 'quota internal details' }); },
    searchImage: async () => { throw new Error('Pexels internal details'); },
  }));
  try {
    const response = await fetch(base, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-user': 'owner' },
      body: JSON.stringify({ prompt: 'Une image précise' }),
    });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      provider: 'css-gradient',
      fallbackLabel: 'Visuel de secours créé localement',
    });
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
});
