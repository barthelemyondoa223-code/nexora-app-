import assert from 'node:assert/strict';
import { test } from 'node:test';
import { generatePostImage } from '../src/lib/aiImageApi.js';

const imageUrl = 'https://image.pollinations.ai/prompt/Un%20paysage?width=1024&height=1024&nologo=true&seed=123';

test('returns the external preview URL without uploading or decoding image bytes', async () => {
  const previous = globalThis.fetch;
  const calls: string[] = [];
  const controller = new AbortController();
  globalThis.fetch = async (url, options) => {
    calls.push(String(url));
    assert.equal(options?.credentials, 'same-origin');
    assert.equal(options?.signal, controller.signal);
    assert.deepEqual(JSON.parse(options?.body as string), { prompt: 'Un paysage' });
    return Response.json({ imageUrl, provider: 'pollinations' });
  };
  try {
    await assert.rejects(generatePostImage('a'), /3 à 1 000/);
    assert.equal(calls.length, 0);
    const generated = await generatePostImage(' Un paysage ', controller.signal);
    assert.deepEqual(generated, { imageUrl });
    assert.deepEqual(calls, ['/api/generate-image'], 'no upload, Google or external fetch in API helper');
    for (const [status, message] of [[429, 'Patientez une minute.'], [400, 'Description trop longue.'], [401, 'Connectez-vous.']] as const) {
      globalThis.fetch = async () => Response.json({ error: message }, { status });
      await assert.rejects(generatePostImage('Un paysage'), error => error instanceof Error && error.message === message);
    }
    for (const badUrl of [
      'javascript:alert(1)', 'https://wrong.invalid/a.png',
      imageUrl.replace('image.pollinations.ai', 'image.pollinations.ai.evil.invalid'),
      imageUrl.replace('width=1024', 'width=512'),
      imageUrl.replace('/prompt/', '/other/'),
      imageUrl.replace('https://', 'https://user:pass@'),
    ]) {
      globalThis.fetch = async () => Response.json({ imageUrl: badUrl });
      await assert.rejects(generatePostImage('Un paysage'), /Pollinations valide/);
    }
  } finally {
    globalThis.fetch = previous;
  }
});
