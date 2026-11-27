import assert from 'node:assert/strict';
import { test } from 'node:test';
import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { pool } from './db.js';
import {
  createAiVideoScriptsRouter, parseAiVideoScriptResponse, type AiVideoScriptContent,
} from './aiVideoScripts.js';

const request = { topic: 'Photographie mobile', platform: 'tiktok' as const, duration: '15s' as const, tone: 'educational' as const };
const output = {
  hook: 'Votre téléphone peut faire mieux que vous ne le pensez.',
  scenes: [
    { scene: 1, timing: '0–3 s', dialogue: 'Regardez cette différence.', screenAction: 'Montrer une photo avant/après.' },
    { scene: 2, timing: '3–15 s', dialogue: 'Touchez pour verrouiller la mise au point.', screenAction: 'Filmer le geste sur l’écran du téléphone.' },
  ],
  visualPrompt: 'Miniature lumineuse avec un téléphone photographiant un paysage.',
  hashtags: ['photo', 'mobile', 'conseils', 'creation', 'debutant'],
};

test('video script parser requires scenes, visual prompt, and five distinct hashtags', () => {
  const parsed = parseAiVideoScriptResponse(JSON.stringify(output), request);
  assert.equal(parsed.topic, request.topic);
  assert.equal(parsed.scenes.length, 2);
  assert.equal(parsed.hashtags.length, 5);
  assert.throws(() => parseAiVideoScriptResponse(JSON.stringify({ ...output, hashtags: ['photo'] }), request), /parties demandées/);
  assert.throws(() => parseAiVideoScriptResponse(JSON.stringify({ ...output, hashtags: ['photo', 'photo', 'mobile', 'conseils', 'creation'] }), request), /parties demandées/);
  assert.throws(() => parseAiVideoScriptResponse('not-json', request), /script vidéo structuré/);
});

test('video script generation requires authentication and saved scripts are private and persistent', async () => {
  const owner = `video-script-owner-${randomUUID()}`;
  const other = `video-script-other-${randomUUID()}`;
  let configured = true;
  let generateCalls = 0;
  const generated: AiVideoScriptContent = { ...request, ...output };
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    const user = req.header('x-test-user');
    if (user === owner || user === other) req.authUserId = user;
    next();
  });
  app.use('/api/ai-video-scripts', createAiVideoScriptsRouter({
    isConfigured: () => configured,
    generate: async input => {
      generateCalls++;
      return { ...generated, ...input };
    },
    now: () => 10_000,
  }));
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>(resolve => server.once('listening', resolve));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/ai-video-scripts`;
  const call = (path: string, user: string | null, method = 'GET', body?: unknown) => fetch(`${base}${path}`, {
    method,
    headers: { ...(user ? { 'x-test-user': user } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  try {
    await pool.query(
      'INSERT INTO user_profiles(clerk_user_id,display_name) VALUES($1,$2),($3,$4)',
      [owner, 'Video script owner', other, 'Other account'],
    );
    assert.equal((await call('/generate', null, 'POST', request)).status, 401);
    assert.equal((await call('/', null)).status, 401);
    assert.equal((await call('/generate', owner, 'POST', { ...request, topic: 'x' })).status, 400);
    assert.equal(generateCalls, 0);

    configured = false;
    const unavailable = await call('/generate', owner, 'POST', request);
    assert.equal(unavailable.status, 503);
    assert.match(await unavailable.text(), /GOOGLE_API_KEY/);
    configured = true;

    const generatedResponse = await call('/generate', owner, 'POST', request);
    assert.equal(generatedResponse.status, 200);
    assert.equal(generatedResponse.headers.get('cache-control'), 'private, no-store');
    const result = await generatedResponse.json() as { script: AiVideoScriptContent };
    assert.equal(result.script.topic, request.topic);
    assert.equal(generateCalls, 1);

    const savedResponse = await call('/', owner, 'POST', { script: result.script, userId: other });
    assert.equal(savedResponse.status, 201);
    const saved = await savedResponse.json() as { script: AiVideoScriptContent & { id: string } };
    assert.ok(saved.script.id);
    const ownScripts = await call('/', owner);
    assert.equal(ownScripts.status, 200);
    assert.equal((await ownScripts.json() as { scripts: unknown[] }).scripts.length, 1);
    const otherScripts = await call('/', other);
    assert.deepEqual((await otherScripts.json() as { scripts: unknown[] }).scripts, []);
    assert.equal((await call('/', owner, 'POST', { script: { ...result.script, hashtags: ['same', 'same', 'bad', 'bad', 'bad'] } })).status, 400);

    const stored = await pool.query('SELECT user_id,topic FROM ai_video_scripts WHERE id=$1', [saved.script.id]);
    assert.deepEqual(stored.rows[0], { user_id: owner, topic: request.topic });
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    await pool.query('DELETE FROM user_profiles WHERE clerk_user_id=ANY($1::text[])', [[owner, other]]);
  }
});
