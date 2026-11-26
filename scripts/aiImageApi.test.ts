import assert from 'node:assert/strict';
import { test } from 'node:test';
import { generatePostImage, uploadGeneratedImage } from '../src/lib/aiImageApi.js';

const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j6xkAAAAASUVORK5CYII=';

test('image generation previews bytes without uploading and preserves provider error messages', async () => {
  const previous = globalThis.fetch;
  const calls: string[] = [];
  globalThis.fetch = async (url, options) => {
    calls.push(String(url));
    assert.equal(options?.credentials, 'same-origin');
    assert.deepEqual(JSON.parse(options?.body as string), { prompt: 'Un paysage' });
    return Response.json({ imageBase64: png, mimeType: 'image/png' });
  };
  try {
    await assert.rejects(generatePostImage('a'), /3 à 1 000/);
    assert.equal(calls.length, 0);
    const generated = await generatePostImage(' Un paysage ');
    assert.deepEqual(calls, ['/api/generate-image'], 'preview generation does not upload or publish');
    assert.equal(generated.dataUrl, `data:image/png;base64,${png}`);
    assert.equal(generated.file.type, 'image/png');
    assert.deepEqual(Buffer.from(await generated.file.arrayBuffer()), Buffer.from(png, 'base64'));

    for (const [status, message] of [
      [429, 'Quota personnalisé : vérifiez la facturation Google.'],
      [503, 'Ajoutez GOOGLE_API_KEY dans les Secrets Replit.'],
      [422, 'Description bloquée par les règles de sécurité.'],
    ] as const) {
      globalThis.fetch = async () => Response.json({ error: message }, { status });
      await assert.rejects(generatePostImage('Un paysage'), error => error instanceof Error && error.message === message);
    }
    globalThis.fetch = async () => Response.json({ imageBase64: 'corrupt!!!', mimeType: 'image/png' });
    await assert.rejects(generatePostImage('Un paysage'), /illisible/);
    globalThis.fetch = async () => Response.json({ imageBase64: png, mimeType: 'text/html' });
    await assert.rejects(generatePostImage('Un paysage'), /incomplète/);
    // A realistic, large base64 payload must not overflow the regex call stack.
    const larger = Buffer.alloc(1024 * 1024).toString('base64');
    globalThis.fetch = async () => Response.json({ imageBase64: larger, mimeType: 'image/png' });
    assert.equal((await generatePostImage('Un paysage')).file.size, 1024 * 1024);
  } finally {
    globalThis.fetch = previous;
  }
});

test('explicit confirmation uploads multipart image bytes and requires a valid owned-media response', async () => {
  const previous = globalThis.fetch;
  const url = '/uploads/12345678-1234-1234-1234-123456789abc.png';
  const file = new File([Buffer.from(png, 'base64')], 'cover.png', { type: 'image/png' });
  globalThis.fetch = async (path, options) => {
    assert.equal(path, '/api/upload');
    assert.equal(options?.method, 'POST');
    assert.equal(options?.credentials, 'same-origin');
    assert.equal((options?.body as FormData).get('file') instanceof File, true);
    assert.equal((options?.body as FormData).get('file') && ((options?.body as FormData).get('file') as File).name, 'cover.png');
    return Response.json({ url, mimeType: 'image/png', sizeBytes: file.size }, { status: 201 });
  };
  try {
    assert.equal((await uploadGeneratedImage(file)).url, url);
    globalThis.fetch = async () => Response.json({ error: 'Connexion expirée' }, { status: 401 });
    await assert.rejects(uploadGeneratedImage(file), /Connexion expirée/);
    globalThis.fetch = async () => Response.json({ url: 'https://wrong.invalid/a.png', mimeType: 'image/png', sizeBytes: file.size });
    await assert.rejects(uploadGeneratedImage(file), /pas confirmé/);
  } finally {
    globalThis.fetch = previous;
  }
});
