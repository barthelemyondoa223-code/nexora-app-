import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLocalGradientImage, generatePostImage } from '../src/lib/aiImageApi.js';

const pngDataUrl = 'data:image/png;base64,aGVsbG8=';

function installCanvasMock() {
  const gradient = { addColorStop: () => undefined };
  const context = {
    createLinearGradient: () => gradient,
    createRadialGradient: () => gradient,
    fillRect: () => undefined,
    fillText: () => undefined,
    measureText: (text: string) => ({ width: text.length * 20 }),
    fillStyle: '',
    font: '',
    textAlign: '',
    textBaseline: '',
    shadowColor: '',
    shadowBlur: 0,
  };
  const canvas = {
    width: 0,
    height: 0,
    getContext: () => context,
    toDataURL: () => pngDataUrl,
  };
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: { createElement: () => canvas },
  });
  return () => {
    if (previous) Object.defineProperty(globalThis, 'document', previous);
    else Reflect.deleteProperty(globalThis, 'document');
  };
}

test('uses Gemini images directly when available without fetching third-party image URLs', async () => {
  const previous = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async (url, options) => {
    calls += 1;
    assert.equal(String(url), '/api/generate-image');
    assert.equal(options?.credentials, 'same-origin');
    assert.deepEqual(JSON.parse(options?.body as string), { prompt: 'Un paysage' });
    return Response.json({ imageDataUrl: pngDataUrl, mimeType: 'image/png', provider: 'gemini-image' });
  };
  try {
    const generated = await generatePostImage(' Un paysage ');
    assert.deepEqual(generated, {
      imageDataUrl: pngDataUrl,
      mimeType: 'image/png',
      provider: 'gemini-image',
      fallbackLabel: undefined,
    });
    assert.equal(calls, 1);
  } finally {
    globalThis.fetch = previous;
  }
});

test('shows the intelligent-search message for Openverse fallback images', async () => {
  const previous = globalThis.fetch;
  const label = 'Image générée par recherche intelligente';
  globalThis.fetch = async () => Response.json({
    imageDataUrl: 'data:image/jpeg;base64,aGVsbG8=',
    mimeType: 'image/jpeg',
    provider: 'openverse-search',
    fallbackLabel: label,
  });
  try {
    const generated = await generatePostImage('Une rue ensoleillée');
    assert.equal(generated.provider, 'openverse-search');
    assert.equal(generated.fallbackLabel, label);
  } finally {
    globalThis.fetch = previous;
  }
});

test('creates a local gradient image when Gemini and image search are unavailable', async () => {
  const restoreDocument = installCanvasMock();
  const previous = globalThis.fetch;
  globalThis.fetch = async () => Response.json({
    provider: 'css-gradient',
    fallbackLabel: 'Visuel de secours créé localement',
  });
  try {
    const generated = await generatePostImage('Une ville futuriste au coucher du soleil');
    assert.deepEqual(generated, {
      imageDataUrl: pngDataUrl,
      mimeType: 'image/png',
      provider: 'css-gradient',
      fallbackLabel: 'Visuel de secours créé localement',
    });
    assert.equal(createLocalGradientImage('Description de secours').provider, 'css-gradient');
  } finally {
    globalThis.fetch = previous;
    restoreDocument();
  }
});

test('falls back locally on provider and network failures but preserves auth errors', async () => {
  const restoreDocument = installCanvasMock();
  const previous = globalThis.fetch;
  try {
    globalThis.fetch = async () => Response.json({ error: 'provider unavailable' }, { status: 503 });
    assert.equal((await generatePostImage('Un sujet')).provider, 'css-gradient');
    globalThis.fetch = async () => { throw new TypeError('Network offline'); };
    assert.equal((await generatePostImage('Un sujet')).provider, 'css-gradient');
    globalThis.fetch = async () => Response.json({ error: 'Connectez-vous.' }, { status: 401 });
    await assert.rejects(generatePostImage('Un sujet'), /Connectez-vous/);
  } finally {
    globalThis.fetch = previous;
    restoreDocument();
  }
});
