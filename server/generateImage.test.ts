import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { buildPollinationsImageUrl, createGenerateImageRouter } from './generateImage.js';

test('builds a square Pollinations URL with an encoded prompt and an explicit seed', () => {
  const prompt = 'Un paysage néon / ville ?a=1&key=non #é 🌃';
  const value = buildPollinationsImageUrl(prompt, 123);
  assert.equal(value, `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=1024&height=1024&nologo=true&seed=123`);
  const url = new URL(value);
  assert.equal(decodeURIComponent(url.pathname.slice('/prompt/'.length)), prompt);
  assert.equal(url.searchParams.get('width'), '1024');
  assert.equal(url.searchParams.get('height'), '1024');
  assert.equal(url.searchParams.get('nologo'), 'true');
  assert.equal(url.searchParams.has('key'), false, 'prompt cannot inject query parameters');
  assert.equal(url.hash, '');
});

test('returns links without Google credentials or provider calls, while preserving authentication, validation and rate limits', async () => {
  let clock = 1_000_000;
  let seed = 10;
  const app = express();
  app.use(express.json());
  // Synthetic identity is only for this isolated test server; production uses Clerk.
  app.use((req, _res, next) => { req.authUserId = req.header('x-test-user'); next(); });
  app.use('/api/generate-image', createGenerateImageRouter({ now: () => clock, seed: () => seed++ }));
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>(resolve => server.once('listening', resolve));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/generate-image`;
  const post = (prompt: unknown = 'Un paysage futuriste', user: string | null = 'owner') => fetch(base, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(user ? { 'x-test-user': user } : {}) },
    body: JSON.stringify({ prompt }),
  });
  try {
    assert.equal((await post(undefined, null)).status, 401);
    for (const prompt of ['', 'ab', 'a'.repeat(1001), 'é'.repeat(500), '\ud800abc', 7, null]) {
      assert.equal((await post(prompt)).status, 400);
    }
    const ok = await post(' Un paysage futuriste ');
    assert.equal(ok.status, 200);
    assert.equal(ok.headers.get('cache-control'), 'private, no-store');
    const payload = await ok.json() as { imageUrl: string; provider: string };
    assert.equal(payload.provider, 'pollinations');
    assert.match(payload.imageUrl, /\/prompt\/Un%20paysage%20futuriste\?/);
    assert.doesNotMatch(JSON.stringify(payload), /GOOGLE|apiKey|imageBase64/);
    const second = await post();
    assert.notEqual((await second.json() as { imageUrl: string }).imageUrl, payload.imageUrl, 'regeneration gets a new seed');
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
