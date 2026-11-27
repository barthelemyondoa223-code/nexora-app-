import { test } from 'node:test';
import assert from 'node:assert/strict';
import { uploadGeneratedReel } from './aiReelUpload.js';

const uploadedPath = `/uploads/${'11111111-1111-4111-8111-111111111111'}.webm`;

test('generated video uploads through the authenticated media endpoint', async () => {
  const originalFetch = globalThis.fetch;
  let requestUrl = '';
  let requestCredentials: RequestCredentials | undefined;
  globalThis.fetch = async (input, init) => {
    requestUrl = String(input);
    requestCredentials = init?.credentials;
    const form = init?.body as FormData;
    const file = form.get('file');
    assert.ok(file instanceof Blob);
    assert.equal(file.type, 'video/webm');
    return new Response(JSON.stringify({ url: uploadedPath, mimeType: 'video/webm', sizeBytes: 5 }), {
      status: 201,
      headers: { 'Content-Type': 'application/json' },
    });
  };

  try {
    const result = await uploadGeneratedReel(new Blob(['video'], { type: 'video/webm' }));
    assert.equal(requestUrl, '/api/upload');
    assert.equal(requestCredentials, 'same-origin');
    assert.deepEqual(result, { url: uploadedPath, mimeType: 'video/webm', sizeBytes: 5 });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('generated video rejects unsupported MIME types before uploading', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error('fetch must not be called'); };
  try {
    await assert.rejects(
      uploadGeneratedReel(new Blob(['image'], { type: 'image/png' })),
      /format vidéo non pris en charge/,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('generated video rejects a response the server does not validate as an owned upload', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({
    url: 'https://example.com/reel.webm',
    mimeType: 'video/webm',
    sizeBytes: 5,
  }), {
    status: 201,
    headers: { 'Content-Type': 'application/json' },
  });
  try {
    await assert.rejects(
      uploadGeneratedReel(new Blob(['video'], { type: 'video/webm' })),
      /n’a pas confirmé le format/,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});
