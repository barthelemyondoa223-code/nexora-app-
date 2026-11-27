import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ApiError } from '@google/genai';
import type { AddressInfo } from 'node:net';
import express from 'express';
import {
  buildImageSearchQuery,
  createGenerateImageRouter,
  getGeminiImageApiKey,
  getPixabayApiKey,
} from './generateImage.js';

const imageBase64 = Buffer.from('deterministic Gemini image bytes').toString('base64');

test('prefers GEMINI_API_KEY and falls back to GOOGLE_API_KEY when needed', () => {
  assert.equal(getGeminiImageApiKey({ GEMINI_API_KEY: ' gemini-key ', GOOGLE_API_KEY: 'google-key' }), 'gemini-key');
  assert.equal(getGeminiImageApiKey({ GEMINI_API_KEY: '  ', GOOGLE_API_KEY: ' google-key ' }), 'google-key');
  assert.equal(getGeminiImageApiKey({}), undefined);
});

test('reads PIXABAY_API_KEY only as an optional fallback', () => {
  assert.equal(getPixabayApiKey({ PIXABAY_API_KEY: ' pixabay-key ' }), 'pixabay-key');
  assert.equal(getPixabayApiKey({}), undefined);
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
    assert.doesNotMatch(JSON.stringify(payload), /apiKey|GEMINI_API_KEY|PIXABAY_API_KEY/i);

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

test('returns a local visual fallback when Openverse has no result and Pixabay is not configured', async () => {
  const { server, base } = await startServer(createGenerateImageRouter({
    getApiKey: () => undefined,
    generateImage: async () => { throw new Error('must not call provider'); },
    searchOpenverse: async () => { throw new Error('Openverse unavailable'); },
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

test('uses Openverse image search after Gemini fails and labels the fallback', async () => {
  assert.equal(buildImageSearchQuery('Un paysage futuriste avec des lumières bleues et une ville'), 'paysage futuriste lumieres bleues ville');
  let receivedQuery = '';
  const { server, base } = await startServer(createGenerateImageRouter({
    getApiKey: () => 'gemini-test-key',
    generateImage: async () => { throw new ApiError({ status: 503, message: 'provider internal details' }); },
    searchOpenverse: async query => {
      receivedQuery = query;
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
      provider: 'openverse-search',
      fallbackLabel: 'Image générée par recherche intelligente',
    });
    assert.equal(receivedQuery, 'paysage futuriste lumieres bleues ville');
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
});

test('Openverse search uses its public endpoint and q parameter without a key', async () => {
  const originalFetch = globalThis.fetch;
  const imageBytes = Buffer.from('test-pixels');
  let searchUrl: URL | undefined;
  const downloadedUrls: string[] = [];
  const { server, base } = await startServer(createGenerateImageRouter({
    getApiKey: () => undefined,
    downloadImage: async url => {
      downloadedUrls.push(url);
      if (url.endsWith('/broken.jpg')) throw new Error('broken thumbnail');
      assert.equal(url, 'https://images.example.test/photo.jpg');
      return { imageBase64: imageBytes.toString('base64'), mimeType: 'image/jpeg' };
    },
  }));
  globalThis.fetch = async (input, init) => {
    const url = new URL(String(input));
    if (url.origin === new URL(base).origin) return originalFetch(input, init);
    if (url.origin === 'https://api.openverse.org') {
      searchUrl = url;
      assert.equal(new Headers(init?.headers).get('Authorization'), null);
      return Response.json({
        results: [
          { thumbnail: 'https://images.example.test/broken.jpg', license: 'cc0' },
          { thumbnail: 'https://images.example.test/photo.jpg', license: 'pdm' },
        ],
      });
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
    assert.equal(payload.provider, 'openverse-search');
    assert.equal(payload.imageDataUrl, `data:image/jpeg;base64,${imageBytes.toString('base64')}`);
    assert.equal(searchUrl?.pathname, '/v1/images/');
    assert.equal(searchUrl?.searchParams.get('q'), 'plantes tropicales');
    assert.equal(searchUrl?.searchParams.get('license'), 'cc0,pdm');
    assert.equal(searchUrl?.searchParams.get('page_size'), '3');
    assert.deepEqual(downloadedUrls, [
      'https://images.example.test/broken.jpg',
      'https://images.example.test/photo.jpg',
    ]);
  } finally {
    globalThis.fetch = originalFetch;
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
});

test('rejects private-network image URLs returned by Openverse and falls back locally', async () => {
  const originalFetch = globalThis.fetch;
  let imageFetches = 0;
  const { server, base } = await startServer(createGenerateImageRouter({
    getApiKey: () => undefined,
    getPixabayApiKey: () => undefined,
  }));
  globalThis.fetch = async (input, init) => {
    const url = new URL(String(input));
    if (url.origin === new URL(base).origin) return originalFetch(input, init);
    if (url.origin === 'https://api.openverse.org') {
      return Response.json({
        results: [{ thumbnail: 'https://127.0.0.1/private.jpg', license: 'cc0' }],
      });
    }
    imageFetches += 1;
    throw new Error('Private or unexpected URL must not be fetched');
  };
  try {
    const response = await originalFetch(base, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-user': 'owner' },
      body: JSON.stringify({ prompt: 'Une image sûre' }),
    });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      provider: 'css-gradient',
      fallbackLabel: 'Visuel de secours créé localement',
    });
    assert.equal(imageFetches, 0);
  } finally {
    globalThis.fetch = originalFetch;
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
});

test('can use the optional Pixabay fallback with its server-only secret', async () => {
  const originalFetch = globalThis.fetch;
  let searchUrl: URL | undefined;
  const imageBytes = Buffer.from('test-pixels');
  const { server, base } = await startServer(createGenerateImageRouter({
    getApiKey: () => undefined,
    getPixabayApiKey: () => 'pixabay-secret-test',
    downloadImage: async url => {
      assert.equal(url, 'https://cdn.pixabay.com/photo/2026/image.jpg');
      return { imageBase64: imageBytes.toString('base64'), mimeType: 'image/jpeg' };
    },
  }));
  globalThis.fetch = async (input, init) => {
    const url = new URL(String(input));
    if (url.origin === new URL(base).origin) return originalFetch(input, init);
    if (url.origin === 'https://api.openverse.org') return Response.json({ results: [] });
    if (url.origin === 'https://pixabay.com') {
      searchUrl = url;
      return Response.json({
        hits: [{ webformatURL: 'https://cdn.pixabay.com/photo/2026/image.jpg' }],
      });
    }
    throw new Error(`Unexpected external request: ${url.origin}`);
  };
  try {
    const response = await originalFetch(base, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-user': 'owner' },
      body: JSON.stringify({ prompt: 'Un paysage tropical' }),
    });
    assert.equal(response.status, 200);
    const payload = await response.json() as { provider: string; fallbackLabel: string };
    assert.equal(payload.provider, 'pixabay-search');
    assert.equal(payload.fallbackLabel, 'Image trouvée via Pixabay');
    assert.equal(searchUrl?.pathname, '/api/');
    assert.equal(searchUrl?.searchParams.get('key'), 'pixabay-secret-test');
    assert.equal(searchUrl?.searchParams.get('q'), 'paysage tropical');
    assert.doesNotMatch(JSON.stringify(payload), /pixabay-secret-test/);
  } finally {
    globalThis.fetch = originalFetch;
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
});

test('uses the local visual fallback if Gemini, Openverse, and configured Pixabay all fail', async () => {
  const { server, base } = await startServer(createGenerateImageRouter({
    getApiKey: () => 'gemini-test-key',
    getPixabayApiKey: () => 'pixabay-test-key',
    generateImage: async () => { throw new ApiError({ status: 429, message: 'quota internal details' }); },
    searchOpenverse: async () => { throw new Error('Openverse internal details'); },
    searchPixabay: async () => { throw new Error('Pixabay internal details'); },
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
