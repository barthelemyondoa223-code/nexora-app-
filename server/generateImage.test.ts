import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { ApiError, type GenerateContentResponse } from '@google/genai';
import { createGenerateImageRouter, extractGeneratedImage, imageGenerationFailure } from './generateImage.js';

const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j6xkAAAAASUVORK5CYII=';
const generated = { imageBase64: png, mimeType: 'image/png' };

test('extracts only final image bytes and rejects absent, blocked or malformed results', async () => {
  const candidate = (parts: object[]) => ({ candidates: [{ content: { parts } }] }) as GenerateContentResponse;
  assert.deepEqual(await extractGeneratedImage(candidate([
    { thought: true, inlineData: { mimeType: 'image/png', data: 'not-final' } },
    { text: 'Voici votre image' },
    { inlineData: { mimeType: 'image/png', data: png } },
  ])), generated);
  await assert.rejects(extractGeneratedImage(candidate([{ text: 'No image' }])), /aucune image/);
  await assert.rejects(extractGeneratedImage(candidate([{ inlineData: { mimeType: 'image/png', data: 'bad-base64' } }])), /invalide/);
  await assert.rejects(extractGeneratedImage(candidate([{ inlineData: { mimeType: 'image/jpeg', data: png } }])), /invalide/);
  const blocked = { promptFeedback: { blockReason: 'SAFETY' } } as GenerateContentResponse;
  await assert.rejects(extractGeneratedImage(blocked), /sécurité/);
  await assert.rejects(extractGeneratedImage(candidate([{ inlineData: { mimeType: 'image/png', data: 'A'.repeat(21 * 1024 * 1024) } }])), /15 Mo/);
});

test('image generation requires identity, validates prompts, and reports configuration, quota and overload safely', async () => {
  let configured = true;
  let clock = 1_000_000;
  let calls = 0;
  let providerError: unknown;
  let release: (() => void) | undefined;
  let started: (() => void) | undefined;
  const app = express();
  app.use(express.json());
  // Synthetic identity is restricted to this isolated test server; production uses Clerk.
  app.use((req, _res, next) => { req.authUserId = req.header('x-test-user'); next(); });
  app.use('/api/generate-image', createGenerateImageRouter({
    isConfigured: () => configured,
    now: () => clock,
    generate: async prompt => {
      assert.equal(prompt, 'Un paysage futuriste');
      calls++;
      if (providerError) throw providerError;
      if (started) { started(); await new Promise<void>(resolve => { release = resolve; }); }
      return generated;
    },
  }));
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
    for (const prompt of ['', 'ab', 'a'.repeat(1001), 7, null]) assert.equal((await post(prompt)).status, 400);
    configured = false;
    assert.equal((await post()).status, 503);
    assert.equal(calls, 0, 'configuration and input errors never call the provider');
    configured = true;
    const ok = await post(' Un paysage futuriste ');
    assert.equal(ok.status, 200);
    assert.equal(ok.headers.get('cache-control'), 'private, no-store');
    assert.deepEqual(await ok.json(), generated);
    await post();
    await post();
    const limited = await post();
    assert.equal(limited.status, 429);
    assert.equal(limited.headers.get('retry-after'), '60');
    assert.equal(calls, 3);
    assert.equal((await post(undefined, 'other')).status, 200, 'quotas are isolated by owner');
    clock += 60_001;
    assert.equal((await post()).status, 200, 'quotas expire');

    for (const status of [429, 503, 403, 404]) {
      providerError = new ApiError({ status, message: 'sensitive provider detail' });
      const response = await post(undefined, `error-${status}`);
      assert.equal(response.status, status === 429 ? 429 : 503);
      assert.doesNotMatch(await response.text(), /sensitive provider detail/);
    }
    providerError = undefined;
    const began = new Promise<void>(resolve => { started = resolve; });
    const pending = post(undefined, 'concurrent');
    await began;
    assert.equal((await post(undefined, 'concurrent')).status, 429, 'no concurrent paid call for one user');
    release!();
    assert.equal((await pending).status, 200);
    started = undefined;
    assert.equal((await post(undefined, 'concurrent')).status, 200, 'busy flag is released');
  } finally {
    release?.();
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
});

test('sanitizes non-provider failures and handles access errors without a silent fallback', () => {
  assert.equal(imageGenerationFailure(new Error('secret details')).status, 503);
  assert.doesNotMatch(imageGenerationFailure(new Error('secret details')).message, /secret details/);
  assert.match(imageGenerationFailure(new ApiError({ status: 403, message: 'forbidden' })).message, /autorisations/);
});
